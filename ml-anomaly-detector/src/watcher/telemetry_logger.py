"""Rolling 7-day telemetry logger backed by SQLite for weekly threshold retraining."""

from __future__ import annotations

import os
import sqlite3
import time
from pathlib import Path
from typing import Any

import pandas as pd

from src.config import settings


class TelemetryStore:
    """Persist live service telemetry samples for rolling weekly threshold calibration."""

    def __init__(
        self,
        db_path: str | Path | None = None,
        retention_days: int = 14,
    ) -> None:
        default_db = settings.data_dir / "telemetry_history.db"
        self.db_path = Path(db_path) if db_path is not None else Path(os.getenv("TELEMETRY_DB_PATH", str(default_db)))
        self.retention_days = int(retention_days)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(str(self.db_path), timeout=10.0)

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS telemetry_samples (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    recorded_at REAL NOT NULL,
                    service_name TEXT NOT NULL,
                    cpu_usage REAL NOT NULL,
                    memory_usage REAL NOT NULL,
                    request_rate REAL NOT NULL,
                    latency_ms REAL NOT NULL,
                    error_rate REAL NOT NULL,
                    kafka_lag REAL NOT NULL,
                    active_db_connections INTEGER NOT NULL DEFAULT 0,
                    in_flight_requests INTEGER NOT NULL DEFAULT 0,
                    is_healthy INTEGER NOT NULL DEFAULT 1
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_telemetry_service_time
                ON telemetry_samples (service_name, recorded_at DESC)
                """
            )
            conn.commit()

    def record(
        self,
        sample: dict[str, Any],
        is_healthy: bool = True,
        recorded_at: float | None = None,
    ) -> None:
        """Insert a single telemetry observation and prune expired history."""
        ts = float(recorded_at if recorded_at is not None else time.time())
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO telemetry_samples (
                    recorded_at, service_name, cpu_usage, memory_usage,
                    request_rate, latency_ms, error_rate, kafka_lag,
                    active_db_connections, in_flight_requests, is_healthy
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    ts,
                    str(sample["service_name"]).strip(),
                    float(sample.get("cpu_usage", 0.0)),
                    float(sample.get("memory_usage", 0.0)),
                    float(sample.get("request_rate", 0.0)),
                    float(sample.get("latency_ms", 0.0)),
                    float(sample.get("error_rate", 0.0)),
                    float(sample.get("kafka_lag", 0.0)),
                    int(sample.get("active_db_connections", 0)),
                    int(sample.get("in_flight_requests", 0)),
                    1 if is_healthy else 0,
                ),
            )
            cutoff = ts - (self.retention_days * 86400.0)
            conn.execute("DELETE FROM telemetry_samples WHERE recorded_at < ?", (cutoff,))
            conn.commit()

    def record_many(self, rows: list[dict[str, Any]]) -> None:
        """Bulk insert telemetry observations (used by batch ingestion and tests)."""
        if not rows:
            return
        with self._connect() as conn:
            conn.executemany(
                """
                INSERT INTO telemetry_samples (
                    recorded_at, service_name, cpu_usage, memory_usage,
                    request_rate, latency_ms, error_rate, kafka_lag,
                    active_db_connections, in_flight_requests, is_healthy
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        float(r.get("recorded_at", time.time())),
                        str(r["service_name"]).strip(),
                        float(r.get("cpu_usage", 0.0)),
                        float(r.get("memory_usage", 0.0)),
                        float(r.get("request_rate", 0.0)),
                        float(r.get("latency_ms", 0.0)),
                        float(r.get("error_rate", 0.0)),
                        float(r.get("kafka_lag", 0.0)),
                        int(r.get("active_db_connections", 0)),
                        int(r.get("in_flight_requests", 0)),
                        1 if r.get("is_healthy", True) else 0,
                    )
                    for r in rows
                ],
            )
            conn.commit()

    def fetch_window(self, days: int = 7, healthy_only: bool = True) -> pd.DataFrame:
        """Return telemetry samples from the trailing N days as a DataFrame."""
        cutoff = time.time() - (days * 86400.0)
        query = (
            "SELECT recorded_at, service_name, cpu_usage, memory_usage, request_rate, "
            "latency_ms, error_rate, kafka_lag, active_db_connections, in_flight_requests, is_healthy "
            "FROM telemetry_samples WHERE recorded_at >= ?"
        )
        if healthy_only:
            query += " AND is_healthy = 1"
        query += " ORDER BY service_name ASC, recorded_at ASC"

        with self._connect() as conn:
            df = pd.read_sql_query(query, conn, params=(cutoff,))

        if not df.empty:
            df["timestamp"] = pd.to_datetime(df["recorded_at"], unit="s", utc=True)
        return df
