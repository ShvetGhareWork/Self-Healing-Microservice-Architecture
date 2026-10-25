"""Rolling z-score baseline detector."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from .base import BaseAnomalyDetector


class RollingZScoreDetector(BaseAnomalyDetector):
    """Compute an anomaly score from rolling means and standard deviations per service."""

    def __init__(
        self,
        window: int = 20,
        threshold: float = 3.0,
        feature_columns: list[str] | tuple[str, ...] | None = None,
        service_column: str = "service_name",
    ) -> None:
        self.window = int(window)
        self.threshold = float(threshold)
        self.feature_columns = list(feature_columns) if feature_columns else []
        self.service_column = service_column

    def fit(self, data: Any) -> "RollingZScoreDetector":
        frame = data.copy() if isinstance(data, pd.DataFrame) else pd.DataFrame(data)
        if not self.feature_columns:
            numeric = [column for column in frame.columns if column not in {"timestamp", "service_name", "anomaly_type"}]
            self.feature_columns = [column for column in numeric if pd.api.types.is_numeric_dtype(frame[column])]
        return self

    def _score_frame(self, data: pd.DataFrame) -> np.ndarray:
        frame = data.copy()
        if not self.feature_columns:
            self.fit(frame)
        score_matrix: list[np.ndarray] = []
        for column in self.feature_columns:
            if column not in frame.columns:
                continue
            if self.service_column in frame.columns:
                rolling_mean = frame.groupby(self.service_column)[column].transform(
                    lambda series: series.shift(1).rolling(window=self.window, min_periods=1).mean()
                )
                rolling_std = frame.groupby(self.service_column)[column].transform(
                    lambda series: series.shift(1).rolling(window=self.window, min_periods=2).std().fillna(0.0)
                )
            else:
                rolling_mean = frame[column].shift(1).rolling(window=self.window, min_periods=1).mean()
                rolling_std = frame[column].shift(1).rolling(window=self.window, min_periods=2).std().fillna(0.0)
            safe_std = rolling_std.replace(0.0, 1.0)
            z_score = (frame[column] - rolling_mean) / safe_std
            score_matrix.append(np.abs(z_score.fillna(0.0)).to_numpy())

        if not score_matrix:
            return np.zeros(len(frame), dtype=float)
        return np.max(np.column_stack(score_matrix), axis=1)

    def predict(self, data: Any) -> Any:
        frame = data.copy() if isinstance(data, pd.DataFrame) else pd.DataFrame(data)
        scores = self._score_frame(frame)
        return [
            {"score": float(score), "anomaly": bool(score >= self.threshold)}
            for score in scores
        ]
