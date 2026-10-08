---
updated: 2026-10-08
---

# Project State

## Current Position

**Milestone:** clinical-v1
**Phase:** 2 - Clinical Service Foundation
**Status:** complete
**Plan:** 2.1 - foundation implemented and verified

## Last Action

Completed Sprint 2 final verification:
1. Live Identity-issued JWT pass-through verified through API Gateway (and direct) to Clinical. Valid Identity badge-login token is accepted and yields authenticated 404 on unmapped protected paths.
2. Missing, malformed, wrong-key, and expired tokens are rejected with 401 Unauthorized.
3. Running Clinical Docker container verified using the 4-minute (240s) healthcheck start period and reports healthy.
4. Stable private `JWT_SECRET_KEY` configured in `.env` (git-ignored) and verified resolving identically in both Identity and Clinical containers at runtime.
5. All regressions passed: full Maven reactor build succeeded (11/11 modules), Clinical test suite (10/10) passed, Eureka registration UP, and existing Doctor/Patient routes functional.

## Next Steps

1. Sprint 2 closed.
2. Proceed to Phase 3: Append-Only Clinical Records (/plan 3).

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