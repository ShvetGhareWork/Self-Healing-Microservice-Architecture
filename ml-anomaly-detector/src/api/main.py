"""FastAPI app for the production-style Isolation Forest inference service."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import Any

from collections import defaultdict
from fastapi import FastAPI, HTTPException, status
from fastapi.responses import PlainTextResponse

from src.api.schemas import HealthResponse, PredictionRequest, PredictionResponse
from src.config import settings
from src.inference.predictor import InferenceRuntime

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        app.state.runtime.load()
        logger.info("ML detection service startup complete; model loaded successfully.")
    except Exception as exc:  # pragma: no cover - surfaced as startup failure
        app.state.runtime.model_loaded = False
        logger.exception("Model load failed during startup: %s", exc)
        raise RuntimeError(f"Failed to initialize ML inference service: {exc}") from exc
    yield


def create_app(runtime: InferenceRuntime | None = None) -> FastAPI:
    """Create the FastAPI application and attach the runtime model loader."""
    app = FastAPI(
        title="ML Anomaly Detector",
        version=(runtime.model_version if runtime else settings.model_version),
        description="Detector-only API for the Isolation Forest anomaly model. It produces anomaly scores and predictions; it does not perform recovery actions.",
        lifespan=lifespan,
    )
    app.state.runtime = runtime or InferenceRuntime()

    @app.get("/health", response_model=HealthResponse)
    async def health() -> HealthResponse:
        if not app.state.runtime.model_loaded:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "status": "not_ready",
                    "model_loaded": False,
                    "detector": "isolation_forest",
                    "model_version": app.state.runtime.model_version,
                },
            )
        return HealthResponse(
            status="healthy",
            model_loaded=True,
            detector="isolation_forest",
            model_version=app.state.runtime.model_version,
        )

    @app.get("/metadata")
    async def metadata() -> dict[str, Any]:
        if not app.state.runtime.model_loaded:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Inference model not ready",
            )
        return {
            "detector": "isolation_forest",
            "model_version": app.state.runtime.model_version,
            "threshold": app.state.runtime.threshold,
            "feature_columns": app.state.runtime.feature_columns,
        }

    # Internal Prometheus metrics storage
    metrics_tracker: dict[str, dict[str, Any]] = defaultdict(lambda: {
        "predictions": 0,
        "anomalies": 0,
        "score": 0.0,
        "anomaly": False,
        "cpu": 0.0,
        "memory": 0.0,
        "latency": 0.0,
    })

    @app.get("/metrics", response_class=PlainTextResponse)
    async def metrics() -> str:
        threshold_val = app.state.runtime.threshold if app.state.runtime.model_loaded else 0.484546
        lines = [
            "# HELP ml_anomaly_threshold Calibrated decision threshold",
            "# TYPE ml_anomaly_threshold gauge",
            f"ml_anomaly_threshold {threshold_val:.6f}",
            "# HELP ml_predictions_total Total predictions computed by service",
            "# TYPE ml_predictions_total counter",
            "# HELP ml_anomalies_detected_total Total anomalies detected by service",
            "# TYPE ml_anomalies_detected_total counter",
            "# HELP ml_latest_anomaly_score Latest computed anomaly score",
            "# TYPE ml_latest_anomaly_score gauge",
            "# HELP ml_anomaly_active Flag indicating active anomaly (1=true, 0=false)",
            "# TYPE ml_anomaly_active gauge",
        ]
        for svc, stat in metrics_tracker.items():
            lines.append(f'ml_predictions_total{{service="{svc}"}} {stat["predictions"]}')
            lines.append(f'ml_anomalies_detected_total{{service="{svc}"}} {stat["anomalies"]}')
            lines.append(f'ml_latest_anomaly_score{{service="{svc}"}} {stat["score"]:.6f}')
            lines.append(f'ml_anomaly_active{{service="{svc}"}} {1 if stat["anomaly"] else 0}')
        return "\n".join(lines) + "\n"

    @app.post("/predict", response_model=PredictionResponse)
    async def predict(payload: PredictionRequest) -> PredictionResponse:
        if not app.state.runtime.model_loaded:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Inference model not ready",
            )

        try:
            result = app.state.runtime.predict(payload.model_dump())
            # Track metrics for Prometheus scrape
            service_name = str(payload.service_name).strip()
            stat = metrics_tracker[service_name]
            stat["predictions"] += 1
            if result.get("anomaly"):
                stat["anomalies"] += 1
            stat["score"] = float(result.get("anomaly_score", 0.0))
            stat["anomaly"] = bool(result.get("anomaly", False))
            stat["cpu"] = float(payload.cpu_usage)
            stat["memory"] = float(payload.memory_usage)
            stat["latency"] = float(payload.latency_ms)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
        except Exception as exc:  # pragma: no cover - keeps API errors consistent
            logger.exception("Prediction request failed: %s", exc)
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Prediction failed") from exc

        return PredictionResponse(**result)

    return app


app = create_app()
