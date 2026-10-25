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