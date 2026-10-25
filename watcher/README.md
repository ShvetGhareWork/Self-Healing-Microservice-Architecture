# Watcher Service

The Watcher is an independent Java 21 / Spring Boot 3.4.3 service that accepts telemetry and delegates anomaly detection to the existing Python Isolation Forest API. It validates incoming samples, calls the ML service, logs the returned prediction, and forwards the prediction to the caller.

**The Watcher currently performs anomaly detection orchestration only. Recovery decisions and Kubernetes actions are intentionally not implemented.** Prometheus and Grafana are also outside this stage.

## Flow

```text
Client telemetry
  -> POST /api/v1/watcher/analyze
  -> WatcherService
  -> MlAnomalyDetectorClient
  -> POST /predict on ml-anomaly-detector
  -> Isolation Forest prediction
  -> response returned to client
```

The service is organized under `com.example.watcher` with `controller`, `service`, `client`, `model`, `config`, and `exception` packages. The client interface isolates HTTP communication from orchestration.

## Configuration

| Environment variable | Default | Purpose |
| --- | --- | --- |
| `SERVER_PORT` | `8088` | Watcher HTTP port |
| `ML_SERVICE_URL` | `http://localhost:8000` | Base URL of the Python detector |
| `ML_CONNECT_TIMEOUT` | `2s` | Connection timeout |
| `ML_READ_TIMEOUT` | `5s` | Response/read timeout |

Local calls use `localhost:8000`. Compose overrides the URL to `http://ml-anomaly-detector:8000`, using Docker service discovery.

## API

### `GET /health`

Reports Watcher process health:

```json
{"status":"UP"}
```

Spring Boot Actuator health is also available at `GET /actuator/health`. `GET /api/v1/watcher/health/detector` calls the ML service health endpoint and reports whether its model is loaded.

### `POST /api/v1/watcher/analyze`

Request fields use the public camelCase format. `timestamp` is optional and accepts an ISO-8601 date-time.

```json
{
  "serviceName": "patient-service",
  "cpuUsage": 92.4,
  "memoryUsage": 84.1,
  "requestRate": 215.3,
  "latencyMs": 780.2,
  "errorRate": 8.7,
  "kafkaLag": 1250
}
```

The Watcher validates the sample and maps it to the detector's snake_case contract (`service_name`, `cpu_usage`, `memory_usage`, `request_rate`, `latency_ms`, `error_rate`, `kafka_lag`, and optional `timestamp`). The response is the prediction returned by the real detector, with `service_name`, `anomaly`, `anomaly_score`, `detector`, `model_version`, and optional `timestamp`. Prediction values are not generated or hardcoded by the Watcher.

## Failure Behavior

Invalid telemetry returns HTTP 400 with `status: INVALID_REQUEST`. Detector connection failures and 5xx responses return HTTP 503 with `status: DETECTOR_UNAVAILABLE`; timeouts return HTTP 503 with `status: DETECTOR_TIMEOUT`. An ML 4xx response or malformed ML response returns HTTP 502. Error responses contain stable status codes and sanitized messages; diagnostic causes are logged server-side. Detector failures are never converted into anomaly predictions.

## Local Run

From the repository root, start the ML service in one terminal:

```bash
cd ml-anomaly-detector
python -m uvicorn src.api.main:app --host 0.0.0.0 --port 8000
```

In another terminal, run the Watcher from the repository root:

```bash
./mvnw -pl watcher -am spring-boot:run
```

On Windows, run `mvnw.cmd -pl watcher -am spring-boot:run` from the repository root. The project Maven wrapper compiles for Java 21.

Example request:

```bash
curl -X POST http://localhost:8088/api/v1/watcher/analyze \
  -H "Content-Type: application/json" \
  -d '{"serviceName":"patient-service","cpuUsage":92.4,"memoryUsage":84.1,"requestRate":215.3,"latencyMs":780.2,"errorRate":8.7,"kafkaLag":1250}'
```

The returned prediction is the actual response from the running Isolation Forest service. Change the ML URL with `ML_SERVICE_URL` when it is not available at the default local address.

## Docker

From the repository root:

```bash
docker build -f watcher/Dockerfile -t watcher:stage6 .
```

To start the real ML service and Watcher together, run from the repository root:

```bash
docker compose -f watcher/docker-compose.yml up --build
```

The Watcher is exposed on port `8088` by default. Set `WATCHER_PORT` to change the host port, or set `WATCHER_CONTAINER_PORT` to change both the container port and Spring's `SERVER_PORT`.

## Tests

Run the Watcher tests from the repository root:

```bash
./mvnw -pl watcher -am test
```

Unit tests use an in-process HTTP mock for the ML client and do not require the Python service. The Docker Compose setup is for end-to-end smoke testing against the real model artifacts.

## Future Telemetry Sources

The current input is the manual REST endpoint. A future telemetry provider could obtain samples from Prometheus and submit them through the same orchestration/client boundary. Prometheus scraping, metrics, and Grafana dashboards are not implemented here.