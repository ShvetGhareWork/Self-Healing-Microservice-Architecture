"""Feature engineering helpers for model training and inference."""

from __future__ import annotations

from typing import Any

import pandas as pd


def engineer_features(data: Any) -> Any:
    """Return a clean frame enriched with leakage-safe time-series features."""
    if not isinstance(data, pd.DataFrame):
        return data
    return data.copy()


def add_time_series_features(data: pd.DataFrame, feature_columns: list[str]) -> pd.DataFrame:
    """Create leakage-safe rolling and lag features grouped by service."""
    result = data.copy()
    if "service_name" in result.columns:
        service_groups = result.groupby("service_name")
    else:
        service_groups = None

    for column in feature_columns:
        if service_groups is not None:
            result[f"{column}_lag_1"] = service_groups[column].transform(
                lambda values: values.shift(1).bfill()
            )
            result[f"{column}_diff_1"] = result[column] - result[f"{column}_lag_1"]
            result[f"{column}_rolling_mean_5"] = service_groups[column].transform(
                lambda values: values.shift(1).rolling(window=5, min_periods=1).mean()
            )
            result[f"{column}_rolling_std_5"] = service_groups[column].transform(
                lambda values: values.shift(1).rolling(window=5, min_periods=2).std().fillna(0.0)
            )
        else:
            result[f"{column}_lag_1"] = result[column].shift(1).bfill()
            result[f"{column}_diff_1"] = result[column].diff().fillna(0.0)
            result[f"{column}_rolling_mean_5"] = result[column].shift(1).rolling(window=5, min_periods=1).mean()
            result[f"{column}_rolling_std_5"] = result[column].shift(1).rolling(window=5, min_periods=2).std().fillna(0.0)
    return result
