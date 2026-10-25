from __future__ import annotations

import pandas as pd

from src.data.generator import generate_telemetry_dataset
from src.data.preprocessing import chronological_split, clean_telemetry_data
from src.detectors.isolation_forest import IsolationForestDetector
from src.detectors.zscore import RollingZScoreDetector


def _load_dataset() -> pd.DataFrame:
    return generate_telemetry_dataset(
        services=["appointment-service", "identity-service"],
        duration_seconds=600,
        interval_seconds=10,
        seed=42,
        anomaly_rate=0.10,
    )


def test_chronological_split_preserves_time_order() -> None:
    df = _load_dataset().sort_values("timestamp").reset_index(drop=True)
    train_df, val_df, test_df = chronological_split(df)

    assert len(train_df) > 0
    assert len(val_df) > 0
    assert len(test_df) > 0
    assert train_df["timestamp"].max() <= val_df["timestamp"].min()
    assert val_df["timestamp"].max() <= test_df["timestamp"].min()


def test_split_has_no_label_leakage() -> None:
    df = _load_dataset().sort_values("timestamp").reset_index(drop=True)
    train_df, val_df, test_df = chronological_split(df)

    assert "is_anomaly" in train_df.columns and "is_anomaly" in val_df.columns and "is_anomaly" in test_df.columns
    assert set(train_df.columns) == set(df.columns)
    assert set(val_df.columns) == set(df.columns)
    assert set(test_df.columns) == set(df.columns)


def test_preprocessing_handles_missing_and_invalid_values() -> None:
    df = _load_dataset().copy()
    df.loc[0, "cpu_usage"] = None
    df.loc[1, "latency_ms"] = -5
    df.loc[2, "error_rate"] = 200
    cleaned = clean_telemetry_data(df)

    assert cleaned["cpu_usage"].notna().all()
    assert (cleaned["latency_ms"] >= 0).all()
    assert (cleaned["error_rate"].between(0, 100)).all()


def test_rolling_zscore_predict_returns_compatible_output() -> None:
    df = _load_dataset().copy()
    detector = RollingZScoreDetector(window=10, threshold=3.0, feature_columns=["cpu_usage", "latency_ms", "error_rate"])
    results = detector.predict(df)

    assert len(results) == len(df)
    assert all("anomaly" in result for result in results)
    assert all("score" in result for result in results)
    assert all(isinstance(result["anomaly"], bool) for result in results)


def test_isolation_forest_predict_returns_scores_and_predictions() -> None:
    df = _load_dataset().copy()
    detector = IsolationForestDetector(
        n_estimators=50,
        contamination=0.05,
        random_state=42,
        max_samples="auto",
        max_features=1.0,
        feature_columns=["cpu_usage", "memory_usage", "request_rate", "latency_ms", "error_rate", "kafka_lag"],
    )
    detector.fit(df)
    results = detector.predict(df)

    assert len(results) == len(df)
    assert all("anomaly" in result for result in results)
    assert all("score" in result for result in results)
    assert all(result["score"] >= 0 for result in results)
