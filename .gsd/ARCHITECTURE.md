# Architecture Map

> Brownfield discovery snapshot: 2026-10-06. Clinical target state is proposed, not implemented.

## Overview

The repository is a Maven multi-module Spring Boot system with a Next.js frontend. Eureka provides service discovery, Spring Cloud Gateway routes browser/API traffic, and a single PostgreSQL container hosts separate logical databases for several services. Kafka is used for selected asynchronous events. There is no `clinical-service` module, Clinical database, or gateway route for Clinical records.

## Current System

```text
Browser
  -> frontend (Next.js :3000)
  -> api-gateway (:8080)
  -> Eureka-discovered identity, patient, doctor, department, appointment,
     insurance, and admin-analytics services

Services -> PostgreSQL container (separate logical databases)
Identity / Patient / Insurance -> Kafka where configured
```

### Service inventory

| Service | Port | Current responsibility / storage |
|---|---:|---|
| `eureka-server` | 8761 | Service registry. |
| `api-gateway` | 8080 | Path-based routing, CORS, circuit-breaker fallbacks, and Eureka load balancing. |
| `identity-service` | 8081 | Users, staff credentials, roles, badge/password authentication, and JWT issuance; PostgreSQL database `Self-heal-arch`. |
| `patient-service` | 8082 | Patient demographic/master record; database `heal_patient`. |
| `doctor-service` | 8083 | Doctor directory (`userId`, name, specialization, email); database `heal_doctor`. |
| `department-service` | 8084 | Department data; database `heal_department`. |
| `appointment-service` | 8085 | Appointment data; database `heal_appointment`. |
| `insurance-service` | 8086 | Insurance data; database `heal_insurance`. |
| `admin-analytics-service` | 8087 | Admin analytics endpoints; no database is configured in Compose. |
| `clinical-service` | 8088 | **Approved target only; not implemented.** Owns Clinical encounters/entries and the `heal_clinical` database. |

Compose uses one `postgres-db` container, with init SQL creating logical databases for patient, doctor, department, appointment, and insurance. Identity uses the default database. Kafka is a single broker. Services join `hospital-network`; the gateway and services register/discover through Eureka. `heal_clinical` is approved for Clinical but is not yet created in Compose. Clinical must never write another service's schema.

## Clinical Frontend and Authentication

Relevant frontend surfaces:

- `frontend/app/clinical/login/page.tsx`: QR camera and manual badge entry; calls `frontend/lib/api/clinicalAuth.ts`.
- `frontend/lib/api/clinicalAuth.ts`: posts to `/auth/badge-login` through the gateway.
- `frontend/app/clinical/dashboard/page.tsx`: currently displays hard-coded counters and quick-action placeholders; no Clinical API calls are present there.
- `frontend/app/(clinical)/terminal/page.tsx` and `workspace/page.tsx`: both render the same `ClinicalTerminal` placeholder. This is separate from the `/clinical/dashboard` route.
- `frontend/components/clinical/InactivityLogout.tsx`: inactivity handling for the terminal area.
- `frontend/middleware.ts`: decodes JWT claims to gate selected page routes. This is frontend routing protection, not backend authorization.

The badge endpoint in Identity Service checks `(staffId, badgeToken)`, rejects inactive users, and returns a JWT plus profile fields. The signed token currently contains `sub` (username), `userId`, `roles`, `fullName`, `email`, and `staffId`. Existing role values include `DOCTOR`, `NURSE`, `PATHOLOGIST`, `LAB_TECHNICIAN`, `INSURANCE_COORDINATOR`, `ADMIN`, `ADMINISTRATIVE`, and `PATIENT`. `staffId` is the staff-facing identifier; `userId` is the identity database key. The clinical UI's role fallback is not a valid authorization source; backend decisions must use verified token claims.

## Existing Service Boundaries

### Identity Service

Identity Service is the source of login credentials, staff/user identity, role membership, and JWT issuance. `AuthUtil` signs HMAC JWTs; `AuthService.badgeLogin` returns them. Identity's own servlet security filter parses bearer tokens, loads the user, and builds Spring authorities. That filter protects Identity Service endpoints only; it is not automatically active in other services.

### Patient Service

Patient Service owns a demographic record with a numeric `Long` ID, first/last name, email, gender, birth date, blood group, and optional `userId`. Current REST routes include `GET /patients`, `GET /patients/{id}`, `GET /patients/profile`, blood-group counts, and `POST /patients`. It has no encounter, vitals, diagnosis, note, order, or discharge model. Clinical must store patient references, not duplicate or mutate master demographics.

### Doctor Service

Doctor Service owns a directory record with numeric ID, optional `userId`, name, specialization, and email. Current routes are `GET /doctors`, `GET /doctors/{id}`, and `POST /doctors/onboard`. It has no clinical note/order model and no `staffId` field. Use the verified Identity principal for author attribution and permission checks; directory enrichment is optional and must not become an authorization dependency.

## Security and Data Risks

- The Gateway YAML defines routes and circuit breakers but no JWT authentication/authorization filter or security chain was found. Patient and Doctor modules likewise have no Spring Security configuration/dependency or method-security annotations.
- Identity's JWT filter authenticates requests entering Identity Service; it does not secure the other independently exposed service ports. Clinical must authenticate and authorize requests itself, including requests that bypass the Gateway.
- Identity JWT signing uses `JWT_SECRET_KEY` with an application default. Compose does not currently inject `JWT_SECRET_KEY`. The Clinical verifier's key distribution must be designed; do not copy a secret literal into Clinical code or trust decoded, unsigned claims.
- Existing `RolePermissionMapping` covers patient, appointment, user, and report permissions; it has no clinical-record permissions. Clinical needs an explicit least-privilege policy.
- Patient Service exposes demographic read routes and has no observed backend authorization. Clinical integration must use a defined service-to-service boundary and fail closed when patient existence cannot be established; this is not an assignment check.
- V1 policy explicitly allows DOCTOR and NURSE roles to access all patients; no assignment/care-team check is part of the Clinical V1 path.
- A separate teammate owns future doctor/patient assignment. The future authorization-policy integration receives actor, patient ID, and encounter ID; Clinical does not own assignment data and does not enforce it in V1.

## Approved Clinical Boundary (Target)

Clinical Service owns clinical care episodes/encounters and append-only clinical entries: doctor-authored consultation/findings/diagnosis/differentials/plans/SOAP/prescriptions/orders/referrals/follow-up/discharge, and nurse-authored vitals/medication administration/nursing notes/fluid I/O/incidents/handover/doctor flags. It stores an external Patient Service identifier and clinical content in `heal_clinical`. It does not own demographics, staff accounts, doctor directory, admissions, beds, wards, or operational lifecycle. V1 DOCTOR and NURSE roles may access all patients; assignment-based authorization is a future policy integration owned by another teammate.

Target request flow:

1. Clinical frontend sends the Identity-issued bearer token to the Gateway.
2. Gateway routes `/clinical/**` to the Eureka service ID for Clinical Service.
3. Clinical Service verifies the token signature and expiry, derives actor identity and roles from verified claims, and enforces the DOCTOR/NURSE entry-type permissions. V1 has no patient-assignment authorization check.
4. Clinical Service writes only its own `heal_clinical` database. Patient master data is resolved through Patient Service APIs when needed; no cross-service database reads or foreign keys are used.

This is an approved target boundary only. No route, service, database, endpoint, or UI behavior is added in this planning task.

## Historical Plan Conflicts

`implementation_plan_overall` is historical input, not the current architecture contract. Its following proposals conflict with this Clinical scope:

| Historical proposal | Current decision / conflict |
|---|---|
| Put vitals, notes, assessment, orders, and discharge under `/api/patients/{id}/...`. | Rejected: Patient Service remains demographic/master-data owner; Clinical Service owns clinical records. |
| Update an assessment with `PUT` and expose mutable notes/orders. | Rejected for signed records: append corrections/events; never overwrite or delete signed entries. |
| Build the patient journey portal, billing/payment, insurance journey, and broad patient-facing APIs in the same effort. | Explicitly out of scope for this Clinical service work. |
| Implement admission diagnosis, severity, ward/bed, and a generalized patient search model without a clear owner. | Clinical owns clinical entries only. Admission/bed/ward lifecycle remains with its existing operational owner; Clinical may store opaque references where needed. |
| Treat role-aware redirect as missing. | Current `frontend/lib/auth.ts` already maps clinical roles to `/terminal`; badge login navigates to `/clinical/dashboard`. |
| Treat `/terminal/workspace` as an empty workspace. | It exists but currently renders the same terminal placeholder as `/terminal`; `/clinical/dashboard` is a separate static dashboard. |

## Test and Build Conventions

- Root `pom.xml` defines Java 21, Spring Boot 3.4.3, Spring Cloud 2024.0.0, and the multi-module reactor.
- Existing backend tests are currently only under Identity Service: JUnit 5/Mockito service tests and a Spring MVC integration test. No `src/test` files were found for Patient Service, Doctor Service, or Gateway.
- Frontend package scripts provide `npm run build`, `npm run lint`, and `npm run dev`; no frontend test script or test files were found.
- Existing Java modules use module-local POMs and `application.yaml`; Patient and Doctor use JPA `ddl-auto: update`. The database-init SQL is under `docker/postgres-init/`.

## GSD State

Sprint 1 has finalized `.gsd/SPEC.md` and added `.gsd/DOMAIN.md`, `.gsd/API.md`, and `.gsd/DATABASE.md`. Sprint 2 is an implementation plan only; the Clinical service, database, Gateway route, and Compose integration do not yet exist. The GSD planning lock is satisfied by the finalized SPEC, but this document update itself performs no application implementation.

## Evidence References

- Repository planning lock and module/version registry: [PROJECT_RULES.md](../PROJECT_RULES.md#L20), [pom.xml](../pom.xml#L9), [pom.xml](../pom.xml#L22), [pom.xml](../pom.xml#L25), [pom.xml](../pom.xml#L34).
- Container ports, databases, and network: [docker-compose.yml](../docker-compose.yml#L32), [docker-compose.yml](../docker-compose.yml#L49), [docker-compose.yml](../docker-compose.yml#L79), [docker-compose.yml](../docker-compose.yml#L106), [01-create-databases.sql](../docker/postgres-init/01-create-databases.sql#L1).
- Gateway routes: [application.yaml](../api-gateway/src/main/resources/application.yaml#L35), [application.yaml](../api-gateway/src/main/resources/application.yaml#L45), [application.yaml](../api-gateway/src/main/resources/application.yaml#L55).
- Clinical frontend and routing: [page.tsx](../frontend/app/clinical/login/page.tsx#L6), [page.tsx](../frontend/app/clinical/login/page.tsx#L134), [page.tsx](../frontend/app/clinical/dashboard/page.tsx#L20), [page.tsx](../frontend/app/clinical/dashboard/page.tsx#L123), [middleware.ts](../frontend/middleware.ts#L6), [auth.ts](../frontend/lib/auth.ts#L118), [page.tsx](../frontend/app/%28clinical%29/terminal/workspace/page.tsx#L4).
- Identity token, badge login, and roles: [AuthUtil.java](../identity-service/src/main/java/com/example/identity/security/AuthUtil.java#L31), [AuthService.java](../identity-service/src/main/java/com/example/identity/security/AuthService.java#L131), [RoleType.java](../identity-service/src/main/java/com/example/identity/entity/type/RoleType.java#L3).
- Patient/doctor ownership and endpoints: [Patient.java](../patient-service/src/main/java/com/example/patient/entity/Patient.java#L13), [PatientController.java](../patient-service/src/main/java/com/example/patient/controllers/PatientController.java#L14), [Doctor.java](../doctor-service/src/main/java/com/example/doctor/entity/Doctor.java#L7), [DoctorController.java](../doctor-service/src/main/java/com/example/doctor/controllers/DoctorController.java#L13).
- Historical proposal conflicts: [implementation_plan_overall](../implementation_plan_overall#L137), [implementation_plan_overall](../implementation_plan_overall#L146), [implementation_plan_overall](../implementation_plan_overall#L183).
- GSD map and lock requirements: [map.md](../.agent/workflows/map.md#L27), [codebase-mapper SKILL.md](../.agents/skills/codebase-mapper/SKILL.md#L140), [PROJECT_RULES.md](../PROJECT_RULES.md#L20).
- Finalized V1 role, ownership, and immutability contract: [SPEC.md](SPEC.md), [DOMAIN.md](DOMAIN.md), [API.md](API.md), [DATABASE.md](DATABASE.md).