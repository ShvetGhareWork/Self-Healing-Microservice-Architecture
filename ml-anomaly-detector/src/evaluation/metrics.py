"""Metric definitions for detector evaluation."""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.metrics import confusion_matrix as sklearn_confusion_matrix
from sklearn.metrics import precision_recall_fscore_support


def compute_classification_metrics(labels: Any, predictions: Any) -> dict[str, float | int]:
    """Compute standard binary metrics for anomaly detection tasks."""
    actual = np.asarray(labels, dtype=int).ravel()
    predicted = np.asarray(predictions, dtype=int).ravel()
    if actual.shape != predicted.shape:
        raise ValueError("Labels and predictions must have the same shape.")

    tn, fp, fn, tp = sklearn_confusion_matrix(actual, predicted, labels=[0, 1]).ravel()
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = 2.0 * precision * recall / (precision + recall) if (precision + recall) else 0.0
    fpr = fp / (fp + tn) if (fp + tn) else 0.0

    return {
        "tp": int(tp),
        "fp": int(fp),
        "tn": int(tn),
        "fn": int(fn),
        "precision": float(precision),
        "recall": float(recall),
        "f1": float(f1),
        "fpr": float(fpr),
        "support_positive": int(actual.sum()),
        "support_negative": int((1 - actual).sum()),
    }


def calibrate_threshold(scores: Any, labels: Any) -> tuple[float, dict[str, float | int]]:
    """Choose the best threshold for a score vector by maximizing F1 on the validation set."""
    score_values = np.asarray(scores, dtype=float)
    actual = np.asarray(labels, dtype=int)
    if score_values.shape != actual.shape:
        raise ValueError("Scores and labels must have matching shapes for threshold calibration.")

    candidates = np.unique(np.concatenate([[0.0], score_values, [score_values.max() + 1e-9]]))
    best_threshold = float(candidates[0])
    best_metrics = compute_classification_metrics(actual, (score_values >= best_threshold).astype(int))
    best_f1 = float(best_metrics["f1"])

    for candidate in np.sort(candidates):
        predictions = (score_values >= candidate).astype(int)
        metrics = compute_classification_metrics(actual, predictions)
        f1_value = float(metrics["f1"])
        if f1_value > best_f1:
            best_f1 = f1_value
            best_threshold = float(candidate)
            best_metrics = metrics

    return best_threshold, best_metrics


def summarize_by_anomaly_type(data: Any, actual_labels: Any, predicted_labels: Any) -> dict[str, dict[str, float | int]]:
    """Return metrics broken down by anomaly subtype when labels are available."""
    frame = data.copy() if hasattr(data, "copy") else pd.DataFrame(data)
    actual = np.asarray(actual_labels, dtype=int)
    predicted = np.asarray(predicted_labels, dtype=int)

    if "anomaly_type" in frame.columns:
        metrics: dict[str, dict[str, float | int]] = {}
        for anomaly_type, group in frame.groupby("anomaly_type"):
            idx = group.index.to_numpy()
            metrics[str(anomaly_type)] = compute_classification_metrics(actual[idx], predicted[idx])
        return metrics

    return {"all": compute_classification_metrics(actual, predicted)}


try:
    import pandas as pd
except Exception:  # pragma: no cover
    pd = None  # type: ignore


def detector_summary(scores: Any, labels: Any) -> dict[str, float | int]:
    """Return a summary dict for detector threshold tuning and comparison."""
    threshold, metrics = calibrate_threshold(scores, labels)
    return {
        "threshold": float(threshold),
        "precision": float(metrics["precision"]),
        "recall": float(metrics["recall"]),
        "f1": float(metrics["f1"]),
        "fpr": float(metrics["fpr"]),
        "tp": int(metrics["tp"]),
        "fp": int(metrics["fp"]),
        "fn": int(metrics["fn"]),
        "tn": int(metrics["tn"]),
    }


def precision_recall_fscore(labels: Any, predictions: Any) -> dict[str, float]:
    """Compatibility wrapper around the standard binary metrics."""
    metrics = compute_classification_metrics(labels, predictions)
    return {
        "precision": float(metrics["precision"]),
        "recall": float(metrics["recall"]),
        "f1": float(metrics["f1"]),
    }
