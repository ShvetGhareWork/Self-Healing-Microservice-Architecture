"""Tests for Step 1: 7-day TelemetryStore, WeeklyThresholdTrainer, hot-reload, and API endpoints."""

from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np
from fastapi.testclient import TestClient

from src.api.main import create_app
from src.inference.predictor import InferenceRuntime
from src.training.weekly_retrainer import WeeklyThresholdTrainer
from src.watcher.telemetry_logger import TelemetryStore
from src.watcher.telemetry_watcher import DecisionEngine, ServiceTelemetry


def _seed_weekly_samples(store: TelemetryStore, n_per_service: int = 60) -> None:
    now = time.time()
    rng = np.random.default_rng(42)
    rows = []
    for i in range(n_per_service):
        ts = now - (i * 3600)
        rows.append(
            {
                "recorded_at": ts,
                "service_name": "api-gateway",
                "cpu_usage": float(35.0 + rng.normal(0, 4.0)),
                "memory_usage": float(50.0 + rng.normal(0, 3.0)),
                "request_rate": float(120.0 + rng.normal(0, 15.0)),
                "latency_ms": float(45.0 + rng.normal(0, 8.0)),
                "error_rate": 0.2,
                "kafka_lag": 5.0,
                "is_healthy": True,
            }
        )
        rows.append(
            {
                "recorded_at": ts,
                "service_name": "clinical-service",
                "cpu_usage": float(45.0 + rng.normal(0, 5.0)),
                "memory_usage": float(60.0 + rng.normal(0, 4.0)),
                "request_rate": float(40.0 + rng.normal(0, 6.0)),
                "latency_ms": float(220.0 + rng.normal(0, 25.0)),
                "error_rate": 0.5,
                "kafka_lag": 12.0,
                "is_healthy": True,
            }
        )
    # Inject one unhealthy outlier that should be excluded from healthy baseline
    rows.append(
        {
            "recorded_at": now - 100,
            "service_name": "api-gateway",
            "cpu_usage": 99.0,
            "memory_usage": 98.0,
            "request_rate": 5.0,
            "latency_ms": 4500.0,
            "error_rate": 40.0,
            "kafka_lag": 5000.0,
            "is_healthy": False,
        }
    )
    store.record_many(rows)


def test_telemetry_store_window_and_pruning(tmp_path: Path) -> None:
    store = TelemetryStore(db_path=tmp_path / "telemetry.db", retention_days=14)
    now = time.time()
    store.record(
        {"service_name": "api-gateway", "cpu_usage": 20.0, "memory_usage": 40.0, "request_rate": 50.0, "latency_ms": 30.0},
        is_healthy=True,
        recorded_at=now - (20 * 86400),  # expired
    )
    store.record(
        {"service_name": "api-gateway", "cpu_usage": 25.0, "memory_usage": 42.0, "request_rate": 55.0, "latency_ms": 35.0},
        is_healthy=True,
        recorded_at=now - 60,
    )
    df = store.fetch_window(days=7, healthy_only=True)
    assert len(df) == 1
    assert float(df.iloc[0]["latency_ms"]) == 35.0


def test_weekly_trainer_computes_per_service_thresholds_and_retrains(tmp_path: Path) -> None:
    store = TelemetryStore(db_path=tmp_path / "telemetry.db")
    _seed_weekly_samples(store, n_per_service=60)

    models_dir = tmp_path / "models"
    trainer = WeeklyThresholdTrainer(
        store=store,
        models_dir=models_dir,
        min_samples_per_service=20,
        min_retrain_samples=100,
    )
    result = trainer.recalibrate(days=7, retrain_model=True)

    assert result["status"] == "completed"
    assert result["model_retrained"] is True
    assert trainer.active_thresholds_path.exists()

    services = result["services"]
    assert "api-gateway" in services
    assert "clinical-service" in services
    # clinical-service has higher baseline latency than api-gateway
    assert services["clinical-service"]["latency_warn_ms"] > services["api-gateway"]["latency_warn_ms"]
    assert (models_dir / "isolation_forest.joblib").exists()
    assert (models_dir / "model_metadata.json").exists()


def test_decision_engine_hot_reloads_weekly_thresholds(tmp_path: Path) -> None:
    thresholds_file = tmp_path / "thresholds_active.json"
    thresholds_file.write_text(
        json.dumps(
            {
                "week": "2026_W51",
                "services": {
                    "api-gateway": {
                        "cpu_max": 75.0,
                        "memory_max": 80.0,
                        "latency_warn_ms": 90.0,
                        "daytime_latency_warn_ms": 90.0,
                        "offpeak_latency_warn_ms": 90.0,
                        "error_rate_max": 2.0,
                        "kafka_lag_max": 200.0,
                    }
                },
            }
        ),
        encoding="utf-8",
    )

    engine = DecisionEngine(thresholds_path=thresholds_file)
    # 120ms is below static 500ms, but ABOVE the adapted 90ms weekly threshold -> should NOT be suppressed!
    telemetry = ServiceTelemetry(
        service_name="api-gateway",
        cpu_usage=40.0,
        memory_usage=50.0,
        request_rate=100.0,
        latency_ms=120.0,
        error_rate=0.5,
        kafka_lag=0.0,
        has_data=True,
    )
    ml_result = {"anomaly": True, "anomaly_score": 0.72, "threshold": 0.55}
    decision = engine.evaluate(telemetry, ml_result)
    assert decision["action"] == "MONITOR"


def test_api_weekly_recalibrate_and_active_thresholds(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("ENABLE_WEEKLY_SCHEDULER", "false")
    store = TelemetryStore(db_path=tmp_path / "telemetry.db")
    _seed_weekly_samples(store, n_per_service=60)

    models_dir = tmp_path / "models"
    trainer = WeeklyThresholdTrainer(
        store=store,
        models_dir=models_dir,
        min_samples_per_service=20,
        min_retrain_samples=100,
    )
    # Prime initial model artifacts so InferenceRuntime.load() succeeds on startup
    trainer.recalibrate(days=7, retrain_model=True)

    runtime = InferenceRuntime(
        model_path=models_dir / "isolation_forest.joblib",
        metadata_path=models_dir / "model_metadata.json",
        preprocessing_path=models_dir / "preprocessing.joblib",
    )
    app = create_app(runtime=runtime, trainer=trainer)

    with TestClient(app) as client:
        resp = client.get("/thresholds/active")
        assert resp.status_code == 200
        assert "api-gateway" in resp.json()["services"]

        recal_resp = client.post("/recalibrate/weekly?days=7")
        assert recal_resp.status_code == 200
        assert recal_resp.json()["status"] == "completed"
        assert recal_resp.json()["model_retrained"] is True
