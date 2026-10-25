"""Synthetic telemetry data generation utilities."""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import Any, Iterable

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from src.config import settings

ANOMALY_TYPES = (
    "NORMAL",
    "CPU_SPIKE",
    "MEMORY_PRESSURE",
    "LATENCY_DEGRADATION",
    "ERROR_BURST",
    "REQUEST_RATE_ANOMALY",
    "KAFKA_LAG",
    "COMBINED_FAILURE",
    "GRADUAL_DEGRADATION",
    "TRANSIENT_SPIKE",
    "RECOVERY",
)

SERVICE_PROFILES: dict[str, dict[str, float]] = {
    "patient-service": {
        "cpu_base": 52.0,
        "memory_base": 60.0,
        "request_rate_base": 80.0,
        "latency_base": 170.0,
        "error_base": 0.8,
        "kafka_lag_base": 35.0,
    },
    "appointment-service": {
        "cpu_base": 58.0,
        "memory_base": 62.0,
        "request_rate_base": 110.0,
        "latency_base": 220.0,
        "error_base": 1.1,
        "kafka_lag_base": 60.0,
    },
    "doctor-service": {
        "cpu_base": 46.0,
        "memory_base": 56.0,
        "request_rate_base": 95.0,
        "latency_base": 180.0,
        "error_base": 0.9,
        "kafka_lag_base": 44.0,
    },
    "insurance-service": {
        "cpu_base": 50.0,
        "memory_base": 68.0,
        "request_rate_base": 42.0,
        "latency_base": 260.0,
        "error_base": 1.4,
        "kafka_lag_base": 80.0,
    },
    "identity-service": {
        "cpu_base": 44.0,
        "memory_base": 58.0,
        "request_rate_base": 140.0,
        "latency_base": 150.0,
        "error_base": 0.7,
        "kafka_lag_base": 30.0,
    },
}


def _parse_duration_to_seconds(duration: int | str) -> int:
    if isinstance(duration, int):
        return duration
    if isinstance(duration, float):
        return int(duration)

    duration_text = str(duration).strip().lower()
    if duration_text.endswith("h"):
        return int(float(duration_text[:-1]) * 3600)
    if duration_text.endswith("m"):
        return int(float(duration_text[:-1]) * 60)
    if duration_text.endswith("s"):
        return int(float(duration_text[:-1]))
    raise ValueError(f"Unsupported duration format: {duration!r}. Use e.g. 24h, 30m, or 3600s.")


def _service_profile(service_name: str) -> dict[str, float]:
    if service_name not in SERVICE_PROFILES:
        raise ValueError(f"Unsupported service {service_name!r}. Valid services: {list(SERVICE_PROFILES)}")
    return SERVICE_PROFILES[service_name]


def _generate_normal_series(service_name: str, total_steps: int, rng: np.random.Generator) -> pd.DataFrame:
    profile = _service_profile(service_name)
    t = np.arange(total_steps)
    daily_cycle = np.sin(2 * np.pi * t / max(180, total_steps / 3))
    workload_cycle = np.sin(2 * np.pi * t / max(75, total_steps / 8))

    cpu = (
        profile["cpu_base"]
        + 7.0 * daily_cycle
        + 4.0 * workload_cycle
        + rng.normal(0.0, 2.8, total_steps)
    )
    memory = (
        profile["memory_base"]
        + 6.0 * np.sin(2 * np.pi * t / max(220, total_steps / 2))
        + rng.normal(0.0, 2.1, total_steps)
    )
    request_rate = (
        profile["request_rate_base"]
        + 18.0 * daily_cycle
        + 12.0 * workload_cycle
        + rng.normal(0.0, 8.0, total_steps)
    )
    latency = (
        profile["latency_base"]
        + 0.42 * request_rate
        + 20.0 * workload_cycle
        + rng.normal(0.0, 16.0, total_steps)
    )
    error_rate = (
        profile["error_base"]
        + 0.018 * request_rate
        + 0.25 * np.maximum(0.0, cpu - 65.0) / 10.0
        + rng.normal(0.0, 0.4, total_steps)
    )
    kafka_lag = (
        profile["kafka_lag_base"]
        + 0.18 * request_rate
        + 8.0 * np.sin(2 * np.pi * t / max(90, total_steps / 5))
        + rng.normal(0.0, 12.0, total_steps)
    )

    dataframe = pd.DataFrame(
        {
            "timestamp": pd.date_range("2024-01-01", periods=total_steps, freq="10s"),
            "service_name": service_name,
            "cpu_usage": np.clip(cpu, 0.0, 100.0),
            "memory_usage": np.clip(memory, 0.0, 100.0),
            "request_rate": np.clip(request_rate, 0.0, None),
            "latency_ms": np.clip(latency, 0.0, None),
            "error_rate": np.clip(error_rate, 0.0, 100.0),
            "kafka_lag": np.clip(kafka_lag, 0.0, None),
        }
    )
    dataframe["is_anomaly"] = 0
    dataframe["anomaly_type"] = "NORMAL"
    return dataframe


def _apply_anomaly_block(
    frame: pd.DataFrame,
    start_index: int,
    end_index: int,
    anomaly_type: str,
    profile: dict[str, float],
    rng: np.random.Generator,
) -> None:
    if start_index >= end_index:
        return
    mask = frame.index[start_index:end_index]
    if len(mask) == 0:
        return

    progress = np.linspace(0.0, 1.0, len(mask))
    baseline_cpu = profile["cpu_base"]
    baseline_memory = profile["memory_base"]
    baseline_request = profile["request_rate_base"]
    baseline_latency = profile["latency_base"]
    baseline_error = profile["error_base"]
    baseline_lag = profile["kafka_lag_base"]

    if anomaly_type == "CPU_SPIKE":
        frame.loc[mask, "cpu_usage"] = np.clip(
            baseline_cpu + 18.0 * progress + 25.0 * (1.0 - progress) + rng.normal(0.0, 2.0, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "memory_usage"] = np.clip(
            baseline_memory + 12.0 * progress + rng.normal(0.0, 2.0, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 100.0 * progress + 220.0 * (1.0 - progress) + rng.normal(0.0, 25.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "error_rate"] = np.clip(
            baseline_error + 5.0 * progress + rng.normal(0.0, 1.5, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "kafka_lag"] = np.clip(
            baseline_lag + 120.0 * progress + rng.normal(0.0, 15.0, len(mask)),
            0.0,
            None,
        )

    elif anomaly_type == "MEMORY_PRESSURE":
        frame.loc[mask, "memory_usage"] = np.clip(
            baseline_memory + 18.0 * progress + 22.0 * progress**2 + rng.normal(0.0, 2.0, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "cpu_usage"] = np.clip(
            baseline_cpu + 10.0 * progress + rng.normal(0.0, 1.8, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 40.0 * progress + rng.normal(0.0, 20.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "error_rate"] = np.clip(
            baseline_error + 2.0 * progress + rng.normal(0.0, 0.8, len(mask)),
            0.0,
            100.0,
        )

    elif anomaly_type == "LATENCY_DEGRADATION":
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 80.0 * progress + 260.0 * progress**2 + rng.normal(0.0, 25.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "cpu_usage"] = np.clip(
            baseline_cpu + 12.0 * progress + rng.normal(0.0, 2.0, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "request_rate"] = np.clip(
            baseline_request + 36.0 * progress + rng.normal(0.0, 10.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "error_rate"] = np.clip(
            baseline_error + 2.0 * progress + rng.normal(0.0, 1.0, len(mask)),
            0.0,
            100.0,
        )

    elif anomaly_type == "ERROR_BURST":
        frame.loc[mask, "error_rate"] = np.clip(
            baseline_error + 12.0 * progress + 18.0 * progress**2 + rng.normal(0.0, 1.2, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 70.0 * progress + rng.normal(0.0, 20.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "cpu_usage"] = np.clip(
            baseline_cpu + 10.0 * progress + rng.normal(0.0, 2.0, len(mask)),
            0.0,
            100.0,
        )

    elif anomaly_type == "REQUEST_RATE_ANOMALY":
        frame.loc[mask, "request_rate"] = np.clip(
            baseline_request + 90.0 * progress + 150.0 * progress**2 + rng.normal(0.0, 22.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 45.0 * progress + rng.normal(0.0, 18.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "cpu_usage"] = np.clip(
            baseline_cpu + 7.0 * progress + rng.normal(0.0, 2.0, len(mask)),
            0.0,
            100.0,
        )

    elif anomaly_type == "KAFKA_LAG":
        frame.loc[mask, "kafka_lag"] = np.clip(
            baseline_lag + 240.0 * progress + 700.0 * progress**2 + rng.normal(0.0, 40.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 60.0 * progress + rng.normal(0.0, 18.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "error_rate"] = np.clip(
            baseline_error + 2.0 * progress + rng.normal(0.0, 1.2, len(mask)),
            0.0,
            100.0,
        )

    elif anomaly_type == "COMBINED_FAILURE":
        frame.loc[mask, "cpu_usage"] = np.clip(
            baseline_cpu + 18.0 * progress + 18.0 * progress**2 + rng.normal(0.0, 2.5, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "memory_usage"] = np.clip(
            baseline_memory + 16.0 * progress + 15.0 * progress**2 + rng.normal(0.0, 2.4, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 95.0 * progress + 260.0 * progress**2 + rng.normal(0.0, 30.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "error_rate"] = np.clip(
            baseline_error + 10.0 * progress + 16.0 * progress**2 + rng.normal(0.0, 1.7, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "kafka_lag"] = np.clip(
            baseline_lag + 180.0 * progress + 650.0 * progress**2 + rng.normal(0.0, 30.0, len(mask)),
            0.0,
            None,
        )

    elif anomaly_type == "GRADUAL_DEGRADATION":
        frame.loc[mask, "cpu_usage"] = np.clip(
            baseline_cpu + 12.0 * np.sqrt(progress) + rng.normal(0.0, 2.2, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "memory_usage"] = np.clip(
            baseline_memory + 10.0 * np.sqrt(progress) + rng.normal(0.0, 2.2, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 70.0 * np.sqrt(progress) + rng.normal(0.0, 18.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "error_rate"] = np.clip(
            baseline_error + 4.0 * np.sqrt(progress) + rng.normal(0.0, 0.8, len(mask)),
            0.0,
            100.0,
        )

    elif anomaly_type == "TRANSIENT_SPIKE":
        frame.loc[mask, "cpu_usage"] = np.clip(
            baseline_cpu + 25.0 * (1.0 - np.abs(progress - 0.5) * 2.0) + rng.normal(0.0, 2.2, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 150.0 * (1.0 - np.abs(progress - 0.5) * 2.0) + rng.normal(0.0, 18.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "error_rate"] = np.clip(
            baseline_error + 8.0 * (1.0 - np.abs(progress - 0.5) * 2.0) + rng.normal(0.0, 1.0, len(mask)),
            0.0,
            100.0,
        )

    elif anomaly_type == "RECOVERY":
        recovery_scale = np.linspace(1.0, 0.0, len(mask))
        frame.loc[mask, "cpu_usage"] = np.clip(
            baseline_cpu + 10.0 * recovery_scale + rng.normal(0.0, 2.0, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "memory_usage"] = np.clip(
            baseline_memory + 8.0 * recovery_scale + rng.normal(0.0, 1.8, len(mask)),
            0.0,
            100.0,
        )
        frame.loc[mask, "latency_ms"] = np.clip(
            baseline_latency + 40.0 * recovery_scale + rng.normal(0.0, 12.0, len(mask)),
            0.0,
            None,
        )
        frame.loc[mask, "error_rate"] = np.clip(
            baseline_error + 2.5 * recovery_scale + rng.normal(0.0, 0.7, len(mask)),
            0.0,
            100.0,
        )

    else:
        raise ValueError(f"Unsupported anomaly type: {anomaly_type}")

    frame.loc[mask, "is_anomaly"] = 1
    frame.loc[mask, "anomaly_type"] = anomaly_type


def _generate_anomaly_schedule(
    services: list[str],
    total_steps: int,
    anomaly_rate: float,
    rng: np.random.Generator,
) -> list[tuple[str, int, int, str]]:
    target_anomaly_rows = max(1, int(total_steps * anomaly_rate))
    event_count = max(1, int(target_anomaly_rows / 20))
    schedule: list[tuple[str, int, int, str]] = []
    anomaly_pool = [
        "CPU_SPIKE",
        "MEMORY_PRESSURE",
        "LATENCY_DEGRADATION",
        "ERROR_BURST",
        "REQUEST_RATE_ANOMALY",
        "KAFKA_LAG",
        "COMBINED_FAILURE",
        "GRADUAL_DEGRADATION",
        "TRANSIENT_SPIKE",
    ]

    for _ in range(event_count):
        service_name = rng.choice(services)
        anomaly_type = rng.choice(anomaly_pool)
        duration = int(rng.integers(8, min(80, max(12, total_steps // 10))))
        start = int(rng.integers(0, max(1, total_steps - duration)))
        schedule.append((service_name, start, start + duration, anomaly_type))

        recovery_duration = max(4, duration // 2)
        recovery_start = min(total_steps - recovery_duration, start + duration)
        schedule.append((service_name, recovery_start, recovery_start + recovery_duration, "RECOVERY"))
    return schedule


def generate_telemetry_dataset(
    services: Iterable[str] | None = None,
    duration_seconds: int | str = settings.default_duration_seconds,
    interval_seconds: int = settings.sampling_interval_seconds,
    seed: int = settings.generation_seed_default,
    anomaly_rate: float = settings.anomaly_rate_default,
    output_path: str | Path | None = None,
    plot_summary: bool = False,
) -> pd.DataFrame:
    """Generate realistic synthetic telemetry data for microservices.

    Parameters
    ----------
    services:
        The service identities to simulate.
    duration_seconds:
        Overall simulation duration, expressed as seconds or a duration string such
        as 24h or 30m.
    interval_seconds:
        Sampling interval in seconds.
    seed:
        Deterministic random seed used for reproducibility.
    anomaly_rate:
        Fraction of rows to make anomalous. Keep this around 0.05 to 0.15 in normal use.
    output_path:
        Optional CSV destination. When provided, the dataset is saved after generation.
    plot_summary:
        When true, create a lightweight validation plot under the generated data folder.
    """
    resolved_duration = _parse_duration_to_seconds(duration_seconds)
    resolved_services = list(dict.fromkeys(services or settings.service_names))
    rng = np.random.default_rng(seed)
    total_steps = max(1, int(resolved_duration / interval_seconds))

    frames: list[pd.DataFrame] = []
    for service_name in resolved_services:
        frame = _generate_normal_series(service_name, total_steps, rng)
        frames.append(frame)

    combined = pd.concat(frames, ignore_index=True)
    combined["timestamp"] = pd.to_datetime(combined["timestamp"], utc=False)
    combined = combined.sort_values(["service_name", "timestamp"]).reset_index(drop=True)

    schedule = _generate_anomaly_schedule(resolved_services, total_steps, anomaly_rate, rng)
    for service_name, start_idx, end_idx, anomaly_type in schedule:
        service_frame = combined[combined["service_name"] == service_name].copy()
        if service_frame.empty:
            continue
        if anomaly_type == "RECOVERY":
            service_frame.index = range(len(service_frame))
        _apply_anomaly_block(service_frame, start_idx, end_idx, anomaly_type, _service_profile(service_name), rng)
        combined.loc[combined["service_name"] == service_name, [
            "cpu_usage",
            "memory_usage",
            "request_rate",
            "latency_ms",
            "error_rate",
            "kafka_lag",
            "is_anomaly",
            "anomaly_type",
        ]] = service_frame[[
            "cpu_usage",
            "memory_usage",
            "request_rate",
            "latency_ms",
            "error_rate",
            "kafka_lag",
            "is_anomaly",
            "anomaly_type",
        ]].values

    combined["latency"] = combined["latency_ms"].copy()
    combined["timestamp"] = pd.to_datetime(combined["timestamp"])
    combined = combined.sort_values(["service_name", "timestamp"]).reset_index(drop=True)

    if output_path is not None:
        output_file = Path(output_path)
        output_file.parent.mkdir(parents=True, exist_ok=True)
        combined.to_csv(output_file, index=False)

    if plot_summary:
        plot_path = Path(output_path).parent / "telemetry_validation.png" if output_path is not None else settings.generated_data_dir / "telemetry_validation.png"
        plot_path.parent.mkdir(parents=True, exist_ok=True)
        _plot_telemetry_summary(combined, plot_path)

    return combined


def validate_telemetry_dataset(data: pd.DataFrame) -> dict[str, Any]:
    """Validate generated telemetry quality and return a summary dictionary."""
    required_columns = [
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
    ]

    errors: list[str] = []
    if data.empty:
        errors.append("Dataset is empty.")
    missing = [column for column in required_columns if column not in data.columns]
    if missing:
        errors.extend([f"Missing column: {column}" for column in missing])

    if not errors:
        if data["cpu_usage"].isna().any():
            errors.append("cpu_usage contains missing values")
        if data["memory_usage"].isna().any():
            errors.append("memory_usage contains missing values")
        if data["request_rate"].isna().any():
            errors.append("request_rate contains missing values")
        if data["latency_ms"].isna().any():
            errors.append("latency_ms contains missing values")
        if data["error_rate"].isna().any():
            errors.append("error_rate contains missing values")
        if data["kafka_lag"].isna().any():
            errors.append("kafka_lag contains missing values")

        invalid_ranges = {
            "cpu_usage": (~data["cpu_usage"].between(0, 100)).sum(),
            "memory_usage": (~data["memory_usage"].between(0, 100)).sum(),
            "request_rate": (data["request_rate"] < 0).sum(),
            "latency_ms": (data["latency_ms"] < 0).sum(),
            "error_rate": (~data["error_rate"].between(0, 100)).sum(),
            "kafka_lag": (data["kafka_lag"] < 0).sum(),
        }
        for field, count in invalid_ranges.items():
            if count > 0:
                errors.append(f"{field} has {count} invalid values outside valid range")

        if not set(data["is_anomaly"].unique()).issubset({0, 1}):
            errors.append("is_anomaly contains values outside {0, 1}")

        service_duplicates = data.groupby(["service_name", "timestamp"]).size()
        if (service_duplicates > 1).any():
            errors.append("Duplicate timestamps exist within a service.")

        allowed_anomaly_types = set(ANOMALY_TYPES)
        if not set(data["anomaly_type"].dropna().unique()).issubset(allowed_anomaly_types):
            errors.append("anomaly_type contains unsupported labels")

        for service_name, service_rows in data.groupby("service_name"):
            if service_rows.empty:
                errors.append(f"Service {service_name} has no rows.")
            elif not service_rows["timestamp"].is_monotonic_increasing:
                errors.append(f"Timestamp ordering is invalid for service {service_name}.")

    normal_rows = int((data["is_anomaly"] == 0).sum())
    anomaly_rows = int((data["is_anomaly"] == 1).sum())
    anomaly_breakdown = data[data["is_anomaly"] == 1]["anomaly_type"].value_counts().to_dict()

    summary = {
        "valid": len(errors) == 0,
        "row_count": int(len(data)),
        "service_count": int(data["service_name"].nunique()),
        "normal_rows": normal_rows,
        "anomaly_rows": anomaly_rows,
        "normal_percentage": round((normal_rows / len(data)) * 100, 2) if len(data) else 0.0,
        "anomaly_percentage": round((anomaly_rows / len(data)) * 100, 2) if len(data) else 0.0,
        "anomaly_breakdown": anomaly_breakdown,
        "errors": errors,
    }
    return summary


def _plot_telemetry_summary(data: pd.DataFrame, output_path: Path) -> None:
    """Create a lightweight plot for visual validation of synthetic telemetry."""
    fig, axes = plt.subplots(2, 2, figsize=(12, 8))
    axes = axes.ravel()
    plot_columns = [
        ("cpu_usage", "CPU usage (%)", axes[0]),
        ("memory_usage", "Memory usage (%)", axes[1]),
        ("latency_ms", "Latency (ms)", axes[2]),
        ("error_rate", "Error rate (%)", axes[3]),
    ]

    for column, title, axis in plot_columns:
        for service_name, service_rows in data.groupby("service_name"):
            axis.plot(service_rows["timestamp"], service_rows[column], label=service_name, alpha=0.7)
        axis.set_title(title)
        axis.set_xlabel("Time")
        axis.grid(alpha=0.2)

    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="upper right")
    fig.tight_layout()
    fig.savefig(output_path, dpi=150)
    plt.close(fig)


class SyntheticTelemetrySource:
    """Facade for synthetic telemetry generation compatible with later Prometheus integration."""

    def __init__(
        self,
        services: Iterable[str] | None = None,
        duration_seconds: int | str = settings.default_duration_seconds,
        interval_seconds: int = settings.sampling_interval_seconds,
        seed: int = settings.generation_seed_default,
        anomaly_rate: float = settings.anomaly_rate_default,
    ) -> None:
        self.services = list(dict.fromkeys(services or settings.service_names))
        self.duration_seconds = duration_seconds
        self.interval_seconds = interval_seconds
        self.seed = seed
        self.anomaly_rate = anomaly_rate

    def generate(self, output_path: str | Path | None = None, plot_summary: bool = False) -> pd.DataFrame:
        return generate_telemetry_dataset(
            services=self.services,
            duration_seconds=self.duration_seconds,
            interval_seconds=self.interval_seconds,
            seed=self.seed,
            anomaly_rate=self.anomaly_rate,
            output_path=output_path,
            plot_summary=plot_summary,
        )

    def validate(self, dataframe: pd.DataFrame) -> dict[str, Any]:
        return validate_telemetry_dataset(dataframe)


def _cli() -> None:
    parser = argparse.ArgumentParser(description="Generate realistic synthetic telemetry for the ML detector.")
    parser.add_argument("--services", nargs="*", default=list(settings.service_names), help="Services to simulate")
    parser.add_argument("--duration", default="24h", help="Duration string, e.g. 24h, 6h, 1800s")
    parser.add_argument("--interval", type=int, default=settings.sampling_interval_seconds, help="Sampling interval in seconds")
    parser.add_argument("--seed", type=int, default=settings.generation_seed_default, help="Deterministic random seed")
    parser.add_argument("--anomaly-rate", type=float, default=settings.anomaly_rate_default, help="Target fraction of anomalous rows")
    parser.add_argument("--output", default=str(settings.dataset_output_path), help="CSV output path")
    parser.add_argument("--plot", action="store_true", help="Create a validation plot")
    args = parser.parse_args()

    dataset = generate_telemetry_dataset(
        services=args.services,
        duration_seconds=args.duration,
        interval_seconds=args.interval,
        seed=args.seed,
        anomaly_rate=args.anomaly_rate,
        output_path=args.output,
        plot_summary=args.plot,
    )
    validation = validate_telemetry_dataset(dataset)
    print(validation)


if __name__ == "__main__":
    _cli()
