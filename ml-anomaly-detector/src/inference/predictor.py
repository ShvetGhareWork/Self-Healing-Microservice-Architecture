"""Inference runtime for the production-style Isolation Forest detector."""

from __future__ import annotations

import json
import logging
import os
from collections import defaultdict, deque
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

from src.config import settings

logger = logging.getLogger(__name__)


class InferenceRuntime:
    """Load a trained model artefact and compute anomaly scores for telemetry inputs."""

    def __init__(
        self,
        model_path: str | Path | None = None,
        metadata_path: str | Path | None = None,
        preprocessing_path: str | Path | None = None,
        window_size: int | None = None,
    ) -> None:
        self.model_path = Path(model_path) if model_path is not None else Path(settings.model_path)
        self.metadata_path = Path(metadata_path) if metadata_path is not None else Path(settings.metadata_path)
        self.preprocessing_path = (
            Path(preprocessing_path) if preprocessing_path is not None else Path(settings.preprocessing_path)
        )
        self.window_size = int(window_size) if window_size is not None else int(settings.window_size)

        self.model: Any = None
        self.model_loaded = False
        self.metadata: dict[str, Any] = {}
        self.model_version = settings.model_version
        self.threshold = 0.0
        self.detector = "isolation_forest"
        self.feature_columns: list[str] = []
        self.base_feature_columns: list[str] = list(settings.feature_columns)
        self.history: dict[str, deque[dict[str, float]]] = defaultdict(lambda: deque(maxlen=self.window_size))

    def _require_file(self, path: Path, label: str) -> None:
        if not path.exists():
            raise FileNotFoundError(f"{label} artifact is missing: {path}")

    def load(self) -> "InferenceRuntime":
        """Load the trained model, metadata, and feature order without retraining."""
        self._require_file(self.model_path, "Model")
        self._require_file(self.metadata_path, "Metadata")

        try:
            self.model = joblib.load(self.model_path)
        except Exception as exc:  # pragma: no cover - exercised in file-missing checks
            raise ValueError(f"Model artifact is corrupted or unreadable: {self.model_path}") from exc

        with open(self.metadata_path, "r", encoding="utf-8") as handle:
            self.metadata = json.load(handle)

        if self.preprocessing_path.exists():
            try:
                self.feature_columns = list(joblib.load(self.preprocessing_path))
            except Exception:  # pragma: no cover - fallback to metadata if preprocessing is invalid
                self.feature_columns = []

        if not self.feature_columns and "feature_columns" in self.metadata:
            self.feature_columns = list(self.metadata["feature_columns"])

        if not self.feature_columns:
            raise ValueError("No feature metadata was available for the trained model.")

        if hasattr(self.model, "threshold") and self.model.threshold is not None:
            self.threshold = float(self.model.threshold)
        if "calibrated_threshold" in self.metadata:
            self.threshold = float(self.metadata["calibrated_threshold"])
        if os.getenv("ANOMALY_THRESHOLD"):
            self.threshold = float(os.getenv("ANOMALY_THRESHOLD"))
        elif settings.anomaly_threshold is not None:
            self.threshold = float(settings.anomaly_threshold)
        self.model_version = str(self.metadata.get("model_version", settings.model_version))
        self.model_loaded = True

        logger.info(
            "Model loaded successfully for detector=%s model_version=%s threshold=%s features=%s",
            self.detector,
            self.model_version,
            self.threshold,
            len(self.feature_columns),
        )
        return self

    def _rolling_window_values(self, service_name: str, metric: str) -> list[float]:
        previous_values = [float(entry[metric]) for entry in self.history.get(service_name, []) if metric in entry]
        return previous_values[-5:]

    def _build_feature_vector(self, record: dict[str, Any]) -> dict[str, float]:
        service_name = str(record["service_name"]).strip()
        feature_map: dict[str, float] = {}
        for metric in self.base_feature_columns:
            current_value = float(record[metric])
            previous_values = self._rolling_window_values(service_name, metric)
            previous_value = previous_values[-1] if previous_values else current_value
            rolling_values = previous_values
            rolling_mean = float(np.mean(rolling_values)) if rolling_values else current_value
            rolling_std = float(np.std(rolling_values, ddof=0)) if len(rolling_values) > 1 else 0.0

            feature_map[f"{metric}"] = current_value
            feature_map[f"{metric}_lag_1"] = previous_value
            feature_map[f"{metric}_diff_1"] = current_value - previous_value
            feature_map[f"{metric}_rolling_mean_5"] = rolling_mean
            feature_map[f"{metric}_rolling_std_5"] = rolling_std

        return feature_map

    def predict(self, record: dict[str, Any]) -> dict[str, Any]:
        """Predict whether a single telemetry record is anomalous using the loaded model."""
        if not self.model_loaded or self.model is None:
            raise RuntimeError("Inference model is not loaded and ready for prediction.")

        payload = dict(record)
        service_name = str(payload["service_name"]).strip()
        if not service_name:
            raise ValueError("service_name must be a non-empty string.")

        feature_map = self._build_feature_vector(payload)
        feature_frame = pd.DataFrame([{column: feature_map.get(column, 0.0) for column in self.feature_columns}], columns=self.feature_columns)

        model_impl = getattr(self.model, "model", self.model)
        if not hasattr(model_impl, "score_samples"):
            raise ValueError("Loaded model does not support score_samples inference.")

        raw_score = float(-model_impl.score_samples(feature_frame)[0])
        anomaly = bool(raw_score >= self.threshold)

        logger.info(
            "[DEBUG_FEATURES] service=%s raw_score=%.4f (threshold=%.4f) | raw_input: %s | engineered_vector: %s",
            service_name,
            raw_score,
            self.threshold,
            {k: payload.get(k) for k in self.base_feature_columns},
            {k: round(v, 3) for k, v in feature_map.items()},
        )

        self.history[service_name].append({metric: float(payload[metric]) for metric in self.base_feature_columns})
        response: dict[str, Any] = {
            "service_name": service_name,
            "anomaly": anomaly,
            "anomaly_score": raw_score,
            "threshold": self.threshold,
            "detector": self.detector,
            "model_version": self.model_version,
            "timestamp": payload.get("timestamp"),
        }
        return response


def predict_single_record(record: dict[str, Any]) -> dict[str, Any]:
    """Backward-compatible single-record inference helper for callers without a service instance."""
    runtime = InferenceRuntime()
    runtime.load()
    return runtime.predict(record)

