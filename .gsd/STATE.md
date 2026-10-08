---
updated: 2026-10-08
---

# Project State

## Current Position

**Milestone:** clinical-v1
**Phase:** 3 - Clinical Domain Foundation (Append-Only Clinical Records)
**Status:** in_progress (Wave 1 complete)
**Plan:** 3.1 - Wave 1 schema & domain model implemented and verified

## Last Action

Completed Phase 3 Wave 1 (Schema + Domain Model):
1. Created Flyway migration `V1__init_clinical_domain_schema.sql` defining all 8 domain tables, constraints, foreign keys (`ON DELETE RESTRICT`), and indexes in `heal_clinical`.
2. Created domain enums: `AuthorRole`, `EntryType` (exact 20 types), `OrderKind`, `OrderPriority`.
3. Created JPA entities with defensive `@Column(updatable = false)` and UUID/BIGINT/Instant/JSONB mappings.
4. Created append-only repositories inheriting from `ImmutableRepository` with zero delete/update operations.
5. All 30 clinical tests passing including live PostgreSQL integration tests for migration, mapping, and constraints.
6. Rebuilt and verified `clinical-service` container healthy, Eureka UP, Actuator UP, Gateway route functional. Full Maven reactor (11/11 modules) passing.

## Next Steps

1. Wave 1 closed and committed.
2. Proceed to Wave 2: Service Layer & Domain Invariants (encounter, entry, lineage, and role matrix services).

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