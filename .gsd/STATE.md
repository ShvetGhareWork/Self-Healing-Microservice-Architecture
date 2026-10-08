---
updated: 2026-10-09
---

# Project State

## Current Position

**Milestone:** clinical-v1
**Phase:** 3 - Clinical Domain Foundation (Append-Only Clinical Records)
**Status:** complete (Phase 3 fully verified and closed)
**Plan:** 3.4 - Wave 4 End-to-End Verification & Contract Validation completed

## Last Action

Completed Phase 3 Wave 4 (End-to-End Verification & Contract Validation):
1. Contract validation: Verified all endpoints against `.gsd/API.md`, public health endpoint, pagination, ordering (`recordedAt ASC, entryId ASC` for entries, `createdAt DESC, encounterId ASC` for encounters), and absence of PUT/PATCH/DELETE endpoints.
2. Role matrix & security: Enforced DOCTOR (13 types) vs NURSE (7 types) matrix, cross-role rejections (403), non-clinical rejections (403), independent signature/expiration validation in Clinical, token secret injected from environment.
3. Immutability & lineage: Verified original entries remain unaltered, linear correction chains, optimistic concurrency on `expectedHeadEntryId` (409 on stale head), same author user ID match requirement (403 on cross-author attempt).
4. Patient Service boundary: Verified HTTP validation of patient existence without cross-database coupling or demographic duplication.
5. End-to-End scenario: Executed clean 25-step live scenario through API Gateway (:8080) with real Identity-issued JWTs (100% passed).
6. Corrective change: Added `HttpRequestMethodNotSupportedException` mapping in `GlobalExceptionHandler` to safely return `405 METHOD_NOT_ALLOWED` with `ErrorResponse`; added unit test in `EncounterControllerTest`.
7. Tests & regression: 85/85 tests passing in `clinical-service`; full 11/11 module Maven reactor build passing.
8. Containers & infrastructure: Rebuilt container healthy, Eureka service discovery registered (`CLINICAL-SERVICE` UP).

## Next Steps

1. Phase 3 is COMPLETE.
2. Ready for next milestone / Phase 4 planning per roadmap.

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