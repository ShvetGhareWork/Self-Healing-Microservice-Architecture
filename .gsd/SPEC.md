# Stage 6: Watcher Service

> **Status**: `FINALIZED`

## Goal

Create an independent Java 21 / Spring Boot 3.x Watcher service at repository root in `watcher/`. It accepts telemetry, sends it to the existing `ml-anomaly-detector` FastAPI `/predict` endpoint, logs the returned prediction, and returns that prediction to the caller.

## Requirements

- Follow the repository's Maven, Spring Boot, package, configuration, logging, and testing conventions.
- Map Java telemetry fields to the real ML API snake_case request contract and deserialize its actual prediction response, including optional timestamps.
- Provide `POST /api/v1/watcher/analyze`, `GET /health`, and a detector readiness check.
- Configure the ML base URL and finite connect/read timeouts externally; distinguish detector failures from anomaly results and return sanitized errors.
- Validate telemetry and cover request mapping, predictions, invalid input, upstream HTTP errors, timeouts, and unavailable detector behavior with tests that do not require the Python service.
- Provide Docker packaging and compose-based Watcher-to-ML service discovery, plus a README with local and Docker instructions.
- Keep the Watcher limited to telemetry/anomaly-detection orchestration.

## Explicitly Out Of Scope

- Prometheus or Grafana integration.
- Decision Engine, recovery decisions, Recovery Executor, or Kubernetes APIs/actions.
- Retraining or changes to the existing ML detector, model, or artifacts.

## Acceptance Criteria

- Watcher builds and its Maven tests pass.
- Health and analyze endpoints work; analyze returns predictions from the actual ML service in local and Docker smoke tests.
- Detector unavailable/timeout/upstream error cases never become `anomaly=true` and never expose stack traces to API clients.
# SPEC.md - Clinical Service Specification

> **Status**: `FINALIZED`
>
> **Planning Lock**: This specification is finalized. Implementation must follow the Sprint 2 plan and acceptance criteria below.
>
> Sprint 1 domain/API/database contract, finalized 2026-10-06. This is a specification only; no application implementation is created by this document.

## Vision

Create a new Clinical bounded-context microservice that records attributable, role-scoped care activity as an append-only clinical record. It owns clinical content and encounter context, references Patient Service master records, and preserves signed history so corrections add context without erasing what was recorded.

## Goals

1. Establish Clinical Service as the sole owner of clinical/care records; Patient Service remains the owner of patient demographics/master data.
2. Enforce doctor and nurse permissions in the backend for every read and write, independent of frontend visibility.
3. Preserve author, role, time, and correction lineage for every recorded entry; never overwrite or delete signed entries.
4. Integrate with Identity-issued badge-authenticated JWTs and the existing gateway/service-discovery architecture without changing unrelated service business logic.

## Non-Goals

- Moving clinical data into Patient Service, Doctor Service, or Identity Service.
- Implementing patient demographics, staff identity, doctor-directory management, or badge authentication in Clinical Service.
- Implementing self-healing, ML/anomaly detection, billing, insurance workflows, or the patient portal.
- Building mock Clinical APIs or changing the existing frontend UI in this discovery task.
- Changing existing services' business logic as part of establishing this specification.
- Treating frontend route guards or hidden controls as security enforcement.

## Constraints and Starting Facts

- The Clinical Service is new and is planned for port `8088`.
- The repository baseline is Java 21, Spring Boot 3.4.3, Spring Cloud 2024.0.0, PostgreSQL, Kafka, Eureka, Spring Cloud Gateway, and Next.js 16.3.3.
- Identity badge login already works through `POST /auth/badge-login`; its signed JWT currently carries `sub`, `userId`, `staffId`, and `roles` (among other profile claims).
- Patient Service owns demographic/master data and currently identifies patients with a numeric `Long` ID. Doctor Service owns a small doctor directory and is not the identity/authorization authority.
- Clinical records must be stored in a separate Clinical-owned database. No cross-service database reads, shared clinical tables, or writes to another service's database are allowed.
- The existing frontend is mostly placeholder/static for Clinical; UI implementation is not part of this task.
- V1 doctors and nurses may access Clinical records for all patients. There is no doctor-patient assignment check in Clinical V1.
- A separate teammate owns future doctor/patient assignment. Clinical will expose a policy boundary that can consume that authorization later; no assignment table, assignment API, or assignment-based denial is part of V1.
- Clinical owns clinical encounters/care episodes, not hospital admissions, beds, wards, or operational lifecycle.

## Bounded Context and Responsibilities

Clinical Service owns:

- A clinical encounter/care-episode context sufficient to group care entries. It is independent of hospital admission, bed, ward, and other operational lifecycle; it may retain opaque references to those external concepts when useful.
- Clinical entries and typed clinical content authored by doctors or nurses.
- Signed record history, correction/supersession relationships, and audit attribution.
- Server-side authorization for Clinical read, create, sign, and correction operations.

Clinical Service does not own patient demographics, Identity users/roles/credentials, the doctor directory, hospital admissions, beds, wards, operational billing, insurance, or patient-portal presentation. It stores external identifiers and obtains master data through service APIs where needed; it never shares or queries another service's database.

## Actors and Role Policy

Identity roles observed in the current system include `DOCTOR`, `NURSE`, `PATHOLOGIST`, `LAB_TECHNICIAN`, `INSURANCE_COORDINATOR`, `ADMIN`, `ADMINISTRATIVE`, and `PATIENT`. This specification grants Clinical record permissions only to DOCTOR and NURSE. All other roles are denied by default unless a later finalized requirement grants a narrowly defined permission. Administrative status alone is not a clinical-record grant.

V1 access is role-scoped, not assignment-scoped: a DOCTOR or NURSE may read Clinical records for any patient. Do not add assignment/care-team checks to V1. A future authorization integration point will accept actor, patient, and encounter context so the separate assignment work can add restrictions without changing the record model or entry API. All roles outside DOCTOR and NURSE are denied Clinical record operations by default.

| Actor | Read clinical history | Create/sign allowed entries | Correct entries | Explicitly forbidden |
|---|---|---|---|---|
| Doctor | All patients in V1. | Consultation, findings, diagnosis/differentials, treatment plan, SOAP notes, prescriptions, lab/imaging/procedure orders, referrals, follow-up, and discharge. | Create a new correction only for a doctor-authored entry by the same Identity `userId`; retain the original. | Updating/deleting a committed entry; correcting another doctor's entry; creating nurse-only entry types. |
| Nurse | All patients in V1. | Vitals, medication administration, nursing notes, fluid input/output, incidents, handover, and Flag for Doctor. | Create a new correction only for a nursing entry by the same Identity `userId`; retain the original. | Creating diagnosis/differentials, prescriptions, or doctor orders; correcting another nurse's or a doctor's entry; mutating a doctor order through a flag or any other route. |
| Patient, admin/administrative, pathologist, lab technician, insurance coordinator, other/unknown role | Denied by default in this scope. | None. | None. | All Clinical record operations unless a future approved policy explicitly grants a subset. |

If a request contains multiple roles, authorization must be evaluated per requested operation and content type; role ordering or a frontend-provided role is not authoritative. Unknown roles and missing/invalid principals are denied. Assignment-based patient authorization is a future integration boundary owned by another teammate and is not a V1 authorization condition.

## Core Domain Concepts

- **Patient reference**: the Patient Service patient identifier (currently a `Long`) stored as an external reference. Clinical does not copy demographic fields as authoritative data.
- **Encounter**: a Clinical-owned context for one clinical care episode, associated with a Patient Service ID. It is not an admission, bed, ward, appointment, or operational-lifecycle record. It may retain opaque external appointment/admission references; those services remain the owners of those concepts.
- **Clinical entry**: an immutable, typed, patient/encounter-linked record containing clinical payload, server-derived author identity/role, recorded time, and any required category-specific data.
- **Doctor entry types**: consultation, findings, diagnosis/differentials, treatment plan, SOAP note, prescription, laboratory/imaging/procedure order, referral, follow-up, and discharge.
- **Nurse entry types**: vital-sign observation, medication administration, nursing note, fluid I/O, incident, handover, and Flag for Doctor.
- **Correction entry**: a new entry with a required reference to the original root entry, the immediately superseded entry, and a correction reason. It has its own author and timestamp. The original remains retrievable and unchanged. Later corrections reference the same root and the preceding correction, forming one traceable lineage.
- **Flag for Doctor**: a nurse-authored clinical entry requesting doctor attention. It may carry context/reference metadata, but must not update, cancel, acknowledge, or otherwise mutate a doctor order. Any response is a separate doctor-authored entry.
- **Medication administration**: a nurse record of administration; it may reference an existing doctor prescription/order but is not itself permission to create or alter that order.

## Record Lifecycle and Immutability

1. The service verifies the caller's JWT and validates the role, entry type, referenced patient/encounter, and payload before persistence. V1 does not perform doctor-patient assignment checks.
2. The frontend may hold unsaved form state locally. V1 has no persisted clinical drafts. Save & Sign sends a complete entry; the backend validates and commits it as an immutable record.
3. Doctor Save & Sign is an authenticated clinical attestation derived from the verified principal and server time. It is not a cryptographic PKI/e-signature implementation. Nurse entries are authenticated and attributed at commit and are immutable after commit.
4. No committed entry can be updated or deleted through REST, internal services, or ordinary database application operations. Any clinical state change is a new entry, not an in-place rewrite.
5. A correction is a separate immutable entry with root-entry reference, immediate predecessor reference, and required reason. The original remains visible and unchanged; correction history is not collapsed or erased.
	V1 also requires the correcting actor's verified `userId` to match the original entry author's `userId`, in addition to matching role and entry category.
6. The backend, not request payloads or the browser, sets author principal, staff ID, role, attestation, and timestamps from the verified JWT and server time.
7. A nurse Flag for Doctor appends a nursing entry and cannot change an order's state or content. A doctor's response is a separate doctor-authored entry.

## Authorization and Authentication Requirements

- Require a bearer token on every Clinical endpoint except explicitly documented health/actuator endpoints.
- Verify JWT signature and expiration in Clinical Service; reject missing, malformed, expired, or incorrectly signed tokens with `401`.
- Derive `userId`, `staffId`, and roles only from verified Identity-issued claims. Ignore or reject client-supplied author, role, and signed-at fields.
- Require a recognized DOCTOR or NURSE role for Clinical record access; enforce the entry-type matrix on the server. Both roles may access all patients in V1. Unauthorized operations return `403` without persisting data.
- Apply the same rules when Clinical is reached directly on port 8088, not only through Gateway.
- Do not trust the frontend middleware, local storage, a QR payload, or a profile fallback as proof of authorization.
- Do not hard-code the JWT signing key in Clinical. Clinical verifies the existing Identity HMAC-signed JWT using the same externally configured `JWT_SECRET_KEY`; deployment wiring must provide the same secret to Identity and Clinical. Never trust decoded-but-unverified claims.

## Service and API Boundaries

- Clinical is a separate Spring Boot/Eureka service planned on port `8088`, routed by the Gateway under a Clinical-specific path (proposed prefix `/clinical/**`; exact versioning and route are implementation decisions).
- Clinical APIs expose Clinical-owned resources and DTOs only. They must not add clinical subresources to `/patients/**` or call Patient Service repositories directly.
- Patient Service is the source for demographic lookup and patient existence. Clinical stores its external patient ID and performs read-only lookup through the service boundary; it never queries Patient Service's database. If patient existence cannot be established, no clinical write occurs.
- Identity Service remains the source for authentication, staff identity, and role claims. Clinical verifies the existing signed token and uses `userId` as the stable identity key, `staffId` for clinical attribution, and the verified `roles` claim for authorization.
- Doctor Service may provide directory/display information only. It is not required to authorize a record write; the signed Identity token is the role/principal source.
- API payloads must be validated and versionable. Reads should be paginated/ordered by recorded time and expose correction lineage. There must be no update/delete operation for signed entries; correction operations create a new entry.
- The V1 REST contract is defined in [.gsd/API.md](API.md): create/list Clinical encounters, read encounter entries and individual entries, append a typed entry, and append a correction with lineage/concurrency checks. No update/delete or draft endpoint exists.

## Database Ownership and Persistence

- Clinical Service owns the `heal_clinical` logical database on the PostgreSQL server. No clinical tables go into `Self-heal-arch`, `heal_patient`, or `heal_doctor`.
- Store patient and identity references as scalar external IDs; do not create cross-database foreign keys or JPA relationships into another service.
- Signed content and correction lineage must survive reads unchanged. Persistence must not expose update/delete paths for committed signed entries.
- The proposed schema, relationships, constraints, and indexes are defined in [.gsd/DATABASE.md](DATABASE.md). Schema creation belongs to the future implementation sprint; no migration is created now.
- Use versioned schema migrations for Clinical rather than relying on Hibernate `ddl-auto: update`. Backup/restore and confidentiality controls remain platform obligations; no unrelated retention or cryptographic-signature subsystem is added to this bounded sprint.

## Integration Points

| System | Direction | Contract / constraint |
|---|---|---|
| Identity Service | Frontend -> Identity for badge login; Identity -> Clinical via JWT claims | Existing `POST /auth/badge-login`; Clinical verifies token signature/expiry and derives actor from verified claims. Shared key is environment-injected. |
| API Gateway / Eureka | Client -> Gateway -> Clinical | Clinical registers as `clinical-service` and is routed under `/clinical/**`; service-side security also protects direct port 8088 access. |
| Patient Service | Clinical -> Patient Service | Read-only patient existence/demographic lookup by external patient ID; all DOCTOR/NURSE actors can access any patient in V1; never write demographics or access its DB directly. |
| Doctor Service | Optional Clinical -> Doctor Service | Directory/display enrichment only; no clinical content and no authorization authority. |
| Assignment service/boundary (future) | Future authorization-policy integration | Separate teammate owns assignment data. Not called or enforced in V1; future check receives actor, patient ID, and encounter ID without changing Clinical records. |
| PostgreSQL | Clinical -> Clinical-owned `heal_clinical` database | Isolated Clinical data boundary. |
| Kafka | None required for initial record API | Do not add Kafka unless a concrete approved Clinical event use case appears. |

## Acceptance Criteria

These are requirements for the future implementation; none are claimed implemented or verified by this discovery.

- [ ] Clinical Service is a separate Eureka-registered service on port 8088 with a separate Clinical-owned PostgreSQL database.
- [ ] Clinical writes and reads never modify Patient Service demographics, Doctor Service directory data, or another service's database.
- [ ] Valid, unexpired Identity JWTs are signature-verified by Clinical Service. Missing, expired, malformed, or bad-signature tokens receive `401` through both Gateway and direct service access.
- [ ] V1 DOCTOR and NURSE actors can read Clinical records for any existing patient; no assignment/care-team check is required or performed.
- [ ] Backend tests prove DOCTOR can create doctor entry types and NURSE can create nurse entry types only; all other roles are denied.
- [ ] Backend tests prove NURSE cannot create a diagnosis/differential, prescription, or doctor order by changing UI state, route, or request payload; denied attempts persist no record.
- [ ] Backend tests prove roles outside the approved matrix are denied by default.
- [ ] A signed entry cannot be updated or deleted; a correction request creates a new signed entry referencing the original and leaves the original content/identity retrievable and unchanged.
- [ ] Nurse Flag for Doctor creates a nurse-authored entry and produces no mutation to any doctor order.
- [ ] Author identity, staff ID, role, doctor attestation, and timestamp are server-derived; client-supplied metadata cannot impersonate another actor. Doctor attestation is authenticated user attestation, not PKI/e-signature.
- [ ] Patient references are checked through the Patient Service boundary; Clinical stores no duplicate authoritative demographics and no cross-service database relation. V1 access is unrestricted by assignments for DOCTOR/NURSE.
- [ ] V1 has no persisted drafts. Each successful create is committed and immutable; unsaved frontend state is not sent to the backend.
- [ ] Test evidence covers authorization matrix, immutable writes, correction lineage, Flag for Doctor non-mutation, patient lookup failure, and service/API integration.
- [ ] No self-healing, ML, billing, insurance, or patient-portal implementation is included in this scope.

## V1 Exclusions and Future Boundary

- Doctor/patient assignment and care-team restrictions are not implemented in V1. V1 DOCTOR and NURSE access all patients. The separate assignment teammate owns a future authorization integration; Clinical keeps patient and encounter IDs available to that policy without persisting assignment data.
- Diagnosis/medication/lab/imaging/procedure code catalogs and terminology integrations are not required for the initial API. V1 stores validated domain values and units supplied by the caller; do not add a terminology service or invent code systems.
- Hospital admission, bed, ward, and operational discharge state remain with their existing owners. Clinical may store opaque external references only.
- Kafka is not part of V1 record persistence.
- The schema and API decisions are specified in [DOMAIN.md](DOMAIN.md), [API.md](API.md), and [DATABASE.md](DATABASE.md). These are planning contracts, not implementation artifacts.

## Historical Planning Input

`implementation_plan_overall` is explicitly non-authoritative for this effort. Its patient-owned routes such as `/api/patients/{id}/vitals`, mutable `PUT` assessment, patient portal/billing/insurance pages, and broad care journey are not accepted as Clinical architecture. Existing role-aware redirect support is already present in `frontend/lib/auth.ts`; the current Clinical UI and route structure also differs from its claim of an empty `/terminal/workspace`.

## Sprint Status

Sprint 1 domain, API, and database decisions are finalized from the approved decisions supplied by the project owner. Sprint 2 is planned in [.gsd/ROADMAP.md](ROADMAP.md) and [.gsd/phases/2/2-PLAN.md](phases/2/2-PLAN.md). No implementation was performed while finalizing this contract.

## Discovery References

- Planning lock: [PROJECT_RULES.md](../PROJECT_RULES.md#L20).
- Current badge login and JWT claims: [page.tsx](../frontend/app/clinical/login/page.tsx#L134), [AuthService.java](../identity-service/src/main/java/com/example/identity/security/AuthService.java#L131), [AuthUtil.java](../identity-service/src/main/java/com/example/identity/security/AuthUtil.java#L37), [AuthUtil.java](../identity-service/src/main/java/com/example/identity/security/AuthUtil.java#L38), [AuthUtil.java](../identity-service/src/main/java/com/example/identity/security/AuthUtil.java#L41).
- Current role vocabulary: [RoleType.java](../identity-service/src/main/java/com/example/identity/entity/type/RoleType.java#L3).
- Patient master model/API and doctor directory/API: [Patient.java](../patient-service/src/main/java/com/example/patient/entity/Patient.java#L13), [PatientController.java](../patient-service/src/main/java/com/example/patient/controllers/PatientController.java#L14), [Doctor.java](../doctor-service/src/main/java/com/example/doctor/entity/Doctor.java#L7), [DoctorController.java](../doctor-service/src/main/java/com/example/doctor/controllers/DoctorController.java#L13).
- Gateway routing and current frontend-only route checks: [application.yaml](../api-gateway/src/main/resources/application.yaml#L35), [middleware.ts](../frontend/middleware.ts#L6), [middleware.ts](../frontend/middleware.ts#L67).
- Historical patient-owned/mutable API proposals and out-of-scope portal: [implementation_plan_overall](../implementation_plan_overall#L137), [implementation_plan_overall](../implementation_plan_overall#L146), [implementation_plan_overall](../implementation_plan_overall#L183).
- Detailed finalized contracts: [DOMAIN.md](DOMAIN.md), [API.md](API.md), [DATABASE.md](DATABASE.md), [Sprint 2 plan](phases/2/2-PLAN.md).
