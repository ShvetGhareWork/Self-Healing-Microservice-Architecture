from __future__ import annotations

import pandas as pd

from src.config import settings
from src.data.generator import (
    SyntheticTelemetrySource,
    generate_telemetry_dataset,
    validate_telemetry_dataset,
)


def test_generator_produces_rows() -> None:
    dataset = generate_telemetry_dataset(
        services=["appointment-service"],
        duration_seconds=180,
        interval_seconds=10,
        seed=42,
        anomaly_rate=0.10,
    )

    assert isinstance(dataset, pd.DataFrame)
    assert not dataset.empty
    assert len(dataset) > 0


def test_expected_columns_exist() -> None:
    dataset = generate_telemetry_dataset(
        services=["appointment-service"],
        duration_seconds=200,
        interval_seconds=10,
        seed=42,
        anomaly_rate=0.10,
    )

    required = {
        "timestamp",
        "service_name",
        "cpu_usage",
        "memory_usage",
        "request_rate",
        "latency_ms",
        "error_rate",
        "kafka_lag",
        "is_anomaly",
        "anomaly_type",
    }

    assert required.issubset(set(dataset.columns))


def test_timestamps_are_chronological() -> None:
    dataset = generate_telemetry_dataset(
        services=["appointment-service", "identity-service"],
        duration_seconds=300,
        interval_seconds=10,
        seed=42,
        anomaly_rate=0.10,
    )

    for service in ["appointment-service", "identity-service"]:
        service_rows = dataset[dataset["service_name"] == service].copy()
        service_rows = service_rows.sort_values("timestamp").reset_index(drop=True)
        assert service_rows["timestamp"].is_monotonic_increasing


def test_values_stay_within_valid_ranges() -> None:
    dataset = generate_telemetry_dataset(
        services=["appointment-service"],
        duration_seconds=180,
        interval_seconds=10,
        seed=42,
        anomaly_rate=0.10,
    )

    assert (dataset["cpu_usage"].between(0, 100)).all()
    assert (dataset["memory_usage"].between(0, 100)).all()
    assert (dataset["request_rate"] >= 0).all()
    assert (dataset["latency_ms"] >= 0).all()
    assert (dataset["error_rate"].between(0, 100)).all()
    assert (dataset["kafka_lag"] >= 0).all()


def test_labels_valid() -> None:
    dataset = generate_telemetry_dataset(
        services=["appointment-service"],
        duration_seconds=180,
        interval_seconds=10,
        seed=42,
        anomaly_rate=0.10,
    )

    assert set(dataset["is_anomaly"].unique()).issubset({0, 1})
    assert "NORMAL" in set(dataset["anomaly_type"].unique())


def test_seed_is_reproducible() -> None:
    dataset_a = generate_telemetry_dataset(
        services=["appointment-service"],
        duration_seconds=180,
        interval_seconds=10,
        seed=123,
        anomaly_rate=0.10,
    )
    dataset_b = generate_telemetry_dataset(
        services=["appointment-service"],
        duration_seconds=180,
        interval_seconds=10,
        seed=123,
        anomaly_rate=0.10,
    )

    assert dataset_a.equals(dataset_b)


def test_anomaly_distribution_is_reasonable() -> None:
    dataset = generate_telemetry_dataset(
        services=["appointment-service", "insurance-service"],
        duration_seconds=240,
        interval_seconds=10,
        seed=42,
        anomaly_rate=0.12,
    )

    anomaly_ratio = dataset["is_anomaly"].mean()
    assert anomaly_ratio > 0.02
    assert anomaly_ratio < 0.50


def test_recovery_periods_exist() -> None:
    dataset = generate_telemetry_dataset(
        services=["appointment-service"],
        duration_seconds=300,
        interval_seconds=10,
        seed=42,
        anomaly_rate=0.10,
    )

    assert "RECOVERY" in set(dataset["anomaly_type"].unique())


def test_validation_accepts_generated_dataset() -> None:
    dataset = generate_telemetry_dataset(
        services=settings.service_names[:2],
        duration_seconds=180,
        interval_seconds=10,
        seed=42,
        anomaly_rate=0.10,
    )

    validation_result = validate_telemetry_dataset(dataset)
    assert validation_result["valid"] is True
    assert validation_result["row_count"] == len(dataset)
