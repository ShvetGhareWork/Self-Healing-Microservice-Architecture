"""Weekly adaptive threshold calculation and Isolation Forest retraining."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

from src.config import settings
from src.watcher.telemetry_logger import TelemetryStore

logger = logging.getLogger(__name__)


def _build_rolling_features(df: pd.DataFrame, feature_columns: list[str]) -> pd.DataFrame:
    """Build 5-step rolling features per service matching InferenceRuntime._build_feature_vector."""
    frames: list[pd.DataFrame] = []
    for _, group in df.groupby("service_name", sort=False):
        g = group.sort_values("recorded_at").reset_index(drop=True)
        feat_dict: dict[str, pd.Series] = {}
        for metric in settings.feature_columns:
            series = g[metric].astype(float)
            shifted = series.shift(1).fillna(series)
            rolling_mean = series.shift(1).rolling(window=5, min_periods=1).mean().fillna(series)
            rolling_std = series.shift(1).rolling(window=5, min_periods=2).std(ddof=0).fillna(0.0)

            feat_dict[metric] = series
            feat_dict[f"{metric}_lag_1"] = shifted
            feat_dict[f"{metric}_diff_1"] = series - shifted
            feat_dict[f"{metric}_rolling_mean_5"] = rolling_mean
            feat_dict[f"{metric}_rolling_std_5"] = rolling_std
        frames.append(pd.DataFrame(feat_dict))

    combined = pd.concat(frames, ignore_index=True)
    for col in feature_columns:
        if col not in combined.columns:
            combined[col] = 0.0
    return combined[feature_columns]


class WeeklyThresholdTrainer:
    """Compute versatile weekly per-service thresholds and retrain Isolation Forest."""

    def __init__(
        self,
        store: TelemetryStore | None = None,
        models_dir: str | Path | None = None,
        min_samples_per_service: int = 20,
        min_retrain_samples: int = 100,
    ) -> None:
        self.store = store or TelemetryStore()
        self.models_dir = Path(models_dir) if models_dir is not None else Path(settings.models_dir)
        self.models_dir.mkdir(parents=True, exist_ok=True)
        self.min_samples_per_service = int(min_samples_per_service)
        self.min_retrain_samples = int(min_retrain_samples)

    @property
    def active_thresholds_path(self) -> Path:
        return self.models_dir / "thresholds_active.json"

    def _compute_service_profile(self, svc_df: pd.DataFrame) -> dict[str, Any]:
        lat = svc_df["latency_ms"].astype(float)
        rps = svc_df["request_rate"].astype(float)
        cpu = svc_df["cpu_usage"].astype(float)
        mem = svc_df["memory_usage"].astype(float)
        err = svc_df["error_rate"].astype(float)
        lag = svc_df["kafka_lag"].astype(float)

        lat_p50 = float(np.percentile(lat, 50))
        lat_p95 = float(np.percentile(lat, 95))
        lat_p99 = float(np.percentile(lat, 99))
        lat_mean = float(lat.mean())
        lat_std = float(lat.std(ddof=0)) if len(lat) > 1 else 0.0

        rps_q1 = float(np.percentile(rps, 25))
        rps_q3 = float(np.percentile(rps, 75))
        rps_iqr = rps_q3 - rps_q1
        rps_p99 = float(np.percentile(rps, 99))

        profile: dict[str, Any] = {
            "sample_count": int(len(svc_df)),
            "latency_p50_ms": round(lat_p50, 2),
            "latency_p95_ms": round(lat_p95, 2),
            "latency_p99_ms": round(lat_p99, 2),
            "latency_warn_ms": round(max(50.0, lat_p95 * 1.25, lat_mean + 2.0 * lat_std), 2),
            "latency_crit_ms": round(max(100.0, lat_p99 * 1.40, lat_mean + 3.0 * lat_std), 2),
            "request_rate_p95": round(float(np.percentile(rps, 95)), 2),
            "request_rate_max": round(max(10.0, rps_p99 * 1.35, rps_q3 + 1.5 * rps_iqr), 2),
            "cpu_max": round(min(95.0, max(75.0, float(np.percentile(cpu, 95)) * 1.15)), 2),
            "memory_max": round(min(95.0, max(80.0, float(np.percentile(mem, 95)) * 1.10)), 2),
            "error_rate_max": round(max(1.0, float(np.percentile(err, 95)) * 1.50), 2),
            "kafka_lag_max": round(max(100.0, float(np.percentile(lag, 95)) * 1.50), 2),
        }

        if "timestamp" in svc_df.columns:
            hours = pd.to_datetime(svc_df["timestamp"], utc=True).dt.hour
            daytime = svc_df[(hours >= 8) & (hours < 20)]["latency_ms"].astype(float)
            offpeak = svc_df[(hours < 8) | (hours >= 20)]["latency_ms"].astype(float)
            if len(daytime) >= 5:
                profile["daytime_latency_warn_ms"] = round(
                    max(50.0, float(np.percentile(daytime, 95)) * 1.25), 2
                )
            if len(offpeak) >= 5:
                profile["offpeak_latency_warn_ms"] = round(
                    max(50.0, float(np.percentile(offpeak, 95)) * 1.25), 2
                )

        return profile

    def recalibrate(
        self,
        days: int = 7,
        df: pd.DataFrame | None = None,
        retrain_model: bool = True,
    ) -> dict[str, Any]:
        """Recompute weekly per-service thresholds and optionally retrain Isolation Forest."""
        data = df if df is not None else self.store.fetch_window(days=days, healthy_only=True)
        now = datetime.now(timezone.utc)
        iso_year, iso_week, _ = now.isocalendar()
        week_tag = f"{iso_year}_W{iso_week:02d}"

        if data.empty:
            logger.warning("Weekly recalibration skipped: no healthy telemetry samples in last %d days.", days)
            return {
                "status": "skipped",
                "reason": "no_telemetry_samples",
                "week": week_tag,
                "services": {},
            }

        services_profile: dict[str, Any] = {}
        for service_name, svc_df in data.groupby("service_name"):
            if len(svc_df) < self.min_samples_per_service:
                continue
            services_profile[str(service_name)] = self._compute_service_profile(svc_df)

        model_retrained = False
        new_ml_threshold: float | None = None
        new_model_version = f"isolation-forest-weekly-{week_tag}"

        if retrain_model and len(data) >= self.min_retrain_samples:
            metadata_path = self.models_dir / "model_metadata.json"
            preprocessing_path = self.models_dir / "preprocessing.joblib"
            model_path = self.models_dir / "isolation_forest.joblib"

            if preprocessing_path.exists():
                feature_columns = list(joblib.load(preprocessing_path))
            elif metadata_path.exists():
                with open(metadata_path, "r", encoding="utf-8") as fh:
                    feature_columns = list(json.load(fh).get("feature_columns", []))
            else:
                feature_columns = []
                for m in settings.feature_columns:
                    feature_columns.extend([
                        m,
                        f"{m}_lag_1",
                        f"{m}_diff_1",
                        f"{m}_rolling_mean_5",
                        f"{m}_rolling_std_5",
                    ])

            feat_df = _build_rolling_features(data, feature_columns)
            iso_forest = IsolationForest(
                n_estimators=150,
                contamination=0.05,
                random_state=42,
                n_jobs=-1,
            )
            iso_forest.fit(feat_df)
            scores = -iso_forest.score_samples(feat_df)
            new_ml_threshold = round(float(np.percentile(scores, 95)), 6)

            joblib.dump(iso_forest, model_path)
            joblib.dump(iso_forest, self.models_dir / f"isolation_forest_v{week_tag}.joblib")
            joblib.dump(feature_columns, preprocessing_path)

            existing_meta: dict[str, Any] = {}
            if metadata_path.exists():
                with open(metadata_path, "r", encoding="utf-8") as fh:
                    existing_meta = json.load(fh)
            existing_meta.update(
                {
                    "model_version": new_model_version,
                    "calibrated_threshold": new_ml_threshold,
                    "feature_columns": feature_columns,
                    "retrained_at": now.isoformat(),
                    "training_samples": int(len(data)),
                    "window_days": int(days),
                }
            )
            with open(metadata_path, "w", encoding="utf-8") as fh:
                json.dump(existing_meta, fh, indent=2)
            model_retrained = True

        result = {
            "status": "completed",
            "week": week_tag,
            "generated_at": now.isoformat(),
            "generated_epoch": now.timestamp(),
            "window_days": int(days),
            "total_samples": int(len(data)),
            "model_retrained": model_retrained,
            "model_version": new_model_version if model_retrained else None,
            "calibrated_ml_threshold": new_ml_threshold,
            "services": services_profile,
        }

        versioned_path = self.models_dir / f"thresholds_v{week_tag}.json"
        with open(versioned_path, "w", encoding="utf-8") as fh:
            json.dump(result, fh, indent=2)
        with open(self.active_thresholds_path, "w", encoding="utf-8") as fh:
            json.dump(result, fh, indent=2)

        logger.info(
            "Weekly recalibration complete: week=%s services=%d model_retrained=%s",
            week_tag,
            len(services_profile),
            model_retrained,
        )
        return result
