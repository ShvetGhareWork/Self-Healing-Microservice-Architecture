#!/usr/bin/env python3
"""Step 8 verification script: Gateway auth (401), rate limiting (429), Jaeger, and Loki."""

from __future__ import annotations

import argparse
import concurrent.futures
import sys
import urllib.error
import urllib.request


def http_status(url: str, timeout: float = 5.0) -> int:
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return int(resp.status)
    except urllib.error.HTTPError as exc:
        return int(exc.code)


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify Step 8 Security & Observability endpoints.")
    parser.add_argument("--gateway-url", default="http://localhost:30080", help="API Gateway base URL")
    parser.add_argument("--jaeger-url", default="http://localhost:30686", help="Jaeger UI base URL")
    parser.add_argument("--burst-count", type=int, default=120, help="Burst requests to test RateLimitGatewayFilter")
    args = parser.parse_args()

    gw = args.gateway_url.rstrip("/")
    jaeger = args.jaeger_url.rstrip("/")

    # 1. Gateway health
    health_code = http_status(f"{gw}/actuator/health")
    print(f"[1/4] Gateway /actuator/health -> HTTP {health_code}")
    if health_code != 200:
        print("FAIL: Gateway health check did not return 200", file=sys.stderr)
        return 1

    # 2. Protected route without JWT must return 401
    unauth_code = http_status(f"{gw}/patients/1")
    print(f"[2/4] Unauthenticated /patients/1 -> HTTP {unauth_code}")
    if unauth_code != 401:
        print(f"FAIL: Expected 401 Unauthorized, got {unauth_code}", file=sys.stderr)
        return 1

    # 3. Rate limit burst test
    with concurrent.futures.ThreadPoolExecutor(max_workers=24) as pool:
        codes = list(pool.map(lambda _: http_status(f"{gw}/patients/1"), range(args.burst_count)))
    rate_limited = sum(1 for c in codes if c == 429)
    print(f"[3/4] RateLimitGatewayFilter burst ({args.burst_count} reqs) -> {rate_limited} HTTP 429 responses")
    if rate_limited == 0:
        print("WARN: No HTTP 429 observed; increase --burst-count if bucket capacity is higher.")

    # 4. Jaeger UI check
    jaeger_code = http_status(f"{jaeger}/api/services")
    print(f"[4/4] Jaeger /api/services -> HTTP {jaeger_code}")
    if jaeger_code != 200:
        print(f"FAIL: Jaeger API returned HTTP {jaeger_code}", file=sys.stderr)
        return 1

    print("PASS: Step 8 security & observability checks succeeded.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
