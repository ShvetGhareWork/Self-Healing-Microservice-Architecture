# ML Anomaly Detector

This module is a standalone Python service for anomaly detection in the Self-Healing Microservices Architecture. It is intentionally kept independent from the Java backend so the Watcher / Decision Engine can call it without being coupled to Kubernetes or business logic.

## Purpose

The current stage builds a realistic synthetic telemetry generator for microservice monitoring. The data is not meant to train a production anomaly model yet; it is meant to provide a realistic benchmark dataset for later rolling z-score and Isolation Forest experiments.

## Architecture responsibility

This component is strictly limited to detection. It does not:

- restart pods
- scale Kubernetes deployments
- make safe-recovery decisions
- determine transaction safety
- call the Kubernetes API directly

Those responsibilities belong to the Watcher / Decision Engine and Recovery Executor.

## Telemetry schema

Each row in the generated dataset includes:

- timestamp
- service_name
- cpu_usage
- memory_usage
- request_rate
- latency_ms
- error_rate
- kafka_lag
- is_anomaly
- anomaly_type

The dataset also includes a duplicated `latency` alias for compatibility with earlier design notes and for later API readability.

## Simulated services

The generator uses a small set of realistic service identities:

- patient-service
- appointment-service
- doctor-service
- insurance-service
- identity-service

Each service has slightly different healthy operating ranges so the telemetry is more realistic than a single uniform service profile.

## Normal behavior

Normal telemetry is generated with temporal continuity rather than completely independent random samples. CPU, memory, latency, request rate, and Kafka lag follow mild cycles and correlated, time-based fluctuations to mimic real service telemetry.

## Anomaly scenarios

The generator supports the following anomaly categories:

- CPU_SPIKE
- MEMORY_PRESSURE
- LATENCY_DEGRADATION
- ERROR_BURST
- REQUEST_RATE_ANOMALY
- KAFKA_LAG
- COMBINED_FAILURE
- GRADUAL_DEGRADATION
- TRANSIENT_SPIKE
- RECOVERY

The `RECOVERY` label is used to represent the return-to-normal period after an active anomaly. The label is still included in the evaluation schema for later behavior analysis.

## Labeling and evaluation

The dataset uses the evaluation columns:

- `is_anomaly`: 0 for normal rows, 1 for anomalous rows
- `anomaly_type`: `NORMAL` or one of the anomaly categories above

The label is for evaluation only and is intentionally not used as a supervised training target in later model stages.

## Generation command

Use the CLI script:

```bash
cd ml-anomaly-detector
python scripts/generate_data.py --duration 24h --interval 10 --seed 42 --anomaly-rate 0.10 --output data/generated/microservice_telemetry.csv --plot
```

You can also call the module directly:

```bash
python -m src.data.generator --duration 24h --interval 10 --seed 42 --anomaly-rate 0.10 --output data/generated/microservice_telemetry.csv --plot
```

## Configuration

Configuration is centralized in [src/config.py](src/config.py). It includes defaults for:

- service list
- sampling interval
- anomaly rate
- random seed
- default duration
- output path

This keeps the dataset generation reproducible while still allowing environment overrides.

## Output location

Generated CSV files are stored under:

- `ml-anomaly-detector/data/generated/`

Large generated datasets should not be committed. The project uses a `.gitignore` rule to keep generated outputs out of version control.

## Validation

The generator validates the dataset after creation, checking:

- missing values
- invalid ranges
- invalid labels
- duplicate timestamps
- service ordering
- anomaly label coverage

A lightweight visualization is generated when `--plot` is enabled.

## Example dataset rows

```csv
timestamp,service_name,cpu_usage,memory_usage,request_rate,latency_ms,error_rate,kafka_lag,is_anomaly,anomaly_type
2024-01-01 00:00:00,appointment-service,58.2,63.4,110.5,221.5,1.1,62.3,0,NORMAL
2024-01-01 00:00:10,appointment-service,61.4,67.8,125.1,287.2,3.2,84.8,1,LATENCY_DEGRADATION
```

## Limitations

- The data is synthetic and intentionally designed to be realistic but not exactly equal to production Prometheus telemetry.
- It is used for benchmarking and development of the detector, not for final production readout.
- Recovery labels are simulated and should later be mapped to real fault-injection experiments.

## Stage 5 — Production-style inference service

This stage implements the detector-only FastAPI service that loads the already-trained Isolation Forest model and serves predictions without retraining, Kubernetes logic, or recovery actions.

### Architecture boundary

The ML component remains limited to:

- ingesting telemetry
- validating telemetry
- constructing the exact trained feature vector
- loading the trained model artifact
- producing an anomaly score and boolean prediction
- returning model metadata

It does not:

- restart pods
- scale deployments
- inspect transaction state
- decide recovery actions
- call Kubernetes

### Production model selection

Isolation Forest is the primary production detector. The service loads the Stage 4 model artifacts generated in `models/` and uses the calibrated threshold from `model_metadata.json`.

### Inference contract

Request body:

```json
{
  "service_name": "patient-service",
  "cpu_usage": 92.4,
  "memory_usage": 84.1,
  "request_rate": 215.3,
  "latency_ms": 780.2,
  "error_rate": 8.7,
  "kafka_lag": 1250
}
```

Example response:

```json
{
  "service_name": "patient-service",
  "anomaly": true,
  "anomaly_score": 0.91,
  "detector": "isolation_forest",
  "model_version": "isolation-forest-v1",
  "timestamp": "2026-10-09T12:00:00Z"
}
```

The anomaly score reflects the model's raw anomaly magnitude and is intentionally not described as a probability. Higher values correspond to greater anomaly severity. The actual decision uses the Stage 4 calibrated threshold.

### API endpoints

- `GET /health` — verifies the service and model state
- `GET /metadata` — exposes the loaded model metadata
- `POST /predict` — accepts one telemetry record and returns an anomaly decision and score

### Validation rules

The API validates:

- `cpu_usage`: 0 to 100
- `memory_usage`: 0 to 100
- `request_rate`: >= 0
- `latency_ms`: >= 0
- `error_rate`: 0 to 100
- `kafka_lag`: >= 0
- `service_name`: non-empty string

### Local execution

```bash
cd ml-anomaly-detector
python -m uvicorn src.api.main:app --reload --host 0.0.0.0 --port 8000
```

### Docker execution

```bash
cd ml-anomaly-detector
docker build -t ml-anomaly-detector .
docker run --rm -p 8000:8000 ml-anomaly-detector
```

Or use Docker Compose:

```bash
docker compose up --build
```

### Model artifacts used at runtime

- `models/isolation_forest.joblib`
- `models/preprocessing.joblib`
- `models/model_metadata.json`

The service loads these objects during startup and does not retrain them at runtime.

## Stage 4 outcome

This stage establishes the dataset pipeline and offline detector evaluation for the next stages:

- Stage 4: preprocessing, feature engineering, and evaluation
- Stage 5: production-style inference service and model loading

The generator remains compatible with the later preprocessing pipeline without introducing any business logic or Kubernetes integration.
