---
updated: 2026-10-09
---

# Project State

## Current Position

**Milestone:** clinical-v1
**Phase:** 3 - Clinical Domain Foundation (Append-Only Clinical Records)
**Status:** in_progress (Wave 3 complete)
**Plan:** 3.3 - Wave 3 REST API layer completed and verified

## Last Action

Completed Phase 3 Wave 3 (REST API Layer):
1. Implemented REST controllers (`EncounterController`, `ClinicalEntryController`, `CorrectionController`), request/response DTOs, payload parser (`ClinicalEntryPayloadParser`), response mapper (`ClinicalResponseMapper`), and safe exception handler (`GlobalExceptionHandler`).
2. Automated tests: 84/84 clinical-service tests passing (unit, service, repository, controller, security).
3. Regression build: full 11-module Maven reactor passing.
4. Live Gateway E2E verification: 12/12 live verification checks passed via API Gateway (:8080) with real Identity JWTs.
5. Wave 3 commit: `08e5ec43f1722499bf2dd96621dfc735e038de60` (`feat(phase-3): expose clinical rest api`).
6. Integration configuration and compatibility adjustments included in Wave 3:
   - `docker-compose.yml`: Added `PATIENT_SERVICE_URL=http://patient-service:8082` for Clinical's runtime Patient Service lookup inside Docker networking. This is required Clinical integration configuration.
   - `patient-service/src/main/java/com/example/patient/config/AppConfig.java`: Changed `ModelMapper` matching strategy to `MatchingStrategies.STRICT`. This was required because live Clinical -> Patient Service verification exposed ambiguous ModelMapper mapping behavior on patient lookup. This is an integration compatibility fix discovered during E2E verification, not new Patient Service business functionality.

## Next Steps

1. Wave 3 closed and verified.
2. Proceed to Wave 4: End-to-End Verification & Contract Validation.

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