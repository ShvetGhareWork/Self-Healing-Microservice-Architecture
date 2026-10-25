#!/usr/bin/env python3
"""Training entry point for the offline anomaly detection pipeline."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import joblib
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.config import settings
from src.data.preprocessing import chronological_split, clean_telemetry_data
from src.detectors.isolation_forest import IsolationForestDetector
from src.evaluation.metrics import calibrate_threshold
from src.features.engineering import add_time_series_features


def build_feature_columns() -> list[str]:
    columns: list[str] = []
    for base in settings.feature_columns:
        columns.extend(
            [
                base,
                f"{base}_lag_1",
                f"{base}_diff_1",
                f"{base}_rolling_mean_5",
                f"{base}_rolling_std_5",
            ]
        )
    return columns


def prepare_data(split_frame: pd.DataFrame) -> pd.DataFrame:
    cleaned = clean_telemetry_data(split_frame)
    return add_time_series_features(cleaned, list(settings.feature_columns))


def main() -> None:
    dataset_path = Path(settings.dataset_output_path)
    model_dir = Path(settings.models_dir)
    model_dir.mkdir(parents=True, exist_ok=True)

    frame = pd.read_csv(dataset_path)
    train_df, validation_df, test_df = chronological_split(frame)
    train_df = prepare_data(train_df)
    validation_df = prepare_data(validation_df)
    test_df = prepare_data(test_df)

    feature_columns = build_feature_columns()
    detector = IsolationForestDetector(
        n_estimators=200,
        contamination=0.05,
        random_state=42,
        feature_columns=feature_columns,
    )
    detector.fit(train_df)

    validation_scores = [item["score"] for item in detector.predict(validation_df)]
    validation_labels = validation_df[settings.label_column].astype(int).to_numpy()
    calibrated_threshold, metrics = calibrate_threshold(validation_scores, validation_labels)
    detector.threshold = float(calibrated_threshold)

    model_path = Path(settings.model_path)
    model_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(detector, model_path)
    joblib.dump(feature_columns, Path(settings.preprocessing_path))

    metadata = {
        "dataset_path": str(dataset_path),
        "training_rows": int(len(train_df)),
        "validation_rows": int(len(validation_df)),
        "test_rows": int(len(test_df)),
        "feature_columns": feature_columns,
        "calibrated_threshold": float(calibrated_threshold),
        "validation_metrics": metrics,
        "model_version": settings.model_version,
    }
    with open(settings.metadata_path, "w", encoding="utf-8") as handle:
        json.dump(metadata, handle, indent=2)

    test_scores = [item["score"] for item in detector.predict(test_df)]
    test_predictions = [1 if score >= detector.threshold else 0 for score in test_scores]
    print(f"Saved model to {model_path}")
    print(f"Calibrated threshold: {detector.threshold:.4f}")
    print(f"Validation F1: {metrics['f1']:.4f}")
    print(f"Test anomaly count: {sum(test_predictions)}")


if __name__ == "__main__":
    main()
