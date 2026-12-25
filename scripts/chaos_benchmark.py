#!/usr/bin/env python3
"""Step 9: Controlled Chaos Engineering & MTTD/MTTR Benchmarking for MediCore k3s."""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import subprocess
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def _run_cmd(args: list[str]) -> str:
    proc = subprocess.run(args, capture_output=True, text=True, check=True)
    return proc.stdout.strip()


def _http_get_json(url: str, timeout: float = 5.0) -> Any:
    with urllib.request.urlopen(url, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _http_status(url: str, timeout: float = 3.0) -> int:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as resp:
            return int(resp.status)
    except urllib.error.HTTPError as exc:
        return int(exc.code)
    except Exception:
        return 0


def _get_pod_uid(namespace: str, app_label: str) -> str:
    out = _run_cmd([
        "kubectl", "get", "pods", "-n", namespace,
        "-l", f"app={app_label}",
        "-o", "jsonpath={.items[0].metadata.uid}",
    ])
    return out.strip()


def _is_pod_ready(namespace: str, app_label: str) -> bool:
    out = _run_cmd([
        "kubectl", "get", "pods", "-n", namespace,
        "-l", f"app={app_label}",
        "-o", "jsonpath={.items[0].status.containerStatuses[0].ready}",
    ])
    return out.strip().lower() == "true"


def experiment_pod_crash(namespace: str, service: str, timeout_s: int = 120) -> dict[str, Any]:
    """Kill a stateless Pod and measure Kubernetes + readiness MTTR."""
    original_uid = _get_pod_uid(namespace, service)
    t_inject = time.monotonic()
    _run_cmd(["kubectl", "delete", "pod", "-n", namespace, "-l", f"app={service}", "--wait=false"])

    t_detected = None
    t_recovered = None
    deadline = t_inject + timeout_s
    while time.monotonic() < deadline:
        try:
            uid = _get_pod_uid(namespace, service)
            ready = _is_pod_ready(namespace, service)
            if uid and uid != original_uid and t_detected is None:
                t_detected = time.monotonic()
            if uid and uid != original_uid and ready:
                t_recovered = time.monotonic()
                break
        except subprocess.CalledProcessError:
            if t_detected is None:
                t_detected = time.monotonic()
        time.sleep(1.0)

    mttd_s = round((t_detected - t_inject) if t_detected else timeout_s, 2)
    mttr_s = round((t_recovered - t_inject) if t_recovered else timeout_s, 2)
    return {
        "experiment": "Pod Crash Recovery (K8s Native)",
        "service": service,
        "state_category": "STATELESS_AUTO_HEAL",
        "mttd_seconds": mttd_s,
        "mttr_seconds": mttr_s,
        "recovered": t_recovered is not None,
    }


def experiment_http_burst(
    gateway_url: str,
    ml_url: str,
    service: str = "doctor-service",
    requests_count: int = 250,
    timeout_s: int = 90,
) -> dict[str, Any]:
    """Inject a burst of failing requests and measure ML Watcher MTTD."""
    baseline_activity = _http_get_json(f"{ml_url}/watcher/activity?limit=1")
    baseline_ts = baseline_activity[0]["timestamp"] if baseline_activity else ""

    t_inject = time.monotonic()
    target = f"{gateway_url.rstrip('/')}/doctors/chaos-probe"
    with concurrent.futures.ThreadPoolExecutor(max_workers=20) as pool:
        list(pool.map(lambda i: _http_status(f"{target}-{i}"), range(requests_count)))

    t_detected = None
    detected_action = "NONE"
    detected_score = 0.0
    deadline = t_inject + timeout_s
    while time.monotonic() < deadline:
        events = _http_get_json(f"{ml_url}/watcher/activity?limit=40")
        for ev in events:
            if ev.get("service") == service and ev.get("timestamp", "") > baseline_ts:
                if ev.get("action") in ("MONITOR", "AUTO_RECOVER", "ESCALATE_STATEFUL"):
                    t_detected = time.monotonic()
                    detected_action = ev["action"]
                    detected_score = float(ev.get("score", 0.0))
                    break
        if t_detected is not None:
            break
        time.sleep(3.0)

    return {
        "experiment": "HTTP Burst / Error Spike Detection",
        "service": service,
        "requests_sent": requests_count,
        "mttd_seconds": round((t_detected - t_inject) if t_detected else timeout_s, 2),
        "watcher_action": detected_action,
        "anomaly_score": round(detected_score, 4),
        "detected": t_detected is not None,
    }


def experiment_stateful_protection(
    namespace: str,
    ml_url: str,
    service: str = "clinical-service",
) -> dict[str, Any]:
    """Verify stateful services are never blindly killed and instead generate AI remediation drafts."""
    uid_before = _get_pod_uid(namespace, service)
    t_start = time.monotonic()
    payload = json.dumps({
        "service_name": service,
        "reason": "Chaos benchmark: simulated 5xx spike on /clinical/v1/diagnostics/worklist",
        "telemetry": {"latency_ms": 940.0, "error_rate": 0.31, "active_db_connections": 14},
        "logs_excerpt": "java.lang.NullPointerException at LabDiagnosticsService.java:142",
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{ml_url.rstrip('/')}/remediation/analyze",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        result = json.loads(resp.read().decode("utf-8"))
    elapsed_s = round(time.monotonic() - t_start, 2)
    uid_after = _get_pod_uid(namespace, service)

    return {
        "experiment": "Stateful Transaction Protection + AI Draft",
        "service": service,
        "state_category": "STATEFUL_TRANSACTIONAL",
        "pod_preserved_no_blind_kill": uid_before == uid_after,
        "draft_generated": bool(result.get("draft_id")),
        "draft_generation_seconds": elapsed_s,
    }


def write_markdown_report(results: list[dict[str, Any]], out_md: Path) -> None:
    out_md.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "# Step 9 Chaos Engineering & MTTD/MTTR Benchmark Report",
        "",
        f"Generated: `{datetime.now(timezone.utc).isoformat()}`",
        "",
        "| Experiment | Service | MTTD (s) | MTTR / Draft (s) | Outcome |",
        "|---|---|---:|---:|---|",
    ]
    for item in results:
        mttd = item.get("mttd_seconds", "—")
        mttr = item.get("mttr_seconds", item.get("draft_generation_seconds", "—"))
        outcome = (
            "Recovered" if item.get("recovered")
            else f"Action: {item.get('watcher_action')}" if "watcher_action" in item
            else f"Pod Preserved={item.get('pod_preserved_no_blind_kill')}, Draft={item.get('draft_generated')}"
        )
        lines.append(f"| {item['experiment']} | `{item['service']}` | {mttd} | {mttr} | {outcome} |")
    out_md.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Step 9 Chaos Benchmarks on MediCore k3s.")
    parser.add_argument("--namespace", default="medicore")
    parser.add_argument("--gateway-url", default="http://localhost:30080")
    parser.add_argument("--ml-url", default="http://localhost:30800")
    parser.add_argument("--out-dir", default="docs/benchmarks")
    args = parser.parse_args()

    results = [
        experiment_pod_crash(args.namespace, "doctor-service"),
        experiment_http_burst(args.gateway_url, args.ml_url, "doctor-service"),
        experiment_stateful_protection(args.namespace, args.ml_url, "clinical-service"),
    ]

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "step9_results.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
    write_markdown_report(results, out_dir / "step9_report.md")
    print(json.dumps(results, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
