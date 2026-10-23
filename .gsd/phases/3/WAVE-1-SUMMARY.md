# Phase 3 — Wave 1 Summary: Schema & Domain Model

## Objective
Implement Wave 1 of Phase 3: Flyway schema migration, domain enums, JPA entities, append-only Spring Data repositories, and automated verification against PostgreSQL `heal_clinical`.

## Changes Implemented

1. **Flyway Database Migration**:
   - `clinical-service/src/main/resources/db/migration/V1__init_clinical_domain_schema.sql`
   - Created all 8 domain tables defined in `DATABASE.md`:
     - `clinical_encounter`
     - `clinical_entry`
     - `clinical_entry_content`
     - `prescription`
     - `prescription_item`
     - `clinical_order`
     - `vital_measurement`
     - `medication_administration`
   - Configured all constraints (`chk_author_role`, `chk_entry_type`, `chk_correction_integrity`, `uq_prescription_item_number`, `chk_order_kind`).
   - Configured foreign keys with `ON DELETE RESTRICT`.
   - Configured partial unique index `uq_clinical_entry_supersedes` on `supersedes_entry_id` (`WHERE supersedes_entry_id IS NOT NULL`) to strictly prevent branching.
   - Configured timeline and audit indexes.

2. **Domain Enums**:
   - `AuthorRole`: `DOCTOR`, `NURSE`.
   - `EntryType`: exact 20 finalized entry types (13 DOCTOR types, 7 NURSE types).
   - `OrderKind`: `LAB`, `IMAGING`, `PROCEDURE`.
   - `OrderPriority`: `ROUTINE`, `URGENT`, `STAT`.

3. **JPA Entities**:
   - `ClinicalEncounter`, `ClinicalEntry`, `ClinicalEntryContent`, `Prescription`, `PrescriptionItem`, `ClinicalOrder`, `VitalMeasurement`, `MedicationAdministration`.
   - Defensive `@Column(updatable = false)` on persisted fields.
   - UUID primary keys, BIGINT external IDs, TIMESTAMPTZ Instant mappings, JSONB mappings via `@JdbcTypeCode(SqlTypes.JSON)`.

4. **Append-Only Repositories**:
   - `ImmutableRepository<T, ID>` base interface extending Spring Data `Repository<T, ID>`. Excludes delete, update, remove, and `@Modifying` queries.
   - 8 domain repositories extending `ImmutableRepository`: `ClinicalEncounterRepository`, `ClinicalEntryRepository`, `ClinicalEntryContentRepository`, `PrescriptionRepository`, `PrescriptionItemRepository`, `ClinicalOrderRepository`, `VitalMeasurementRepository`, `MedicationAdministrationRepository`.

5. **Automated Tests**:
   - `EntryTypeTest`: 3 tests verifying exact vocabulary and role mappings.
   - `RepositoryDesignTest`: 3 tests verifying immutability design and absence of delete/update methods.
   - `EntityMappingContractTest`: 5 tests verifying table names, UUID keys, updatable = false, and types.
   - `FlywayMigrationScriptTest`: 1 test verifying schema script contents.
   - `ClinicalDatabaseSchemaIntegrationTest`: 8 tests verifying migration application, entity persistence, child mapping, branching protection (`409` constraint violation), check constraints, and referential integrity against real PostgreSQL `heal_clinical`.
   - `ClinicalSecurityConfigTest`: 6 regression tests passed.
   - `IdentityJwtVerifierTest`: 4 regression tests passed.
   - Total Clinical tests: 30/30 passed.
   - Full Maven reactor: 11/11 modules passed.

## Runtime Verification
- PostgreSQL container `heal_clinical` has exactly 8 domain tables + `flyway_schema_history` (rank 1, version 1, success = true).
- No unrelated databases (`Self-heal-arch`, `heal_patient`, `heal_doctor`) were modified.
- Clinical container rebuilt and running with status `healthy`.
- Eureka registration reports `CLINICAL-SERVICE` status `UP`.
- Direct Actuator health returns `{"status":"UP"}`.
- Unauthenticated requests return `401 Unauthorized` directly and through Gateway.
