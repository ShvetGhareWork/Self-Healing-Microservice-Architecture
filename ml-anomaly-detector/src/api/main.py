"""FastAPI app for the production-style Isolation Forest inference service."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, status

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

    @app.post("/predict", response_model=PredictionResponse)
    async def predict(payload: PredictionRequest) -> PredictionResponse:
        if not app.state.runtime.model_loaded:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Inference model not ready",
            )

        try:
            result = app.state.runtime.predict(payload.model_dump())
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
        except Exception as exc:  # pragma: no cover - keeps API errors consistent
            logger.exception("Prediction request failed: %s", exc)
            raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Prediction failed") from exc

        return PredictionResponse(**result)

    return app


app = create_app()
