"""API request and response schemas for the detector service."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class PredictionRequest(BaseModel):
    """Telemetry payload accepted by the detector inference service."""

    service_name: str = Field(..., description="Microservice emitting the telemetry sample.")
    cpu_usage: float = Field(..., ge=0.0, le=100.0, allow_inf_nan=False, description="CPU utilization percentage.")
    memory_usage: float = Field(..., ge=0.0, le=100.0, allow_inf_nan=False, description="Memory utilization percentage.")
    request_rate: float = Field(..., ge=0.0, allow_inf_nan=False, description="Request throughput for the service.")
    latency_ms: float = Field(..., ge=0.0, allow_inf_nan=False, description="Observed latency in milliseconds.")
    error_rate: float = Field(..., ge=0.0, le=100.0, allow_inf_nan=False, description="Error rate percentage.")
    kafka_lag: float = Field(..., ge=0.0, allow_inf_nan=False, description="Kafka consumer lag in messages.")
    timestamp: datetime | None = Field(default=None, description="Optional timestamp for the telemetry sample.")

    @field_validator("service_name")
    @classmethod
    def validate_service_name(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("service_name must be a non-empty string.")
        return trimmed


class PredictionResponse(BaseModel):
    """Stable response contract produced by the anomaly detector."""

    service_name: str
    anomaly: bool
    anomaly_score: float
    threshold: float
    detector: str = "isolation_forest"
    model_version: str
    timestamp: datetime | None = None


class HealthResponse(BaseModel):
    """Health payload returned by the service."""

    status: str
    model_loaded: bool
    detector: str
    model_version: str
