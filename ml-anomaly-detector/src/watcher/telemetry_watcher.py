"""
Self-Healing Microservices Architecture — Telemetry Watcher & Decision Engine.

Continuously observes live metrics from Prometheus, dispatches feature vectors to the
ML Isolation Forest Anomaly Detector, evaluates application-aware safety constraints,
and executes safe automated recoveries.
"""

from __future__ import annotations

import json
import logging
import os
import subprocess
import time
import urllib.parse
import urllib.request
from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from src.config import settings
from src.remediation.agent import RemediationAgent
from src.watcher.k8s_executor import KubernetesRecoveryExecutor
from src.watcher.telemetry_logger import TelemetryStore

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [Watcher] %(message)s"
)
logger = logging.getLogger("TelemetryWatcher")

PROMETHEUS_URL = os.getenv("PROMETHEUS_URL", "http://127.0.0.1:9090")
ML_DETECTOR_URL = os.getenv("ML_DETECTOR_URL", "http://127.0.0.1:8000")
POLL_INTERVAL_SECONDS = int(os.getenv("POLL_INTERVAL_SECONDS", "10"))
ENABLE_AUTO_HEAL = os.getenv("ENABLE_AUTO_HEAL", "true").lower() in ("true", "1", "yes")
ENABLE_TELEMETRY_LOGGING = os.getenv("ENABLE_TELEMETRY_LOGGING", "false").lower() in ("true", "1", "yes")
ENABLE_AI_REMEDIATION = os.getenv("ENABLE_AI_REMEDIATION", "false").lower() in ("true", "1", "yes")
REMEDIATION_COOLDOWN_SECONDS = int(os.getenv("REMEDIATION_COOLDOWN_SECONDS", "300"))
RECOVERY_BACKEND = os.getenv(
    "RECOVERY_BACKEND",
    "kubernetes" if os.getenv("KUBERNETES_SERVICE_HOST") else "docker",
).lower()
K8S_NAMESPACE = os.getenv("K8S_NAMESPACE", "medicore")

WATCHER_EVENTS: deque[Dict[str, Any]] = deque(maxlen=100)


def get_recent_watcher_events(limit: int = 50) -> List[Dict[str, Any]]:
    items = list(WATCHER_EVENTS)
    return list(reversed(items[-max(1, min(limit, 100)):]))

# Known services and their ports / instances in Prometheus
SERVICES_MAP = {
    "api-gateway": {"instance": "api-gateway:8080", "container": "api-gateway", "state_category": "STATELESS_AUTO_HEAL"},
    "identity-service": {"instance": "identity-service:8081", "container": "identity-service", "state_category": "STATELESS_AUTO_HEAL"},
    "patient-service": {"instance": "patient-service:8082", "container": "patient-service", "state_category": "STATEFUL_TRANSACTIONAL"},
    "doctor-service": {"instance": "doctor-service:8083", "container": "doctor-service", "state_category": "STATELESS_AUTO_HEAL"},
    "department-service": {"instance": "department-service:8084", "container": "department-service", "state_category": "STATELESS_AUTO_HEAL"},
    "appointment-service": {"instance": "appointment-service:8085", "container": "appointment-service", "state_category": "STATEFUL_TRANSACTIONAL"},
    "insurance-service": {"instance": "insurance-service:8086", "container": "insurance-service", "state_category": "STATEFUL_TRANSACTIONAL"},
    "admin-analytics-service": {"instance": "admin-analytics-service:8087", "container": "admin-analytics-service", "state_category": "STATELESS_AUTO_HEAL"},
    "clinical-service": {"instance": "clinical-service:8088", "container": "clinical-service", "state_category": "STATEFUL_TRANSACTIONAL"},
}

@dataclass
class ServiceTelemetry:
    service_name: str
    cpu_usage: float = 0.0
    memory_usage: float = 0.0
    request_rate: float = 0.0
    latency_ms: float = 0.0
    error_rate: float = 0.0
    kafka_lag: float = 0.0
    active_db_connections: int = 0
    in_flight_requests: int = 0
    has_data: bool = False


class PrometheusClient:
    def __init__(self, base_url: str):
        self.base_url = base_url.rstrip("/")

    def query_instant(self, query: str) -> List[Dict[str, Any]]:
        url = f"{self.base_url}/api/v1/query?query={urllib.parse.quote(query)}"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "MediCore-Watcher/1.0"})
            with urllib.request.urlopen(req, timeout=5) as response:
                payload = json.loads(response.read().decode("utf-8"))
                if payload.get("status") == "success" and "data" in payload:
                    return payload["data"].get("result", [])
        except Exception as exc:
            logger.debug("Prometheus query failed [%s]: %s", query, exc)
        return []


class AnomalyDetectorClient:
    def __init__(self, base_url: str):
        self.predict_url = f"{base_url.rstrip('/')}/predict"

    def predict(self, telemetry: ServiceTelemetry) -> Optional[Dict[str, Any]]:
        payload = {
            "service_name": telemetry.service_name,
            "cpu_usage": telemetry.cpu_usage,
            "memory_usage": telemetry.memory_usage,
            "request_rate": telemetry.request_rate,
            "latency_ms": telemetry.latency_ms,
            "error_rate": telemetry.error_rate,
            "kafka_lag": telemetry.kafka_lag,
        }
        data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            self.predict_url,
            data=data,
            headers={"Content-Type": "application/json"}
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as response:
                return json.loads(response.read().decode("utf-8"))
        except Exception as exc:
            logger.error("Failed to call ML Anomaly Detector: %s", exc)
            return None


class DecisionEngine:
    """
    Evaluates ML anomaly predictions with application-aware safety checks.
    Enforces consecutive anomaly thresholds, raw metrics guardrails, single-service recovery,
    global/per-service cooldowns, and recovery rate limits.
    """

    CONSECUTIVE_THRESHOLD = 3
    GLOBAL_COOLDOWN_PERIOD = 60.0
    SERVICE_COOLDOWN_PERIOD = 180.0
    MAX_RECOVERIES_PER_WINDOW = 2
    RECOVERY_WINDOW_SECONDS = 600.0

    # Normal bounds guardrail: if raw metrics are all normal, suppress recovery
    HEALTHY_CPU_MAX = 75.0
    HEALTHY_MEM_MAX = 80.0
    HEALTHY_LATENCY_MAX = 500.0
    HEALTHY_ERROR_MAX = 5.0
    HEALTHY_KAFKA_LAG_MAX = 1000.0

    def __init__(self, thresholds_path: str | Path | None = None):
        self.consecutive_anomalies: Dict[str, int] = {svc: 0 for svc in SERVICES_MAP}
        self.last_recovery_time: Dict[str, float] = {svc: 0.0 for svc in SERVICES_MAP}
        self.global_last_recovery_time: float = 0.0
        self.recovery_history: Dict[str, deque[float]] = defaultdict(lambda: deque(maxlen=20))
        self.thresholds_path = (
            Path(thresholds_path)
            if thresholds_path is not None
            else Path(settings.models_dir) / "thresholds_active.json"
        )
        self._thresholds_mtime: float = 0.0
        self._service_profiles: Dict[str, Dict[str, Any]] = {}
        self._refresh_thresholds()

    def _refresh_thresholds(self) -> None:
        """Hot-reload weekly adaptive thresholds whenever thresholds_active.json changes."""
        if not self.thresholds_path.exists():
            return
        try:
            mtime = self.thresholds_path.stat().st_mtime
            if mtime != self._thresholds_mtime:
                with open(self.thresholds_path, "r", encoding="utf-8") as fh:
                    payload = json.load(fh)
                self._service_profiles = payload.get("services", {}) or {}
                self._thresholds_mtime = mtime
                logger.info(
                    "[THRESHOLDS_RELOADED] week=%s services=%d",
                    payload.get("week", "unknown"),
                    len(self._service_profiles),
                )
        except Exception as exc:
            logger.warning("Failed to reload weekly thresholds from %s: %s", self.thresholds_path, exc)

    def _service_bounds(self, svc: str) -> tuple[float, float, float, float, float]:
        """Return (cpu_max, mem_max, latency_max, error_max, kafka_lag_max) for a service."""
        self._refresh_thresholds()
        profile = self._service_profiles.get(svc)
        if not profile:
            return (
                self.HEALTHY_CPU_MAX,
                self.HEALTHY_MEM_MAX,
                self.HEALTHY_LATENCY_MAX,
                self.HEALTHY_ERROR_MAX,
                self.HEALTHY_KAFKA_LAG_MAX,
            )

        hour = datetime.now(timezone.utc).hour
        is_daytime = 8 <= hour < 20
        latency_max = float(
            profile.get("daytime_latency_warn_ms" if is_daytime else "offpeak_latency_warn_ms")
            or profile.get("latency_warn_ms", self.HEALTHY_LATENCY_MAX)
        )
        return (
            float(profile.get("cpu_max", self.HEALTHY_CPU_MAX)),
            float(profile.get("memory_max", self.HEALTHY_MEM_MAX)),
            latency_max,
            float(profile.get("error_rate_max", self.HEALTHY_ERROR_MAX)),
            float(profile.get("kafka_lag_max", self.HEALTHY_KAFKA_LAG_MAX)),
        )

    def evaluate(self, telemetry: ServiceTelemetry, ml_result: Dict[str, Any]) -> Dict[str, Any]:
        svc = telemetry.service_name
        is_anomaly = bool(ml_result.get("anomaly", False))
        score = float(ml_result.get("anomaly_score", 0.0))
        threshold = float(ml_result.get("threshold", 0.4845))

        if not is_anomaly:
            self.consecutive_anomalies[svc] = 0
            return {"action": "NONE", "reason": "Telemetry within normal distribution"}

        self.consecutive_anomalies[svc] = self.consecutive_anomalies.get(svc, 0) + 1
        consecutive = self.consecutive_anomalies[svc]
        now = time.time()

        # Guardrail: Check whether raw metrics are within weekly adaptive service bounds
        cpu_max, mem_max, lat_max, err_max, lag_max = self._service_bounds(svc)
        if (
            telemetry.cpu_usage < cpu_max
            and telemetry.memory_usage < mem_max
            and telemetry.latency_ms < lat_max
            and telemetry.error_rate < err_max
            and telemetry.kafka_lag < lag_max
        ):
            return {
                "action": "SUPPRESSED_HEALTHY_BOUNDS",
                "reason": (
                    f"Raw metrics within adaptive bounds "
                    f"(CPU={telemetry.cpu_usage:.1f}%<{cpu_max:.1f}%, Mem={telemetry.memory_usage:.1f}%<{mem_max:.1f}%, "
                    f"Lat={telemetry.latency_ms:.1f}ms<{lat_max:.1f}ms); "
                    f"recovery suppressed despite anomaly score={score:.3f} > {threshold:.3f}"
                ),
            }

        # Rule 1: Require at least 3 consecutive anomalous readings before AUTO_RECOVER
        if consecutive < self.CONSECUTIVE_THRESHOLD:
            return {
                "action": "MONITOR",
                "reason": (
                    f"Anomaly detected (score={score:.3f} > {threshold:.3f}), "
                    f"awaiting confirmation cycle ({consecutive}/{self.CONSECUTIVE_THRESHOLD})"
                ),
            }

        # Rule 2: Cap the number of recoveries per service per time window
        recent_recoveries = [
            t for t in self.recovery_history[svc]
            if now - t <= self.RECOVERY_WINDOW_SECONDS
        ]
        if len(recent_recoveries) >= self.MAX_RECOVERIES_PER_WINDOW:
            logger.warning(
                "[RECOVERY_CAP_HIT] service=%s reached recovery cap (%d in %ds window); manual intervention required",
                svc, self.MAX_RECOVERIES_PER_WINDOW, int(self.RECOVERY_WINDOW_SECONDS)
            )
            return {
                "action": "CAP_REACHED",
                "reason": f"Service reached maximum recoveries ({self.MAX_RECOVERIES_PER_WINDOW} in {int(self.RECOVERY_WINDOW_SECONDS)}s window)",
            }

        # Rule 3: Recover only one service at a time (global cooldown)
        time_since_global_recovery = now - self.global_last_recovery_time
        if time_since_global_recovery < self.GLOBAL_COOLDOWN_PERIOD:
            remaining = int(self.GLOBAL_COOLDOWN_PERIOD - time_since_global_recovery)
            return {
                "action": "GLOBAL_COOLDOWN",
                "reason": f"Global recovery cooldown active ({remaining}s remaining); single-service recovery in progress",
            }

        # Rule 4: Per-service cooldown
        time_since_service_recovery = now - self.last_recovery_time.get(svc, 0.0)
        if time_since_service_recovery < self.SERVICE_COOLDOWN_PERIOD:
            remaining = int(self.SERVICE_COOLDOWN_PERIOD - time_since_service_recovery)
            return {
                "action": "COOLDOWN",
                "reason": f"Service is in healing cooldown ({remaining}s remaining)",
            }

        # Step 1: Diagnose Root Cause Pattern
        diagnosis = self._diagnose_anomaly(telemetry)

        # Step 2: Application-Aware State Check (Mid-transaction write protection)
        state_category = SERVICES_MAP.get(svc, {}).get("state_category", "STATEFUL_TRANSACTIONAL")
        has_active_writes = telemetry.active_db_connections > 0 or telemetry.in_flight_requests > 0

        if state_category == "STATEFUL_TRANSACTIONAL" and has_active_writes:
            logger.warning(
                "[ESCALATION] CRITICAL: Anomaly detected on %s, but service is MID-TRANSACTION "
                "(Active DB Conns=%d, In-Flight=%d). Restart deferred.",
                svc, telemetry.active_db_connections, telemetry.in_flight_requests
            )
            return {
                "action": "HUMAN_ESCALATION",
                "diagnosis": diagnosis,
                "reason": f"Active in-flight state detected ({telemetry.active_db_connections} DB conns); restart deferred",
            }

        # Mark recovery timestamp in state tracking
        self.last_recovery_time[svc] = now
        self.global_last_recovery_time = now
        self.recovery_history[svc].append(now)
        self.consecutive_anomalies[svc] = 0

        return {
            "action": "AUTO_RECOVER",
            "diagnosis": diagnosis,
            "container": SERVICES_MAP.get(svc, {}).get("container", svc),
            "reason": f"Confirmed anomaly (score={score:.3f}); verified safe state (0 active writes)",
        }

    def _diagnose_anomaly(self, t: ServiceTelemetry) -> str:
        if t.memory_usage > 90.0 and t.latency_ms > 800.0:
            return "MEMORY_PRESSURE_AND_LATENCY_DEGRADATION"
        if t.cpu_usage > 90.0:
            return "CPU_SATURATION_SPIKE"
        if t.error_rate > 15.0:
            return "HTTP_5XX_ERROR_BURST"
        if t.kafka_lag > 1000.0:
            return "KAFKA_CONSUMER_LAG_ACCUMULATION"
        return "MULTIVARIATE_DISTRIBUTION_DRIFT"


class RecoveryExecutor:
    """Executes safe container/Pod recycling or scaling (Docker or Kubernetes)."""

    @staticmethod
    def execute_restart(container_name: str, backend: str | None = None) -> bool:
        selected_backend = (backend or RECOVERY_BACKEND).lower()
        if selected_backend == "kubernetes":
            logger.info("[Recovery Executor] Using Kubernetes backend for %s (ns=%s)", container_name, K8S_NAMESPACE)
            return KubernetesRecoveryExecutor(namespace=K8S_NAMESPACE).restart_service(container_name)

        logger.info("[Recovery Executor] Initiating automated Docker recovery for container: %s", container_name)
        try:
            res = subprocess.run(["docker", "restart", container_name], capture_output=True, text=True, timeout=30)
            if res.returncode == 0:
                logger.info("[Recovery Executor] Successfully recycled container: %s", container_name)
                return True
            else:
                logger.error("[Recovery Executor] Failed to restart container %s: %s", container_name, res.stderr)
        except Exception as exc:
            logger.error("[Recovery Executor] Error restarting container %s: %s", container_name, exc)
        return False


class TelemetryWatcher:
    WARMUP_PERIOD_SECONDS = 45.0

    def __init__(self, telemetry_store: TelemetryStore | None = None):
        self.prom = PrometheusClient(PROMETHEUS_URL)
        self.detector = AnomalyDetectorClient(ML_DETECTOR_URL)
        self.decision_engine = DecisionEngine()
        self.telemetry_store = telemetry_store or TelemetryStore()
        self.last_recycle_time: Dict[str, float] = {}

    def fetch_all_telemetry(self) -> Dict[str, ServiceTelemetry]:
        telemetry: Dict[str, ServiceTelemetry] = {
            svc: ServiceTelemetry(service_name=svc) for svc in SERVICES_MAP
        }
        seen_metrics: Dict[str, set[str]] = defaultdict(set)

        # 1. CPU Usage
        for r in self.prom.query_instant("system_cpu_usage * 100"):
            inst = r.get("metric", {}).get("instance", "")
            for svc, cfg in SERVICES_MAP.items():
                if cfg["instance"] in inst:
                    val = float(r["value"][1])
                    telemetry[svc].cpu_usage = val
                    seen_metrics[svc].add("cpu")

        # 2. Heap Memory Usage %
        mem_q = '(sum(jvm_memory_used_bytes{area="heap"}) by (instance) / sum(jvm_memory_max_bytes{area="heap"}) by (instance)) * 100'
        for r in self.prom.query_instant(mem_q):
            inst = r.get("metric", {}).get("instance", "")
            for svc, cfg in SERVICES_MAP.items():
                if cfg["instance"] in inst:
                    val = float(r["value"][1])
                    telemetry[svc].memory_usage = val
                    seen_metrics[svc].add("memory")

        # 3. Request Rate
        for r in self.prom.query_instant('sum(rate(http_server_requests_seconds_count[1m])) by (instance)'):
            inst = r.get("metric", {}).get("instance", "")
            for svc, cfg in SERVICES_MAP.items():
                if cfg["instance"] in inst:
                    telemetry[svc].request_rate = float(r["value"][1])

        # 4. Latency (ms)
        lat_q = '(sum(rate(http_server_requests_seconds_sum[1m])) by (instance) / sum(rate(http_server_requests_seconds_count[1m])) by (instance)) * 1000'
        for r in self.prom.query_instant(lat_q):
            inst = r.get("metric", {}).get("instance", "")
            for svc, cfg in SERVICES_MAP.items():
                if cfg["instance"] in inst:
                    telemetry[svc].latency_ms = float(r["value"][1])

        # 5. Error Rate
        err_q = '(sum(rate(http_server_requests_seconds_count{status=~"5.."}[1m])) by (instance) / sum(rate(http_server_requests_seconds_count[1m])) by (instance)) * 100'
        for r in self.prom.query_instant(err_q):
            inst = r.get("metric", {}).get("instance", "")
            for svc, cfg in SERVICES_MAP.items():
                if cfg["instance"] in inst:
                    telemetry[svc].error_rate = float(r["value"][1])

        # 6. Kafka Lag
        for r in self.prom.query_instant('sum(kafka_consumer_fetch_manager_records_lag) by (instance)'):
            inst = r.get("metric", {}).get("instance", "")
            for svc, cfg in SERVICES_MAP.items():
                if cfg["instance"] in inst:
                    telemetry[svc].kafka_lag = float(r["value"][1])

        # 7. HikariCP Active Connections (In-Flight Safety Guard)
        for r in self.prom.query_instant('hikaricp_connections_active'):
            inst = r.get("metric", {}).get("instance", "")
            for svc, cfg in SERVICES_MAP.items():
                if cfg["instance"] in inst:
                    telemetry[svc].active_db_connections = int(float(r["value"][1]))

        # Validate real data availability:
        # If CPU and memory metrics were not queried, or both are 0.0, mark has_data = False
        for svc, t in telemetry.items():
            has_essential = "cpu" in seen_metrics[svc] and "memory" in seen_metrics[svc]
            non_zero = (t.cpu_usage > 0.0 or t.memory_usage > 0.0)
            t.has_data = bool(has_essential and non_zero)

        return telemetry

    def run_cycle(self):
        now = time.time()
        telemetry_map = self.fetch_all_telemetry()

        for svc, t in telemetry_map.items():
            # Check warm-up period
            last_recycled = self.last_recycle_time.get(svc, 0.0)
            if now - last_recycled < self.WARMUP_PERIOD_SECONDS:
                remaining = int(self.WARMUP_PERIOD_SECONDS - (now - last_recycled))
                logger.info(
                    "[WARMUP] service=%s warming up (%ds remaining); skipping scoring",
                    svc, remaining
                )
                continue

            # Check missing data or zeros
            if not t.has_data:
                logger.info(
                    "[NO_DATA] service=%s stats unavailable or zero (CPU=%.1f%% Mem=%.1f%%); skipping scoring",
                    svc, t.cpu_usage, t.memory_usage
                )
                continue

            result = self.detector.predict(t)
            if not result:
                continue

            # Persist observation to rolling 7-day telemetry store when full-system logging is enabled
            if ENABLE_TELEMETRY_LOGGING:
                try:
                    self.telemetry_store.record(
                        {
                            "service_name": t.service_name,
                            "cpu_usage": t.cpu_usage,
                            "memory_usage": t.memory_usage,
                            "request_rate": t.request_rate,
                            "latency_ms": t.latency_ms,
                            "error_rate": t.error_rate,
                            "kafka_lag": t.kafka_lag,
                            "active_db_connections": t.active_db_connections,
                            "in_flight_requests": t.in_flight_requests,
                        },
                        is_healthy=not bool(result.get("anomaly", False)),
                        recorded_at=now,
                    )
                except Exception as exc:
                    logger.debug("Failed to log telemetry sample for %s: %s", svc, exc)

            decision = self.decision_engine.evaluate(t, result)
            score = float(result.get("anomaly_score", 0.0))
            threshold = float(result.get("threshold", 0.4845))
            action = decision.get("action", "NONE")
            reason = decision.get("reason", "")

            # Consistent clean log line
            logger.info(
                "[%s] service=%s score=%.3f threshold=%.3f | cpu=%.1f%% mem=%.1f%% lat=%.1fms | reason=%s",
                action, svc, score, threshold, t.cpu_usage, t.memory_usage, t.latency_ms, reason
            )
            WATCHER_EVENTS.append(
                {
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "service_name": svc,
                    "action": action,
                    "score": round(score, 4),
                    "threshold": round(threshold, 4),
                    "cpu_usage": round(t.cpu_usage, 2),
                    "memory_usage": round(t.memory_usage, 2),
                    "latency_ms": round(t.latency_ms, 2),
                    "error_rate": round(t.error_rate, 4),
                    "active_db_connections": t.active_db_connections,
                    "in_flight_requests": t.in_flight_requests,
                    "reason": reason,
                }
            )

            state_cat = SERVICES_MAP.get(svc, {}).get("state_category", "STATEFUL_TRANSACTIONAL")
            should_run_ai = (
                action in ("HUMAN_ESCALATION", "ESCALATE", "ALERT_ONLY", "ESCALATE_TO_HUMAN", "CAP_REACHED")
                or (action == "AUTO_RECOVER" and (t.error_rate > 5.0 or state_cat == "STATEFUL_TRANSACTIONAL"))
            )

            if action == "AUTO_RECOVER" and ENABLE_AUTO_HEAL:
                container = decision.get("container", svc)
                recycled = RecoveryExecutor.execute_restart(container)
                if recycled:
                    self.last_recycle_time[svc] = time.time()

            if should_run_ai and ENABLE_AI_REMEDIATION:
                last_rem = getattr(self, "_last_remediation_time", {}).get(svc, 0.0)
                if now - last_rem >= REMEDIATION_COOLDOWN_SECONDS:
                    if not hasattr(self, "_last_remediation_time"):
                        self._last_remediation_time = {}
                    if not hasattr(self, "_remediation_agent"):
                        self._remediation_agent = RemediationAgent()
                    self._last_remediation_time[svc] = now
                    try:
                        draft = self._remediation_agent.handle_incident(
                            service_name=svc,
                            state_category=state_cat,
                            reason=reason,
                            telemetry={
                                "cpu_usage": t.cpu_usage,
                                "memory_usage": t.memory_usage,
                                "latency_ms": t.latency_ms,
                                "error_rate": t.error_rate,
                                "active_db_connections": t.active_db_connections,
                                "in_flight_requests": t.in_flight_requests,
                            },
                        )
                        logger.info(
                            "[AI_REMEDIATION] service=%s incident_id=%s status=%s risk=%s",
                            svc,
                            draft.get("incident_id"),
                            draft.get("status"),
                            draft.get("diagnosis", {}).get("risk_level"),
                        )
                    except Exception as exc:
                        logger.warning("AI remediation failed for %s: %s", svc, exc)

    def start(self):
        logger.info("MediCore Telemetry Watcher Started. Polling Prometheus every %ds...", POLL_INTERVAL_SECONDS)
        logger.info("  Prometheus Target: %s", PROMETHEUS_URL)
        logger.info("  ML Detector Target: %s", ML_DETECTOR_URL)
        logger.info("  Auto-Healing Enabled: %s", ENABLE_AUTO_HEAL)
        while True:
            try:
                self.run_cycle()
            except Exception as exc:
                logger.error("Error in watcher cycle: %s", exc)
            time.sleep(POLL_INTERVAL_SECONDS)


if __name__ == "__main__":
    watcher = TelemetryWatcher()
    watcher.start()
