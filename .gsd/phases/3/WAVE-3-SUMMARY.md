# Phase 3 — Wave 3 Summary: REST API Layer

**Commit:** (see git log after commit)
**Date:** 2026-10-09

## What Was Implemented

Wave 3 exposed the existing Clinical application services (Wave 1 + Wave 2) through the finalized REST API defined in `.gsd/API.md`.

### Request DTOs (`com.example.clinical.dto.request`)
- `CreateEncounterRequest` — optional opaque `externalReferences`
- `CreateClinicalEntryRequest` — `type` (EntryType enum) + `content` (JsonNode)
- `CreateCorrectionRequest` — `expectedHeadEntryId`, `correctionReason`, `content`

### Response DTOs (`com.example.clinical.dto.response`)
- `EncounterResponse` — `encounterId`, `patientId`, `externalReferences`, `createdAt`, `createdBy`
- `ClinicalEntryResponse` — `entryId`, `encounterId`, `patientId`, `type`, `content`, `author`, `recordedAt`, `attestedAt`, `correctionRootEntryId`, `supersedesEntryId`, `correctionReason`
- `PageResponse<T>` — `items`, `page`, `size`, `totalElements`, `totalPages`
- `ErrorResponse` — `code`, `message`, `fieldErrors`, `traceId`, `timestamp`
- `AuthorResponse`, `FieldErrorDto`, typed payload DTOs for Prescription, ClinicalOrder, Vitals, MedicationAdministration

### Service Helpers
- `ClinicalEntryPayloadParser` — parses polymorphic `JsonNode content` with structural validation
- `ClinicalResponseMapper` — maps JPA entities to response DTOs

### Controllers
- `EncounterController` — `POST /clinical/v1/patients/{patientId}/encounters`, `GET /clinical/v1/patients/{patientId}/encounters`, `GET /clinical/v1/encounters/{encounterId}`
- `ClinicalEntryController` — `POST /clinical/v1/encounters/{encounterId}/entries`, `GET /clinical/v1/entries/{entryId}`, `GET /clinical/v1/encounters/{encounterId}/entries`
- `CorrectionController` — `POST /clinical/v1/entries/{rootEntryId}/corrections`

### Error Handling
- `GlobalExceptionHandler` — maps all application exceptions to safe HTTP responses (400/403/404/409/503/500). No stack traces, SQL, or secrets leaked.

## Automated Tests
- `EncounterControllerTest` — 12 tests
- `ClinicalEntryControllerTest` — 11 tests
- `CorrectionControllerTest` — 5 tests
- **84/84 total clinical-service tests passing**

## Live End-to-End Verification (via API Gateway :8080)

All 12 verification checks passed:

| Check | Result |
|---|---|
| Missing JWT → 401 | ✅ PASS |
| Malformed JWT → 401 | ✅ PASS |
| Non-clinical role (ADMIN) → 403 | ✅ PASS |
| Create Encounter (Doctor, Patient 1) → 201 | ✅ PASS |
| Unknown patient → 404 | ✅ PASS |
| Get Encounter → 200 | ✅ PASS |
| Unknown encounter → 404 | ✅ PASS |
| Doctor creates PRESCRIPTION → 201 | ✅ PASS |
| Nurse attempts PRESCRIPTION → 403 | ✅ PASS |
| Doctor attempts NURSING_NOTE → 403 | ✅ PASS |
| Nurse creates VITALS → 201 | ✅ PASS |
| Get entry → 200 | ✅ PASS |
| Timeline (2 entries) → 200 | ✅ PASS |
| Cross-author correction → 403 | ✅ PASS |
| Valid correction → 201 | ✅ PASS |
| Stale head → 409 | ✅ PASS |
| Timeline (3 entries, original preserved) → 200 | ✅ PASS |
| ErrorResponse structure (no leaks) | ✅ PASS |

## JWT Security Verification
- Identity-issued HS512 JWT (from `/auth/badge-login`) accepted by Clinical
- Invalid/malformed/expired JWTs rejected 401 by Clinical's own `IdentityJwtAuthenticationFilter`
- Clinical validates signature + expiration independently (not relying solely on Gateway)

## Constraints Respected
- No PUT/PATCH/DELETE implemented
- No frontend changes
- No assignment/care-team checks
- No billing, Kafka, draft persistence
- No stack traces or credentials in error responses
