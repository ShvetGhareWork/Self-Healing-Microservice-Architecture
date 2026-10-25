"""Isolation Forest detector."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from .base import BaseAnomalyDetector


class IsolationForestDetector(BaseAnomalyDetector):
    """Isolation Forest anomaly detector with configurable feature columns."""

    def __init__(
        self,
        n_estimators: int = 200,
        contamination: float = 0.05,
        random_state: int = 42,
        max_samples: str | int = "auto",
        max_features: float = 1.0,
        feature_columns: list[str] | tuple[str, ...] | None = None,
        threshold: float | None = None,
    ) -> None:
        self.n_estimators = int(n_estimators)
        self.contamination = float(contamination)
        self.random_state = int(random_state)
        self.max_samples = max_samples
        self.max_features = max_features
        self.feature_columns = list(feature_columns) if feature_columns else []
        self.threshold = threshold
        self.model: IsolationForest | None = None

    def fit(self, data: Any) -> "IsolationForestDetector":
        frame = data.copy() if isinstance(data, pd.DataFrame) else pd.DataFrame(data)
        if not self.feature_columns:
            self.feature_columns = [
                column
                for column in frame.columns
                if column not in {"timestamp", "service_name", "anomaly_type", "is_anomaly"}
                and pd.api.types.is_numeric_dtype(frame[column])
            ]

        training_data = frame[self.feature_columns].copy()
        for column in training_data.columns:
            training_data[column] = pd.to_numeric(training_data[column], errors="coerce")
        training_data = training_data.fillna(training_data.median())

        self.model = IsolationForest(
            n_estimators=self.n_estimators,
            contamination=self.contamination,
            random_state=self.random_state,
            max_samples=self.max_samples,
            max_features=self.max_features,
        )
        self.model.fit(training_data)

        if self.threshold is None:
            anomaly_scores = -self.model.score_samples(training_data)
            self.threshold = float(np.quantile(anomaly_scores, 1.0 - self.contamination))
        return self

    def predict(self, data: Any) -> Any:
        if self.model is None:
            raise ValueError("The model must be fit before it can predict anomalies.")

        frame = data.copy() if isinstance(data, pd.DataFrame) else pd.DataFrame(data)
        columns = [column for column in self.feature_columns if column in frame.columns]
        if not columns:
            raise ValueError("No feature columns available for inference.")

        values = frame[columns].copy()
        for column in values.columns:
            values[column] = pd.to_numeric(values[column], errors="coerce")
        values = values.fillna(values.median())

        anomaly_scores = -self.model.score_samples(values)
        predictions = [
            {"score": float(score), "anomaly": bool(score >= self.threshold)}
            for score in anomaly_scores
        ]
        return predictions
