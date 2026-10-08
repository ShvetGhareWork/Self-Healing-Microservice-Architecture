# Technology Stack

> Brownfield discovery snapshot: 2026-10-06. Versions are read from repository manifests/configuration.

## Runtime and Frameworks

| Technology | Version | Current use |
|---|---|---|
| Java | 21 | Spring Boot microservices. |
| Spring Boot | 3.4.3 | Root Maven parent for backend modules. |
| Spring Cloud | 2024.0.0 | Gateway, Eureka client, and cloud integrations. |
| Next.js | 16.3.3 | Frontend app and pages routers. |
| React / React DOM | 19.2.8 | Frontend UI. |
| Node.js | 20+ | Documented frontend prerequisite. |
| PostgreSQL | 15 (Alpine image) | Shared database server with per-service logical databases. |
| Apache Kafka | 4.1.1 | Single-broker event transport in Compose. |
| Docker Compose | Compose file version `3.8` | Local multi-service network and infrastructure. |

## Backend Patterns and Dependencies

| Area | Existing convention |
|---|---|
| Build | Root Maven reactor (`pom.xml`, `mvnw`, `mvnw.cmd`); each service is a module with its own POM. |
| Web | Spring MVC controllers in data services; Spring Cloud Gateway is reactive. |
| Persistence | Spring Data JPA, Hibernate, PostgreSQL JDBC. Patient and Doctor currently set `ddl-auto: update`. |
| Validation | `spring-boot-starter-validation` in Identity, Patient, and Doctor. |
| Discovery | Eureka server/client, service IDs uppercase in `lb://...` Gateway routes. |
| Resilience | Gateway circuit-breaker routes use Resilience4j fallbacks. |
| Authentication | Identity uses Spring Security, OAuth2 client/resource-server dependencies, JJWT 0.12.6, and HMAC-signed tokens. Other examined services do not currently configure JWT authorization. |
| Messaging | Spring Kafka where used; Patient publishes patient-created events; Identity consumes/publishes staff/login events. |
| Tests | Spring Boot test starter; Identity also uses Spring Security Test. Existing tests use JUnit 5, Mockito, and MockMvc. |
| Container image | Service Dockerfiles use `eclipse-temurin:21-jre-alpine` and copy a built executable JAR. |

The parent POM also manages ModelMapper 3.2.0, JJWT 0.12.6, and Logback 1.5.37. This list describes current code only; no dependency choice for a future Clinical module is approved by this discovery.

## Frontend

`frontend/package.json` pins Next.js and `eslint-config-next` to 16.3.3, React/React DOM to 19.2.8, and TypeScript to `^5`. It uses Tailwind CSS 4, Lucide React, Framer Motion, `jwt-decode`, Lenis, and ZXing browser/library packages. Scripts are `dev`, `build`, `start`, and `lint`; there is no test script or frontend test suite in the repository.

The current Clinical badge-login route calls the shared API base URL (default `http://localhost:8080`) and `/auth/badge-login`. No Clinical records API client exists.

## Infrastructure and Service Ports

| Component | Port | Infrastructure/configuration |
|---|---:|---|
| Frontend | 3000 | Next.js development/production server. |
| Eureka | 8761 | Registry. |
| Gateway | 8080 | Public API entry point. |
| Identity | 8081 | PostgreSQL `Self-heal-arch`; Kafka and SMTP configuration. |
| Patient | 8082 | PostgreSQL `heal_patient`; Kafka producer. |
| Doctor | 8083 | PostgreSQL `heal_doctor`. |
| Department | 8084 | PostgreSQL `heal_department`. |
| Appointment | 8085 | PostgreSQL `heal_appointment`. |
| Insurance | 8086 | PostgreSQL `heal_insurance`; Kafka. |
| Admin analytics | 8087 | Eureka-discovered service; no database configuration in Compose. |
| Clinical (planned) | 8088 | Not present; approved logical database is `heal_clinical`; requires Eureka registration. |
| PostgreSQL | host 7777 / container 5432 | One `postgres:15-alpine` container; init SQL creates service databases. |
| Kafka | 9092 | `apache/kafka:4.1.1`, single-node KRaft configuration. |

The Compose network is `hospital-network`. Compose currently hard-codes database development credentials, passes mail variables to Identity, and does not pass `JWT_SECRET_KEY`. Do not copy credentials or signing keys into source or discovery documents.

## Configuration and Schema Notes

- Service port, Eureka URL, database host/name, and Kafka bootstrap values are configured through `application.yaml` placeholders and Compose environment variables.
- Patient and Doctor each have a distinct logical database on the shared PostgreSQL server; this is logical ownership, not a separate database server/container.
- `docker/postgres-init/01-create-databases.sql` has no Clinical database entry today; Sprint 2 is planned to add `heal_clinical`.
- Patient and Doctor use Hibernate schema auto-update. Clinical uses versioned PostgreSQL migrations for its append-only schema; the Sprint 2 plan follows the existing Identity Flyway convention. No migration is created in this sprint.
- Identity issues signed tokens with `userId`, `staffId`, `roles`, and `sub`; `JWT_SECRET_KEY` provisioning/rotation across services remains a design decision.

## Build and Verification Commands

From the repository root:

```powershell
.\mvnw.cmd test
```

From `frontend/`:

```powershell
npm run build
npm run lint
```

There are no existing Patient/Doctor/Gateway tests and no frontend test runner. Future Clinical acceptance needs explicit backend authorization and immutable-correction tests rather than relying only on UI checks.

## Planned Clinical Stack Boundary

The approved baseline is a new Java 21 / Spring Boot 3.4.3 module, Spring Cloud 2024.0.0 Eureka client, PostgreSQL-owned `heal_clinical` persistence, Gateway routing, and port 8088. This is a target constraint, not an implemented module. Clinical will verify the existing Identity HMAC token using an externally injected shared `JWT_SECRET_KEY`. Use versioned schema migrations; Kafka is not part of the initial Clinical record API and must not be added without a concrete approved event use case.

## Evidence References

- Java/Spring versions and Maven modules: [pom.xml](../pom.xml#L9), [pom.xml](../pom.xml#L22), [pom.xml](../pom.xml#L25), [pom.xml](../pom.xml#L34).
- Frontend versions and scripts: [package.json](../frontend/package.json#L7), [package.json](../frontend/package.json#L18).
- Runtime services, ports, databases, and networking: [docker-compose.yml](../docker-compose.yml#L32), [docker-compose.yml](../docker-compose.yml#L49), [docker-compose.yml](../docker-compose.yml#L79), [docker-compose.yml](../docker-compose.yml#L106), [01-create-databases.sql](../docker/postgres-init/01-create-databases.sql#L1).
- Patient/doctor persistence conventions and API modules: [application.yaml](../patient-service/src/main/resources/application.yaml#L1), [application.yaml](../doctor-service/src/main/resources/application.yaml#L1), [patient-service pom.xml](../patient-service/pom.xml#L14), [doctor-service pom.xml](../doctor-service/pom.xml#L14).
- Identity token claims and gateway integration: [AuthUtil.java](../identity-service/src/main/java/com/example/identity/security/AuthUtil.java#L31), [application.yaml](../api-gateway/src/main/resources/application.yaml#L35).
- Build/test surfaces: [pom.xml](../pom.xml#L34), [StaffServiceTest.java](../identity-service/src/test/java/com/example/identity/service/StaffServiceTest.java#L30), [package.json](../frontend/package.json#L7).