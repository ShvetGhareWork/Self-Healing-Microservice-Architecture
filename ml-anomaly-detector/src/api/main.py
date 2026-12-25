"""FastAPI app for the production-style Isolation Forest inference service."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import time
from collections import defaultdict
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import Body, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse

from src.api.schemas import HealthResponse, PredictionRequest, PredictionResponse
from src.config import settings
from src.inference.predictor import InferenceRuntime
from src.remediation.agent import RemediationAgent
from src.training.weekly_retrainer import WeeklyThresholdTrainer

logger = logging.getLogger(__name__)


async def _weekly_retrain_loop(runtime: InferenceRuntime, trainer: WeeklyThresholdTrainer) -> None:
    """Background loop checking every hour if 7 days elapsed since last threshold calibration."""
    check_interval = int(os.getenv("WEEKLY_RETRAIN_CHECK_SECONDS", "3600"))
    seven_days = 7 * 86400.0
    while True:
        try:
            await asyncio.sleep(check_interval)
            active_path = trainer.active_thresholds_path
            should_run = False
            if not active_path.exists():
                should_run = True
            else:
                age = time.time() - active_path.stat().st_mtime
                if age >= seven_days:
                    should_run = True

            if should_run:
                result = trainer.recalibrate(days=7)
                if result.get("model_retrained"):
                    runtime.load()
                    logger.info("Hot-reloaded Isolation Forest model after weekly recalibration.")
        except asyncio.CancelledError:
            break
        except Exception as exc:  # pragma: no cover
            logger.warning("Weekly retrain check failed: %s", exc)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        app.state.runtime.load()
        logger.info("ML detection service startup complete; model loaded successfully.")
    except Exception as exc:  # pragma: no cover - surfaced as startup failure
        app.state.runtime.model_loaded = False
        logger.exception("Model load failed during startup: %s", exc)
        raise RuntimeError(f"Failed to initialize ML inference service: {exc}") from exc

    retrain_task: asyncio.Task | None = None
    if os.getenv("ENABLE_WEEKLY_SCHEDULER", "false").lower() in ("true", "1", "yes"):
        retrain_task = asyncio.create_task(_weekly_retrain_loop(app.state.runtime, app.state.trainer))

    if os.getenv("ENABLE_TELEMETRY_WATCHER", "false").lower() in ("true", "1", "yes"):
        import threading
        from src.watcher.telemetry_watcher import TelemetryWatcher

        def _run_watcher() -> None:
            try:
                TelemetryWatcher().start()
            except Exception as exc:  # pragma: no cover
                logger.exception("Background TelemetryWatcher stopped: %s", exc)

        watcher_thread = threading.Thread(target=_run_watcher, name="telemetry-watcher", daemon=True)
        watcher_thread.start()
        logger.info("Background TelemetryWatcher thread started.")

    try:
        yield
    finally:
        if retrain_task is not None:
            retrain_task.cancel()
            try:
                await retrain_task
            except asyncio.CancelledError:
                pass


def _configure_otel_tracing(app: FastAPI) -> None:
    """Enable OTLP trace export to Jaeger when OTEL_EXPORTER_OTLP_ENDPOINT is configured."""
    endpoint = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT", "").strip()
    if not endpoint:
        return
    try:
        from opentelemetry import trace
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
        from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
        from opentelemetry.sdk.resources import Resource
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor

        resource = Resource.create({"service.name": os.getenv("OTEL_SERVICE_NAME", "ml-anomaly-detector")})
        provider = TracerProvider(resource=resource)
        provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint=endpoint)))
        trace.set_tracer_provider(provider)
        FastAPIInstrumentor.instrument_app(app)
        logger.info("OpenTelemetry tracing enabled -> %s", endpoint)
    except Exception as exc:  # pragma: no cover
        logger.warning("OpenTelemetry tracing skipped: %s", exc)


def create_app(
    runtime: InferenceRuntime | None = None,
    trainer: WeeklyThresholdTrainer | None = None,
) -> FastAPI:
    """Create the FastAPI application and attach the runtime model loader."""
    app = FastAPI(
        title="ML Anomaly Detector",
        version=(runtime.model_version if runtime else settings.model_version),
        description="Detector-only API for the Isolation Forest anomaly model. It produces anomaly scores and predictions; it does not perform recovery actions.",
        lifespan=lifespan,
    )
    _configure_otel_tracing(app)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.state.runtime = runtime or InferenceRuntime()
    app.state.trainer = trainer or WeeklyThresholdTrainer(
        models_dir=app.state.runtime.model_path.parent
    )
    app.state.remediation_agent = RemediationAgent(
        auto_apply_low_risk=os.getenv("ENABLE_AI_AUTO_PATCH", "false").lower() in ("true", "1", "yes")
    )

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

    @app.get("/thresholds/active")
    async def get_active_thresholds() -> dict[str, Any]:
        active_path = app.state.trainer.active_thresholds_path
        if not active_path.exists():
            return {
                "status": "default_fallback",
                "message": "No weekly calibration profile generated yet.",
                "services": {},
            }
        with open(active_path, "r", encoding="utf-8") as fh:
            return json.load(fh)

    @app.post("/recalibrate/weekly")
    async def recalibrate_weekly(
        days: int = Query(default=7, ge=1, le=30),
        retrain_model: bool = Query(default=True),
    ) -> dict[str, Any]:
        result = app.state.trainer.recalibrate(days=days, retrain_model=retrain_model)
        if result.get("model_retrained") and app.state.runtime.model_loaded:
            app.state.runtime.load()
        return result

    @app.post("/remediation/analyze")
    async def analyze_incident(payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
        service_name = str(payload.get("service_name", "")).strip()
        if not service_name:
            raise HTTPException(status_code=422, detail="service_name is required")
        return app.state.remediation_agent.handle_incident(
            service_name=service_name,
            state_category=str(payload.get("state_category", "STATEFUL_TRANSACTIONAL")),
            reason=str(payload.get("reason", "Escalated anomaly")),
            telemetry=dict(payload.get("telemetry", {})),
            logs_override=payload.get("logs_override"),
        )

    @app.get("/remediation/drafts")
    async def list_remediation_drafts() -> list[dict[str, Any]]:
        return app.state.remediation_agent.list_drafts()

    @app.get("/remediation/events")
    async def list_watcher_events(limit: int = Query(default=50, ge=1, le=100)) -> list[dict[str, Any]]:
        from src.watcher.telemetry_watcher import get_recent_watcher_events
        return get_recent_watcher_events(limit=limit)

    @app.get("/remediation/drafts/{incident_id}")
    async def get_remediation_draft(incident_id: str) -> dict[str, Any]:
        draft = app.state.remediation_agent.get_draft(incident_id)
        if draft is None:
            raise HTTPException(status_code=404, detail=f"Draft not found: {incident_id}")
        return draft

    @app.post("/remediation/drafts/{incident_id}/approve")
    async def approve_remediation_draft(incident_id: str) -> dict[str, Any]:
        draft = app.state.remediation_agent.approve_draft(incident_id)
        if draft is None:
            raise HTTPException(status_code=404, detail=f"Draft not found: {incident_id}")
        return draft

    return app


app = create_app()
