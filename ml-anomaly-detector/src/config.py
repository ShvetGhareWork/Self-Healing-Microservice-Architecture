"""Configuration for the anomaly detection service."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    root_dir: Path = Path(__file__).resolve().parent.parent
    data_dir: Path = root_dir / "data"
    raw_data_dir: Path = data_dir / "raw"
    processed_data_dir: Path = data_dir / "processed"
    generated_data_dir: Path = data_dir / "generated"
    models_dir: Path = root_dir / "models"
    service_names: tuple[str, ...] = (
        "patient-service",
        "appointment-service",
        "doctor-service",
        "insurance-service",
        "identity-service",
    )
    feature_columns: tuple[str, ...] = (
        "cpu_usage",
        "memory_usage",
        "request_rate",
        "latency_ms",
        "error_rate",
        "kafka_lag",
    )
    timestamp_column: str = "timestamp"
    service_column: str = "service_name"
    label_column: str = "is_anomaly"
    anomaly_type_column: str = "anomaly_type"
    model_version: str = "isolation-forest-v1"
    api_host: str = os.getenv("API_HOST", "0.0.0.0")
    api_port: int = int(os.getenv("API_PORT", "8000"))
    model_path: str = os.getenv("MODEL_PATH", str(models_dir / "isolation_forest.joblib"))
    preprocessing_path: str = os.getenv(
        "PREPROCESSING_PATH",
        str(models_dir / "preprocessing.joblib"),
    )
    metadata_path: str = os.getenv(
        "METADATA_PATH",
        str(models_dir / "model_metadata.json"),
    )
    window_size: int = int(os.getenv("WINDOW_SIZE", "20"))
    sampling_interval_seconds: int = int(os.getenv("SAMPLING_INTERVAL_SECONDS", "10"))
    anomaly_rate_default: float = float(os.getenv("ANOMALY_RATE", "0.10"))
    generation_seed_default: int = int(os.getenv("GENERATION_SEED", "42"))
    default_duration_seconds: int = int(os.getenv("DEFAULT_DURATION_SECONDS", str(24 * 60 * 60)))
    dataset_output_path: str = os.getenv(
        "DATASET_OUTPUT_PATH",
        str(generated_data_dir / "microservice_telemetry.csv"),
    )
    anomaly_threshold: float | None = (
        float(os.getenv("ANOMALY_THRESHOLD")) if os.getenv("ANOMALY_THRESHOLD") else None
    )


settings = Settings()
