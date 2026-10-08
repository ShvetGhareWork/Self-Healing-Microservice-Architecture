---
milestone: clinical-v1
version: 0.1.0
updated: 2026-10-06
---

# Clinical V1 Roadmap

> **Current Phase:** 2 - Clinical Service Foundation (Sprint 2)
> **Status:** verifying

## Must-Haves (from SPEC)

- [ ] Clinical Service is a separate Spring Boot service on port 8088, registered with Eureka and backed only by `heal_clinical`.
- [ ] The Gateway routes `/clinical/**` to Clinical Service, while Clinical itself verifies Identity-issued JWTs on protected routes.
- [ ] V1 permits DOCTOR and NURSE to access all patient records with no assignment check; Sprint 2 establishes JWT-authenticated principal context but defers record-role authorization until record APIs exist.
- [ ] Clinical foundation exposes a health endpoint and has container/build verification.
- [ ] Existing Identity, Patient, and Doctor service business logic and frontend remain unchanged.

## Phases

### Phase 1: Clinical Domain & Contract Finalization
**Status:** ✅ Complete
**Objective:** Finalize Clinical ownership, V1 authorization, append-only correction semantics, REST contract, and PostgreSQL schema design.
**Artifacts:** `.gsd/SPEC.md`, `.gsd/DOMAIN.md`, `.gsd/API.md`, `.gsd/DATABASE.md`, `.gsd/ARCHITECTURE.md`, `.gsd/STACK.md`.

### Phase 2: Clinical Service Foundation (Sprint 2)
**Status:** ✅ Complete
**Objective:** Create and integrate the Clinical service shell, database connection, service discovery, gateway route, JWT verification foundation, and health endpoint. Do not implement Clinical record APIs in this phase.
**Depends on:** Phase 1; `.gsd/SPEC.md` is `FINALIZED`.

**Plans:**
- [x] Plan 2.1: Clinical Service Foundation implementation
- [x] Verify live Identity-issued JWT pass-through and final container health configuration

### Phase 3: Append-Only Clinical Records
**Status:** 🟡 In Progress
**Objective:** Implement encounter and typed Clinical entry APIs from the finalized contracts, including role checks, signed immutability, corrections, and lineage.
**Depends on:** Phase 2; `.gsd/SPEC.md` is `FINALIZED`.

**Plans:**
- [x] Wave 1: Schema + Domain Model (Flyway migration, domain enums, JPA entities, append-only repositories)
- [x] Wave 2: Service Layer & Domain Invariants (encounter, entry, lineage, and role matrix services)
- [ ] Wave 3: REST API Controllers & Security Integration
- [ ] Wave 4: End-to-End Verification & Contract Validation

## Sprint 2 Scope

Included: module scaffold, Spring Boot foundation, Eureka registration, `heal_clinical` connection, Flyway configuration without a domain migration, Dockerfile, Docker Compose integration, Gateway route, Identity HMAC JWT verification foundation, and health endpoint.

Excluded: Clinical encounter/entry REST implementation, frontend changes, assignment authorization, changes to Patient/Doctor/Identity business logic, Kafka, self-healing/ML, billing, and patient portal.