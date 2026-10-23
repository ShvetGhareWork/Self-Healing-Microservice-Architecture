---
phase: 2
plan: 1
completed_at: 2026-10-08
status: complete
---

# Summary: Clinical Service Foundation

## Results

- **Tasks:** Foundation implementation and full verification completed.
- **Commits:** Sprint 2 foundation and verification closed.
- **Verification:** All 10/10 foundation checks passed. Live Identity-issued token verified passing through Gateway to Clinical; 4-minute healthcheck start period confirmed on running container; full Maven reactor (11/11 modules) passed; Clinical test suite (10/10) passed; database, Eureka, and existing routes regression passed.

## Files Changed

| File | Change | Description |
|---|---|---|
| `pom.xml` | Modified | Added the Clinical Maven module. |
| `clinical-service/**` | Created | Spring Boot foundation, PostgreSQL/Flyway/Eureka/Actuator config, Dockerfile, JWT principal verification, and tests. |
| `clinical-service/.dockerignore` | Created | Restricts the image context to the Dockerfile and packaged JAR. |
| `docker-compose.yml` | Modified | Added Clinical service, DB/JWT environment, health check (4m start period), and Kafka dependency links. |
| `docker/postgres-init/01-create-databases.sql` | Modified | Added `heal_clinical` initialization. |
| `api-gateway/src/main/resources/application.yaml` | Modified | Added `CLINICAL-SERVICE` route under `/clinical/**`. |
| `.gsd/ROADMAP.md` | Modified | Phase 2 marked Complete. |
| `.gsd/phases/2/2-PLAN.md` | Modified | Deferred role/entry authorization and domain migrations, per Sprint 2 scope. |
| `.gsd/phases/2/2-SUMMARY.md` | Modified | Final execution summary. |
| `.gsd/phases/2/VERIFICATION.md` | Modified | 10/10 checks verified with live proof. |
| `.gsd/STATE.md` | Modified | Current execution position (Phase 2 complete). |

## Deviations Applied

- Removed the planned domain migration from Sprint 2; Flyway is configured but creates no Clinical domain tables.
- Removed DOCTOR/NURSE allowlist enforcement from the foundation. The service authenticates verified JWT principals only; record authorization remains for the later domain API sprint.
- Added a service `.dockerignore` after Docker Desktop repeatedly canceled large context uploads.
- Extended the Clinical health-check start period to four minutes after the observed cold start took approximately 181 seconds.
- Re-permitted error dispatches in ClinicalSecurityConfig so that DispatcherServlet 404 responses on unmapped endpoints correctly pass through to authenticated callers rather than being intercepted as unauthenticated.

## Evidence

- `mvnw -f pom.xml -pl clinical-service test`: **10 tests passed**.
- `mvnw -f pom.xml test`: **all 11 Maven reactor modules succeeded**.
- `mvnw -f pom.xml -pl clinical-service -am package -DskipTests`: **BUILD SUCCESS**.
- `docker build -t clinical-service:latest ...`: **image built successfully**.
- `docker compose config -q`: **passed** with stable `JWT_SECRET_KEY`; verified 240s start period in container health check inspection.
- `docker exec postgres-db psql -U postgres -d heal_clinical -tAc "SELECT current_database()"`: returned `heal_clinical`.
- Public `http://localhost:8088/actuator/health`: returned `200` and `{"status":"UP"}`.
- Clinical logs: Hikari connected to `jdbc:postgresql://postgres-db:5432/heal_clinical`; Eureka registration returned `204` for `CLINICAL-SERVICE`.
- `GET http://localhost:8080/clinical/foundation-protected` without a token / with malformed / wrong-key / expired token: returned `401 Unauthorized`.
- `GET http://localhost:8080/clinical/foundation-protected` with real Identity-issued JWT: returned `404 Not Found` (authenticated by Clinical and DispatcherServlet reached).
- `GET /doctors/2147483647` and `GET /patients/2147483647` through Gateway: returned each service's own `404` response.
- Clinical database tables: only Flyway's `flyway_schema_history`; no domain tables or migration were created.

## Outstanding

None. Sprint 2 verification complete. Ready for Phase 3.