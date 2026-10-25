#!/usr/bin/env python3
"""Evaluation entry point for offline detector comparison."""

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
from src.detectors.zscore import RollingZScoreDetector
from src.evaluation.metrics import compute_classification_metrics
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


def prepare_data(frame: pd.DataFrame) -> pd.DataFrame:
    cleaned = clean_telemetry_data(frame)
    return add_time_series_features(cleaned, list(settings.feature_columns))


def main() -> None:
    dataset_path = Path(settings.dataset_output_path)
    results_dir = ROOT / "results"
    results_dir.mkdir(parents=True, exist_ok=True)

    frame = pd.read_csv(dataset_path)
    _, _, test_df = chronological_split(frame)
    test_df = prepare_data(test_df)

    detector = joblib.load(settings.model_path)
    feature_columns = build_feature_columns()

    zscore_detector = RollingZScoreDetector(
        window=20,
        threshold=3.0,
        feature_columns=list(settings.feature_columns),
    )

    is_forest_scores = [item["score"] for item in detector.predict(test_df)]
    is_forest_predictions = [1 if score >= detector.threshold else 0 for score in is_forest_scores]
    true_labels = test_df[settings.label_column].astype(int).to_numpy()
    forest_metrics = compute_classification_metrics(true_labels, is_forest_predictions)

    zscore_predictions = zscore_detector.predict(test_df)
    zscore_scores = [item["score"] for item in zscore_predictions]
    zscore_binary = [1 if item["anomaly"] else 0 for item in zscore_predictions]
    zscore_metrics = compute_classification_metrics(true_labels, zscore_binary)

    summary = {
        "dataset_path": str(dataset_path),
        "test_rows": int(len(test_df)),
        "detectors": {
            "isolation_forest": {**forest_metrics, "threshold": float(detector.threshold)},
            "rolling_zscore": {**zscore_metrics, "threshold": float(zscore_detector.threshold)},
        },
        "feature_columns": feature_columns,
    }

    with open(results_dir / "detector_comparison.json", "w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2)

    print(json.dumps({
        "isolation_forest": {
            "f1": forest_metrics["f1"],
            "precision": forest_metrics["precision"],
            "recall": forest_metrics["recall"],
            "fpr": forest_metrics["fpr"],
            "threshold": float(detector.threshold),
        },
        "rolling_zscore": {
            "f1": zscore_metrics["f1"],
            "precision": zscore_metrics["precision"],
            "recall": zscore_metrics["recall"],
            "fpr": zscore_metrics["fpr"],
            "threshold": float(zscore_detector.threshold),
        },
    }, indent=2))


if __name__ == "__main__":
    main()
