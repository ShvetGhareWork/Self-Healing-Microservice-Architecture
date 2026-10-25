"""
Unit tests for the Telemetry Watcher Decision Engine and Recovery Rules.
"""

import time
from unittest.mock import MagicMock

import pytest

from src.watcher.telemetry_watcher import (
    DecisionEngine,
    ServiceTelemetry,
    TelemetryWatcher,
)


def test_missing_data_handling():
    """Verify missing data, empty stats, or 0.0 values right after restart are skipped."""
    watcher = TelemetryWatcher()
    watcher.detector.predict = MagicMock()

    # Simulate empty/zero telemetry
    no_data_telemetry = ServiceTelemetry(
        service_name="identity-service",
        cpu_usage=0.0,
        memory_usage=0.0,
        has_data=False,
    )
    watcher.fetch_all_telemetry = MagicMock(return_value={"identity-service": no_data_telemetry})

    watcher.run_cycle()

    # Predict must not be called when data is missing
    watcher.detector.predict.assert_not_called()


def test_warmup_period_skips_scoring():
    """Verify that a service undergoing warmup after recycle is skipped."""
    watcher = TelemetryWatcher()
    watcher.detector.predict = MagicMock()
    watcher.last_recycle_time["doctor-service"] = time.time()  # just recycled

    valid_telemetry = ServiceTelemetry(
        service_name="doctor-service",
        cpu_usage=2.5,
        memory_usage=5.0,
        has_data=True,
    )
    watcher.fetch_all_telemetry = MagicMock(return_value={"doctor-service": valid_telemetry})

    watcher.run_cycle()

    # Predict must not be called during warm-up
    watcher.detector.predict.assert_not_called()


def test_consecutive_readings_rule():
    """Verify that at least 3 consecutive anomalous readings are required before AUTO_RECOVER."""
    engine = DecisionEngine()
    degraded = ServiceTelemetry(
        service_name="api-gateway",
        cpu_usage=92.0,
        memory_usage=85.0,
        latency_ms=850.0,
        has_data=True,
    )
    ml_anomaly = {
        "anomaly": True,
        "anomaly_score": 0.720,
        "threshold": 0.485,
    }

    # Reading 1: Should monitor (1/3)
    dec1 = engine.evaluate(degraded, ml_anomaly)
    assert dec1["action"] == "MONITOR"
    assert "awaiting confirmation cycle (1/3)" in dec1["reason"]

    # Reading 2: Should monitor (2/3)
    dec2 = engine.evaluate(degraded, ml_anomaly)
    assert dec2["action"] == "MONITOR"
    assert "awaiting confirmation cycle (2/3)" in dec2["reason"]

    # Reading 3: 3 consecutive readings reached -> triggers AUTO_RECOVER
    dec3 = engine.evaluate(degraded, ml_anomaly)
    assert dec3["action"] == "AUTO_RECOVER"
    assert dec3["container"] == "api-gateway"


def test_one_at_a_time_recovery_rule():
    """Verify that only one service recovers at a time via global cooldown."""
    engine = DecisionEngine()
    svc1 = ServiceTelemetry(
        service_name="identity-service",
        cpu_usage=95.0,
        memory_usage=90.0,
        latency_ms=900.0,
        has_data=True,
    )
    svc2 = ServiceTelemetry(
        service_name="doctor-service",
        cpu_usage=91.0,
        memory_usage=88.0,
        latency_ms=750.0,
        has_data=True,
    )
    ml_anomaly = {
        "anomaly": True,
        "anomaly_score": 0.750,
        "threshold": 0.485,
    }

    # Satisfy 3 consecutive readings for svc1
    engine.evaluate(svc1, ml_anomaly)
    engine.evaluate(svc1, ml_anomaly)
    dec1 = engine.evaluate(svc1, ml_anomaly)
    assert dec1["action"] == "AUTO_RECOVER"

    # Satisfy 3 consecutive readings for svc2
    engine.evaluate(svc2, ml_anomaly)
    engine.evaluate(svc2, ml_anomaly)
    dec2 = engine.evaluate(svc2, ml_anomaly)

    # Must be blocked by global cooldown to prevent concurrent restart storms
    assert dec2["action"] == "GLOBAL_COOLDOWN"
    assert "Global recovery cooldown active" in dec2["reason"]


def test_healthy_sample_replay_no_recovery():
    """
    Replay the exact telemetry reported in the user logs:
    doctor-service: score=0.606, threshold=0.485, CPU=1.8%, Mem=3.0%, Lat=4.9ms
    Assert that NO recovery is triggered due to the raw metrics guardrail.
    """
    engine = DecisionEngine()
    healthy_telemetry = ServiceTelemetry(
        service_name="doctor-service",
        cpu_usage=1.8,
        memory_usage=3.0,
        latency_ms=4.9,
        error_rate=0.0,
        kafka_lag=0.0,
        has_data=True,
    )
    # Even if ML anomaly score is higher than threshold:
    ml_result = {
        "anomaly": True,
        "anomaly_score": 0.606,
        "threshold": 0.485,
    }

    # Run multiple cycles to ensure it never recovers
    for _ in range(5):
        decision = engine.evaluate(healthy_telemetry, ml_result)
        assert decision["action"] == "SUPPRESSED_HEALTHY_BOUNDS"
        assert decision["action"] != "AUTO_RECOVER"
        assert "Raw metrics within normal bounds" in decision["reason"]


def test_recovery_cap_per_window():
    """Verify that recovery cap per service per time window prevents infinite recycle loops."""
    engine = DecisionEngine()
    degraded = ServiceTelemetry(
        service_name="api-gateway",
        cpu_usage=95.0,
        memory_usage=90.0,
        latency_ms=900.0,
        has_data=True,
    )
    ml_anomaly = {"anomaly": True, "anomaly_score": 0.750, "threshold": 0.485}

    # Recovery 1
    engine.evaluate(degraded, ml_anomaly)
    engine.evaluate(degraded, ml_anomaly)
    assert engine.evaluate(degraded, ml_anomaly)["action"] == "AUTO_RECOVER"

    # Reset cooldowns for testing next recovery
    engine.global_last_recovery_time = 0.0
    engine.last_recovery_time["api-gateway"] = 0.0

    # Recovery 2
    engine.evaluate(degraded, ml_anomaly)
    engine.evaluate(degraded, ml_anomaly)
    assert engine.evaluate(degraded, ml_anomaly)["action"] == "AUTO_RECOVER"

    # Reset cooldowns for testing 3rd attempt
    engine.global_last_recovery_time = 0.0
    engine.last_recovery_time["api-gateway"] = 0.0

    # Recovery 3 attempt: Cap should be hit (max 2 per window)
    engine.evaluate(degraded, ml_anomaly)
    engine.evaluate(degraded, ml_anomaly)
    dec3 = engine.evaluate(degraded, ml_anomaly)
    assert dec3["action"] == "CAP_REACHED"
    assert "maximum recoveries" in dec3["reason"]
