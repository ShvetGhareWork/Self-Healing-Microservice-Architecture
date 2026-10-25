#!/usr/bin/env python3
"""Generate realistic synthetic microservice telemetry dataset."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from src.config import settings
from src.data.generator import generate_telemetry_dataset, validate_telemetry_dataset


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate synthetic microservice telemetry for anomaly detection.")
    parser.add_argument("--services", nargs="*", default=list(settings.service_names), help="Service names to simulate.")
    parser.add_argument("--duration", default="24h", help="Simulation duration, e.g. 24h, 6h, 1800s")
    parser.add_argument("--interval", type=int, default=settings.sampling_interval_seconds, help="Sampling interval in seconds")
    parser.add_argument("--seed", type=int, default=settings.generation_seed_default, help="Random seed for reproducible generation")
    parser.add_argument("--anomaly-rate", type=float, default=settings.anomaly_rate_default, help="Target fraction of anomalous rows")
    parser.add_argument("--output", type=str, default=str(settings.dataset_output_path), help="Destination CSV path")
    parser.add_argument("--plot", action="store_true", help="Create a validation plot for the generated telemetry")
    return parser.parse_args()


def main() -> None:
    args = _parse_args()
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    dataset = generate_telemetry_dataset(
        services=args.services,
        duration_seconds=args.duration,
        interval_seconds=args.interval,
        seed=args.seed,
        anomaly_rate=args.anomaly_rate,
        output_path=output_path,
        plot_summary=args.plot,
    )

    validation = validate_telemetry_dataset(dataset)
    if not validation["valid"]:
        raise ValueError(f"Dataset validation failed: {validation}")

    print(f"Generated {validation['row_count']} rows across {validation['service_count']} services.")
    print(f"Normal rows: {validation['normal_rows']} ({validation['normal_percentage']:.2f}%)")
    print(f"Anomalous rows: {validation['anomaly_rows']} ({validation['anomaly_percentage']:.2f}%)")
    print(f"Anomaly types: {validation['anomaly_breakdown']}")


if __name__ == "__main__":
    main()
