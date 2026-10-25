"""Preprocessing pipeline for telemetry features."""

from __future__ import annotations

from typing import Any

import pandas as pd


class TelemetryPreprocessor:
    """Minimal preprocessing interface for the staged telemetry pipeline."""

    def __init__(self, feature_columns: list[str] | tuple[str, ...] | None = None) -> None:
        self.feature_columns = list(feature_columns) if feature_columns else []
        self.feature_names: list[str] = []
        self.fills_: dict[str, float] = {}

    def fit(self, data: Any) -> "TelemetryPreprocessor":
        frame = data.copy() if isinstance(data, pd.DataFrame) else pd.DataFrame(data)
        self.feature_names = list(self.feature_columns or frame.columns.tolist())
        for column in self.feature_names:
            if column not in frame.columns:
                continue
            series = pd.to_numeric(frame[column], errors="coerce")
            self.fills_[column] = float(series.median()) if not series.empty else 0.0
        return self

    def transform(self, data: Any) -> Any:
        frame = data.copy() if isinstance(data, pd.DataFrame) else pd.DataFrame(data)
        if self.feature_names:
            missing = [column for column in self.feature_names if column not in frame.columns]
            if missing:
                raise ValueError(f"Missing required columns for preprocessing: {missing}")
            transformed = frame.copy()
            for column in self.feature_names:
                transformed[column] = pd.to_numeric(transformed[column], errors="coerce")
                if column in self.fills_:
                    transformed[column] = transformed[column].fillna(self.fills_[column])
                if column in {"cpu_usage", "memory_usage", "request_rate", "latency_ms", "error_rate", "kafka_lag"}:
                    transformed[column] = transformed[column].clip(lower=0.0)
            return transformed
        return frame.copy()

    def fit_transform(self, data: Any) -> Any:
        return self.fit(data).transform(data)


def validate_telemetry_columns(data: pd.DataFrame, required_columns: list[str]) -> None:
    """Raise a clear error when required telemetry fields are absent."""
    missing = [column for column in required_columns if column not in data.columns]
    if missing:
        raise ValueError(f"Required telemetry columns missing: {missing}")


def select_numeric_features(data: pd.DataFrame, numeric_columns: list[str]) -> pd.DataFrame:
    """Return a consistent numeric feature view without changing the original data."""
    missing = [column for column in numeric_columns if column not in data.columns]
    if missing:
        raise ValueError(f"Numeric feature columns missing: {missing}")
    return data[numeric_columns].copy()


def clean_telemetry_data(data: pd.DataFrame, required_columns: list[str] | None = None) -> pd.DataFrame:
    """Clean invalid values for the telemetry pipeline in a leakage-safe manner."""
    frame = data.copy()
    columns = required_columns or [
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
    validate_telemetry_columns(frame, columns)
    for column in ["cpu_usage", "memory_usage", "request_rate", "latency_ms", "error_rate", "kafka_lag"]:
        frame[column] = pd.to_numeric(frame[column], errors="coerce")
        frame[column] = frame[column].fillna(frame[column].median())
        frame[column] = frame[column].clip(lower=0.0)
    frame["error_rate"] = frame["error_rate"].clip(lower=0.0, upper=100.0)
    frame["is_anomaly"] = frame["is_anomaly"].fillna(0).astype(int)
    frame["anomaly_type"] = frame["anomaly_type"].fillna("NORMAL").astype(str)
    return frame


def chronological_split(
    data: pd.DataFrame,
    train_ratio: float = 0.70,
    validation_ratio: float = 0.15,
    test_ratio: float = 0.15,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """Split telemetry chronologically while preserving service timestamps and label integrity."""
    if abs(train_ratio + validation_ratio + test_ratio - 1.0) > 1e-9:
        raise ValueError("Train/validation/test ratios must sum to 1.0.")
    ordered = data.sort_values("timestamp").reset_index(drop=True)
    row_count = len(ordered)
    train_end = int(row_count * train_ratio)
    validation_end = int(row_count * (train_ratio + validation_ratio))
    train_df = ordered.iloc[:train_end].copy()
    validation_df = ordered.iloc[train_end:validation_end].copy()
    test_df = ordered.iloc[validation_end:].copy()
    return train_df, validation_df, test_df

