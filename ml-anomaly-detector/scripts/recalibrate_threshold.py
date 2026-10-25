#!/usr/bin/env python3
"""
Recalibrate Anomaly Detection Threshold from Known-Healthy Telemetry.

Computes anomaly scores across known-healthy operational baseline traffic,
calculates the specified percentile (default: 99th percentile), and optionally
updates model_metadata.json with the recalibrated threshold.
"""

from __future__ import annotations

import argparse
import json
import logging
import sys
from pathlib import Path
from typing import Any

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.config import settings
from src.inference.predictor import InferenceRuntime

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("recalibrate_threshold")

KNOWN_HEALTHY_PROFILES = [
    # Representative idle and low-load healthy operational traffic
    {"service_name": "patient-service", "cpu_usage": 1.8, "memory_usage": 3.2, "request_rate": 2.5, "latency_ms": 5.4, "error_rate": 0.0, "kafka_lag": 0.0},
    {"service_name": "appointment-service", "cpu_usage": 2.1, "memory_usage": 3.8, "request_rate": 3.1, "latency_ms": 6.8, "error_rate": 0.0, "kafka_lag": 0.0},
    {"service_name": "doctor-service", "cpu_usage": 1.6, "memory_usage": 2.9, "request_rate": 1.8, "latency_ms": 4.9, "error_rate": 0.0, "kafka_lag": 0.0},
    {"service_name": "identity-service", "cpu_usage": 2.4, "memory_usage": 4.1, "request_rate": 4.2, "latency_ms": 7.1, "error_rate": 0.0, "kafka_lag": 0.0},
    {"service_name": "insurance-service", "cpu_usage": 1.9, "memory_usage": 3.5, "request_rate": 1.2, "latency_ms": 5.8, "error_rate": 0.0, "kafka_lag": 0.0},
    {"service_name": "clinical-service", "cpu_usage": 2.0, "memory_usage": 3.4, "request_rate": 2.0, "latency_ms": 6.0, "error_rate": 0.0, "kafka_lag": 0.0},
    {"service_name": "department-service", "cpu_usage": 1.5, "memory_usage": 2.7, "request_rate": 1.5, "latency_ms": 4.5, "error_rate": 0.0, "kafka_lag": 0.0},
    {"service_name": "admin-analytics-service", "cpu_usage": 2.8, "memory_usage": 5.2, "request_rate": 1.0, "latency_ms": 8.2, "error_rate": 0.0, "kafka_lag": 0.0},
    {"service_name": "api-gateway", "cpu_usage": 3.5, "memory_usage": 6.0, "request_rate": 12.0, "latency_ms": 9.5, "error_rate": 0.0, "kafka_lag": 0.0},
]


def generate_healthy_samples(n_samples: int = 200, random_seed: int = 42) -> list[dict[str, Any]]:
    """Synthesize slight variance around known-healthy operational baseline."""
    rng = np.random.default_rng(random_seed)
    samples: list[dict[str, Any]] = []
    
    for _ in range(n_samples):
        base = rng.choice(KNOWN_HEALTHY_PROFILES)
        samples.append({
            "service_name": base["service_name"],
            "cpu_usage": float(max(0.5, base["cpu_usage"] + rng.normal(0, 0.4))),
            "memory_usage": float(max(1.0, base["memory_usage"] + rng.normal(0, 0.5))),
            "request_rate": float(max(0.0, base["request_rate"] + rng.normal(0, 0.8))),
            "latency_ms": float(max(1.0, base["latency_ms"] + rng.normal(0, 1.2))),
            "error_rate": float(max(0.0, rng.uniform(0.0, 0.2))),
            "kafka_lag": float(max(0.0, rng.poisson(2.0))),
        })
    return samples


def recalibrate(
    percentile: float = 99.0,
    n_samples: int = 300,
    update_metadata: bool = False,
) -> float:
    runtime = InferenceRuntime()
    runtime.load()

    samples = generate_healthy_samples(n_samples=n_samples)
    scores: list[float] = []

    for sample in samples:
        res = runtime.predict(sample)
        scores.append(float(res["anomaly_score"]))

    scores_arr = np.array(scores)
    new_threshold = float(np.percentile(scores_arr, percentile))
    
    logger.info("Computed anomaly scores for %d healthy samples:", len(scores))
    logger.info("  Min score:    %.4f", float(np.min(scores_arr)))
    logger.info("  Mean score:   %.4f", float(np.mean(scores_arr)))
    logger.info("  Max score:    %.4f", float(np.max(scores_arr)))
    logger.info("  95th p-tile:  %.4f", float(np.percentile(scores_arr, 95.0)))
    logger.info("  99th p-tile:  %.4f", new_threshold)
    logger.info("  Previous thr: %.4f", runtime.threshold)

    if update_metadata:
        metadata_path = Path(settings.metadata_path)
        if metadata_path.exists():
            with open(metadata_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
            meta["calibrated_threshold"] = new_threshold
            meta["threshold_recalibration"] = {
                "percentile": percentile,
                "n_samples": n_samples,
                "healthy_mean_score": float(np.mean(scores_arr)),
            }
            with open(metadata_path, "w", encoding="utf-8") as f:
                json.dump(meta, f, indent=2)
            logger.info("Updated %s with new calibrated threshold: %.4f", metadata_path, new_threshold)

    return new_threshold


def main():
    parser = argparse.ArgumentParser(description="Recalibrate anomaly score threshold from healthy telemetry.")
    parser.add_argument("--percentile", type=float, default=99.0, help="Percentile to set threshold (default: 99.0)")
    parser.add_argument("--samples", type=int, default=300, help="Number of healthy sample records (default: 300)")
    parser.add_argument("--update-metadata", action="store_true", help="Write new threshold to model_metadata.json")
    args = parser.parse_args()

    threshold = recalibrate(percentile=args.percentile, n_samples=args.samples, update_metadata=args.update_metadata)
    print(f"\nRecommended ANOMALY_THRESHOLD={threshold:.4f}")


if __name__ == "__main__":
    main()
