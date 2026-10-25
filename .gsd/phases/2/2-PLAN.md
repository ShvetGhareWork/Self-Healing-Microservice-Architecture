---
phase: 2
plan: 1
wave: 1
gap_closure: false
---

# Plan 2.1: Clinical Service Foundation (Sprint 2)

## Objective

Create the infrastructure foundation for the new Clinical bounded-context service on port 8088, with its own `heal_clinical` database, Eureka registration, Gateway route, JWT verification, Docker image, and health endpoint. This plan is for future Sprint 2 execution only; it does not implement encounter or clinical-record APIs.

## Context

Load these finalized contracts before execution:

- `.gsd/SPEC.md`
- `.gsd/ARCHITECTURE.md`
- `.gsd/STACK.md`
- `.gsd/DOMAIN.md`
- `.gsd/API.md`
- `.gsd/DATABASE.md`
- `pom.xml`
- `docker-compose.yml`
- `docker/postgres-init/01-create-databases.sql`
- `api-gateway/src/main/resources/application.yaml`
- `identity-service/src/main/java/com/example/identity/security/AuthUtil.java`

## Tasks

<task type="auto">
  <name>Scaffold the Clinical Spring Boot module</name>
  <files>
    pom.xml
    clinical-service/pom.xml
    clinical-service/Dockerfile
    clinical-service/src/main/java/com/example/clinical/ClinicalServiceApplication.java
    clinical-service/src/main/resources/application.yaml
  </files>
  <action>
    Add `clinical-service` to the root Maven reactor and create a Java 21 / Spring Boot 3.4.3 module following the existing service package, POM, and executable-JAR Dockerfile conventions. Configure the service name `clinical-service`, port 8088, Eureka client, PostgreSQL/JPA, validation, and Actuator. Reuse the repository-managed dependency versions; add only dependencies required for this service foundation and JWT verification.

    AVOID: placing clinical entities in Patient or Doctor modules, copying their database configuration without changing database ownership, adding Kafka, or creating API controllers/mock Clinical APIs.
    USE: a standalone service module with isolated configuration and no cross-service database access.
  </action>
  <verify>
    Windows PowerShell from repository root: `cmd /c mvnw.cmd -pl clinical-service -am test`; Bash from repository root: `./mvnw -pl clinical-service -am test`; `docker build -t clinical-service:local clinical-service`.
  </verify>
  <done>
    Maven recognizes and builds `clinical-service`; the Java 21 executable JAR packages in the service image; no clinical record API or domain implementation exists in this foundation task.
  </done>
</task>

<task type="auto">
  <name>Connect database, Eureka, Compose, and health</name>
  <files>
    clinical-service/src/main/resources/application.yaml
    clinical-service/pom.xml
    docker/postgres-init/01-create-databases.sql
    docker-compose.yml
  </files>
  <action>
    Create the `heal_clinical` logical database and configure Clinical to connect to it using environment-provided host, port, database, username, and password. Register `clinical-service` with Eureka. Add the Spring Boot-managed Flyway core and PostgreSQL support already used by Identity Service and enable Flyway configuration, but do not create a migration or domain table in Sprint 2. Disable Hibernate schema auto-update. Add the Clinical container to `hospital-network`, publish port 8088, and order startup after PostgreSQL and Eureka readiness. Expose `/actuator/health` for container/deployment health checks and limit Actuator exposure to approved health/info endpoints.

    Configure a required external `JWT_SECRET_KEY` variable for both Identity and Clinical Compose containers so they verify/sign with the same deployment secret; do not put a secret value in Compose or source. Identity Java/business logic remains unchanged.

    AVOID: reusing `heal_patient`/`heal_doctor`, direct cross-database access, adding assignment tables/checks, or storing operational admission/bed/ward state.
    USE: the isolated schema in `.gsd/DATABASE.md`, a separate migration credential at deployment, and the existing Compose network/service naming patterns.
  </action>
  <verify>
    `docker compose config -q`; Windows PowerShell: `cmd /c mvnw.cmd -pl clinical-service -am test`; Bash: `./mvnw -pl clinical-service -am test`; after Sprint 2 deployment, confirm `http://localhost:8088/actuator/health` is healthy, the Clinical instance appears in Eureka, and the database connection is healthy without any Clinical domain table.
  </verify>
  <done>
    Compose defines Clinical on port 8088 with its own `heal_clinical` database, required shared JWT secret injection, health check, and Eureka dependency. Flyway is configured with no domain migration; the database has no Clinical domain tables. No other service owns or accesses Clinical data.
  </done>
</task>

<task type="auto">
  <name>Route Clinical traffic and verify JWT foundation</name>
  <files>
    api-gateway/src/main/resources/application.yaml
    clinical-service/pom.xml
    clinical-service/src/main/java/com/example/clinical/security/ClinicalSecurityConfig.java
    clinical-service/src/main/java/com/example/clinical/security/IdentityJwtVerifier.java
    clinical-service/src/test/java/com/example/clinical/security/IdentityJwtVerifierTest.java
    clinical-service/src/test/java/com/example/clinical/security/ClinicalSecurityConfigTest.java
    docker-compose.yml
  </files>
  <action>
    Add a Gateway route for `/clinical/**` to `lb://CLINICAL-SERVICE` following the current circuit-breaker route convention. Configure Clinical's servlet security to verify the current Identity HMAC-signed JWT using the shared environment key, validate signature and expiration before reading `userId`, `staffId`, and `roles`, and reject malformed, expired, or bad-signature tokens. Pin accepted signing behavior to the existing Identity token contract; do not accept unsigned tokens or trust frontend claims. For this foundation only, require a valid authenticated principal for `/clinical/**` but do not enforce a role allowlist or entry-type authorization. Attach verified claims to the authenticated principal so the future domain API can enforce `.gsd/SPEC.md`. Permit only the explicitly configured health endpoint without a bearer token. Ensure these checks also apply when port 8088 is called directly.

    Add focused tests for valid Identity tokens, missing/invalid/expired tokens, verified principal claims, configuration-supplied signing key, unauthenticated health access, and authenticated access to a protected unmapped path. Do not test or implement the Clinical role matrix in this sprint. No controller or mock record endpoint is needed to test this foundation.

    AVOID: relying on Gateway-only checks, modifying Identity JWT business logic, implementing assignment authorization, or adding role/entry-type authorization before the Clinical record API exists.
    USE: the finalized token-verification and direct-service requirements in `.gsd/SPEC.md`; defer its role/entry-type matrix to the record API sprint.
  </action>
  <verify>
    Windows PowerShell: `cmd /c mvnw.cmd -pl clinical-service -am test`; Bash: `./mvnw -pl clinical-service -am test`; `docker compose config -q`; after deployment, prove missing/invalid JWT requests return 401, a valid signed JWT establishes an authenticated principal without role filtering, health returns 200, and the Gateway route resolves to Clinical.
  </verify>
  <done>
    Gateway routes the Clinical prefix; Clinical itself verifies Identity JWT signature/expiry and establishes the principal at the service boundary. Security tests prove bypassing the Gateway does not bypass authentication. No clinical record API or role/entry-type authorization is implemented.
  </done>
</task>

## Must-Haves

- [ ] A separate `clinical-service` module builds for Java 21 / Spring Boot 3.4.3 and listens on port 8088.
- [ ] Clinical persists only in `heal_clinical`; the schema follows `.gsd/DATABASE.md` and is versioned.
- [ ] Clinical registers with Eureka and is reachable through the Gateway's `/clinical/**` route.
- [ ] Clinical verifies Identity HMAC JWT signature and expiry itself, including direct port access, and establishes verified principal claims without implementing the role/entry-type matrix.
- [ ] `/actuator/health` is available for health checks without exposing unrelated Actuator endpoints.
- [ ] Compose injects one externally supplied signing secret into Identity and Clinical without storing the value in tracked files; Flyway is configured with no domain migration or Clinical table.
- [ ] No clinical-record endpoints, UI, assignment authorization, Kafka, self-healing/ML, billing, or patient-portal work is included in Sprint 2.

## Success Criteria

- [ ] Maven unit/security tests pass.
- [ ] Docker image builds and Compose configuration validates.
- [ ] Runtime proof confirms health, Eureka registration, Gateway routing, invalid-token rejection, and direct-service protection.
- [ ] No Patient Service, Doctor Service, Identity Java/business logic, or frontend source changes are needed.
