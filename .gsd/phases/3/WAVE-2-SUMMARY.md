# Phase 3 — Wave 2 Summary: Application Services

## Objective
Implement Wave 2 of Phase 3: the Clinical application/domain service layer including Patient Service validation client, Encounter Service, Clinical Entry Service with role matrix authorization and server-derived attribution, atomic specialized child persistence, and linear correction lineage service with optimistic concurrency conflict rejection.

## Changes Implemented

1. **Domain & Application Exceptions** (`com.example.clinical.exception`):
   - `ClinicalDomainException`: Abstract root runtime exception.
   - `ResourceNotFoundException`: Base for not found entities.
   - `PatientNotFoundException`: Specifically raised when Patient Service returns 404 (to map to HTTP 404 in Wave 3).
   - `UpstreamServiceException`: Raised when Patient Service is unavailable, times out, or returns 5xx (to map to HTTP 503 in Wave 3).
   - `UnauthorizedClinicalOperationException`: Raised on non-clinical roles or role-to-entry-type mismatch (to map to HTTP 403 in Wave 3).
   - `LineageConflictException`: Raised when `expectedHeadEntryId` does not match current lineage head (to map to HTTP 409 in Wave 3).
   - `InvalidClinicalOperationException`: Raised on validation failures such as invalid payload, mismatched encounter/type in correction, or blank correction reason (to map to HTTP 400 in Wave 3).

2. **Security Principal Extraction & Role Authorization Matrix** (`com.example.clinical.security.SecurityUtils`):
   - Extracts verified `userId`, `staffId`, and `clinicalRole` directly from Spring's `SecurityContextHolder`.
   - Validates that caller has a clinical role (`DOCTOR` or `NURSE`). Rejects non-clinical roles (`ADMIN`, `PATIENT`, `LAB_TECHNICIAN`, etc.).
   - Enforces the authoritative matrix:
     - **DOCTOR**: `CONSULTATION`, `FINDINGS`, `DIAGNOSIS`, `DIFFERENTIAL`, `TREATMENT_PLAN`, `SOAP_NOTE`, `PRESCRIPTION`, `LAB_ORDER`, `IMAGING_ORDER`, `PROCEDURE_ORDER`, `REFERRAL`, `FOLLOW_UP`, `DISCHARGE`.
     - **NURSE**: `VITALS`, `MEDICATION_ADMINISTRATION`, `NURSING_NOTE`, `FLUID_IO`, `INCIDENT`, `HANDOVER`, `FLAG_FOR_DOCTOR`.
     - Rejects any cross-role attempt with `UnauthorizedClinicalOperationException`.

3. **Patient Service Client** (`com.example.clinical.client`):
   - `PatientServiceClient`: Interface declaring `void verifyPatientExists(Long patientId)`.
   - `HttpPatientServiceClient`: Implements client using Spring 6 `RestClient`.
   - Issues `GET /patients/{patientId}` to `patient.service.url` (defaults to `http://localhost:8082`).
   - Maps 404 to `PatientNotFoundException`.
   - Maps network errors, timeouts, and 5xx to `UpstreamServiceException`.
   - Isolated behind application boundary for mocking/substitution.

4. **Encounter Service** (`com.example.clinical.service.EncounterService`):
   - `createEncounter`: Validates patient existence via `PatientServiceClient`, derives `createdByUserId` and `createdByStaffId` strictly from security context, stamps `createdAt` via server UTC `Instant.now()`. Rejects client overrides.
   - `getEncounter`: Retrieves `ClinicalEncounter` by UUID or throws `ResourceNotFoundException`.
   - `listEncountersForPatient`: Provides deterministic reverse-chronological pagination (`createdAt DESC, id DESC`) matching `API.md`.

5. **Specialized Payload Abstractions** (`com.example.clinical.service.payload`):
   - Sealed interface `ClinicalEntryPayload` with permits:
     - `GenericContentPayload` (for notes, findings, consultations, discharge, flags, etc.)
     - `PrescriptionPayload` (carries prescription metadata and items list)
     - `ClinicalOrderPayload` (carries order kind, priority, order text, optional notes)
     - `VitalsPayload` (carries systolic/diastolic BP, pulse, temp, resp rate, SpO2, weight, height)
     - `MedicationAdministrationPayload` (carries optional prescription reference, medication name, dose, unit, route, site)

6. **Clinical Entry Service & Correction Lineage** (`com.example.clinical.service.ClinicalEntryService`):
   - `createEntry`:
     - Verifies encounter existence.
     - Derives `authorUserId`, `authorStaffId`, and `authorRole` from security principal.
     - Enforces role-to-entry-type authorization matrix.
     - Server stamps `recordedAt = Instant.now()`.
     - Server stamps `attestedAt`: Doctor entries receive `Instant.now()`; Nurse entries receive `null`.
     - Persists envelope and specialized child atomically within `@Transactional`.
     - Child persistence failure rolls back the entire transaction.
   - `appendCorrection`:
     - Verifies target root entry exists.
     - Ensures correction targets the root or an entry within the same root lineage.
     - Enforces same encounter and same `EntryType`.
     - Enforces that correcting `authorUserId` matches the original entry author's `authorUserId`.
     - Verifies optimistic lock: `expectedHeadEntryId` MUST equal the current lineage head. If not, throws `LineageConflictException` (HTTP 409).
     - Creates a brand new `ClinicalEntry` UUID without modifying existing entries.
     - Links `correctionRootEntryId`, `supersedesEntryId`, and stores non-empty `correctionReason`.
     - Atomically persists new entry and child payload. Database partial unique constraint provides the ultimate branch-prevention guarantee.
   - Lineage and timeline query methods: `getEntry`, `getTimelineForEncounter`, `getLineageForRoot`, child query helpers.

7. **Automated Unit & Service Tests**:
   - `HttpPatientServiceClientTest`: 5 unit tests covering 200 OK, 404 Not Found, 500 error, network timeout/client error.
   - `EncounterServiceTest`: 6 service tests covering patient verification, server attribution, not-found/upstream error propagation, deterministic ordering, and pagination.
   - `ClinicalEntryServiceTest`: 14 service tests covering Doctor/Nurse entry type authorization, cross-role rejection, non-clinical role rejection, server attribution, atomic child persistence for all 5 payload variants, same-author correction, different-author rejection, stale head conflict (409), blank reason rejection, and nurse FLAG_FOR_DOCTOR isolation.
   - Regression: All Phase 2 security tests (`ClinicalSecurityConfigTest`, `IdentityJwtVerifierTest`) and Phase 3 Wave 1 schema integration tests passed.
   - Total Clinical tests: 55/55 passed.
   - Reactor: 11/11 modules passed.

## Runtime Verification
- `clinical-service` Docker image rebuilt and container recreated.
- Spring Boot started cleanly in 10.145 seconds on port 8088.
- Hibernate initialized 8 JPA repositories.
- Eureka registration reports status 204 with status `UP`.
- Actuator `/actuator/health` returns `{"status":"UP"}`.
- Unauthenticated requests to `/clinical/v1/**` return `401 Unauthorized` directly and through API Gateway (`:8080`).
