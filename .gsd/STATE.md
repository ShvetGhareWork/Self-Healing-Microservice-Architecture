---
updated: 2026-10-08
---

# Project State

## Current Position

**Milestone:** clinical-v1
**Phase:** 3 - Clinical Domain Foundation (Append-Only Clinical Records)
**Status:** in_progress (Wave 3 complete — Phase 3 fully done)
**Plan:** 3.3 - Wave 3 REST API layer implemented and verified

## Last Action

Completed Phase 3 Wave 2 (Application Services):
1. Implemented domain and application exceptions (`PatientNotFoundException`, `UpstreamServiceException`, `UnauthorizedClinicalOperationException`, `LineageConflictException`, `InvalidClinicalOperationException`).
2. Implemented `HttpPatientServiceClient` for read-only upstream patient validation over `RestClient`.
3. Implemented `EncounterService` with mandatory patient existence validation, server-derived author identities, UTC timestamp generation, and reverse-chronological pagination.
4. Implemented `ClinicalEntryService` with strict Doctor/Nurse entry-type matrix validation, server-derived attribution, atomic specialized child persistence, and linear correction lineage enforcement (optimistic lock, same author, same type/encounter, anti-forking).
5. All 55 clinical tests passing (unit tests, service tests, schema integration tests, regression tests).
6. Full Maven reactor (11/11 modules) passing.
7. Rebuilt Docker container, verified health `UP`, Eureka `UP`, and Gateway 401 unauthenticated protection.

## Next Steps

1. Wave 2 closed and committed.
2. Proceed to Wave 3: REST API Controllers, DTO Layer & HTTP Exception Mapping.

## Active Decisions

| Decision | Choice | Made | Affects |
|---|---|---|---|
| Clinical record authorization | JWT principal only in Sprint 2; role/entry checks deferred until record APIs | 2026-10-07 | Phase 2 and Phase 3 |
| Clinical schema | Flyway enabled, no domain migration/tables in Sprint 2 | 2026-10-07 | Phase 2 |
| V1 patient assignment | No assignment enforcement; DOCTOR/NURSE all-patient access in domain sprint | Sprint 1 | Phase 3 |

## Blockers

None. All Sprint 2 checks satisfied.

## Concerns

- Compose reports the existing top-level `version` field as obsolete; it was not changed.