#!/usr/bin/env python3
"""Compare IsolationForest + Adaptive Threshold vs. Z-Score vs. Reactive Baseline."""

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
from src.detectors.zscore import ZScoreDetector
from src.evaluation.metrics import compute_classification_metrics
from src.features.engineering import add_time_series_features


def main() -> int:
    dataset_path = settings.data_dir / "synthetic_telemetry.csv"
    model_path = Path(settings.model_path)
    if not dataset_path.exists() or not model_path.exists():
        print("Missing dataset or trained model. Run scripts/generate_data.py and scripts/train.py first.", file=sys.stderr)
        return 1

    raw_df = clean_telemetry_data(pd.read_csv(dataset_path))
    feat_df = add_time_series_features(raw_df, settings.feature_columns)
    train_df, _, test_df = chronological_split(feat_df)
    y_true = test_df[settings.label_column].astype(int).to_numpy()

    # 1. Proposed IsolationForest + Calibrated/Adaptive Threshold
    iso_detector = joblib.load(model_path)
    iso_scores = [item["score"] for item in iso_detector.predict(test_df)]
    iso_preds = [1 if s >= iso_detector.threshold else 0 for s in iso_scores]
    iso_metrics = compute_classification_metrics(y_true, iso_preds)

    # 2. Statistical Z-Score Baseline
    z_detector = ZScoreDetector(feature_columns=list(settings.feature_columns), z_threshold=3.0)
    z_detector.fit(train_df)
    z_preds = [int(item["is_anomaly"]) for item in z_detector.predict(test_df)]
    z_metrics = compute_classification_metrics(y_true, z_preds)

    # 3. Reactive Kubernetes Crash-Only Baseline (detects only COMBINED_FAILURE / hard crash)
    crash_types = {"COMBINED_FAILURE"}
    if "anomaly_type" in test_df.columns:
        reactive_preds = [
            1 if (lbl == 1 and str(atype) in crash_types) else 0
            for lbl, atype in zip(y_true, test_df["anomaly_type"])
        ]
    else:
        reactive_preds = [0] * len(y_true)
    reactive_metrics = compute_classification_metrics(y_true, reactive_preds)

    report = {
        "proposed_isolation_forest": iso_metrics,
        "static_zscore_baseline": z_metrics,
        "reactive_k8s_crash_only": reactive_metrics,
    }
    out_path = ROOT.parent / "docs" / "benchmarks" / "ml_comparison.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
