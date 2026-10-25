"""Base interfaces for anomaly detectors."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class BaseAnomalyDetector(ABC):
    """Common interface for detectors used in the pipeline."""

    @abstractmethod
    def fit(self, data: Any) -> "BaseAnomalyDetector":
        raise NotImplementedError

    @abstractmethod
    def predict(self, data: Any) -> Any:
        raise NotImplementedError
