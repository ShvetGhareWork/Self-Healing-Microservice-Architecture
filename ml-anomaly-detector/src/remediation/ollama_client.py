"""Local Ollama LLM client with deterministic fallback for code remediation."""

from __future__ import annotations

import json
import logging
import os
import urllib.request
from typing import Any

logger = logging.getLogger("RemediationOllama")

DEFAULT_OLLAMA_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
DEFAULT_OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5-coder:3b")


class OllamaClient:
    """Thin HTTP client for local Ollama inference with offline fallback."""

    def __init__(
        self,
        base_url: str = DEFAULT_OLLAMA_URL,
        model: str = DEFAULT_OLLAMA_MODEL,
        timeout_seconds: int = 90,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.timeout_seconds = timeout_seconds

    def diagnose_and_propose(self, prompt_context: dict[str, Any]) -> dict[str, Any]:
        """Ask the local Ollama model for a structured JSON diagnosis and patch."""
        prompt = self._build_prompt(prompt_context)
        payload = json.dumps(
            {
                "model": self.model,
                "prompt": prompt,
                "stream": False,
                "format": "json",
                "options": {"temperature": 0.1},
            }
        ).encode("utf-8")

        req = urllib.request.Request(
            f"{self.base_url}/api/generate",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout_seconds) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                raw_response = body.get("response", "").strip()
                parsed = json.loads(raw_response)
                if isinstance(parsed, dict):
                    parsed.setdefault("_llm_source", f"ollama:{self.model}")
                    return parsed
        except Exception as exc:
            logger.info("Ollama unavailable (%s); using deterministic diagnostic fallback.", exc)

        return self._fallback_diagnosis(prompt_context)

    @staticmethod
    def _build_prompt(ctx: dict[str, Any]) -> str:
        return (
            "You are a senior reliability engineer analyzing a microservice incident.\n"
            "Return ONLY valid JSON with keys:\n"
            '  "root_cause": string,\n'
            '  "risk_level": "LOW_RISK" or "HIGH_RISK",\n'
            '  "blast_radius": string,\n'
            '  "target_file": relative path string or null,\n'
            '  "search_text": exact snippet to replace or null,\n'
            '  "replace_text": replacement snippet or null,\n'
            '  "verification_command": string,\n'
            '  "explanation": string\n\n'
            f"Service: {ctx.get('service_name')}\n"
            f"State Category: {ctx.get('state_category')}\n"
            f"Reason: {ctx.get('reason')}\n"
            f"Telemetry: {json.dumps(ctx.get('telemetry', {}))}\n"
            f"Recent Commits:\n{ctx.get('recent_commits', '')}\n\n"
            f"Logs / Stacktrace:\n{ctx.get('logs_excerpt', '')}\n\n"
            f"Relevant Source Snippets:\n{ctx.get('source_snippets', '')}\n"
        )

    @staticmethod
    def _fallback_diagnosis(ctx: dict[str, Any]) -> dict[str, Any]:
        service = ctx.get("service_name", "unknown-service")
        reason = ctx.get("reason", "Sustained anomaly detected")
        telemetry = ctx.get("telemetry", {})
        latency = telemetry.get("latency_ms", 0.0)
        err_rate = telemetry.get("error_rate", 0.0)
        state_cat = ctx.get("state_category", "STATEFUL_TRANSACTIONAL")

        is_stateless = state_cat == "STATELESS_AUTO_HEAL"
        return {
            "root_cause": (
                f"Service '{service}' exhibited elevated anomaly signals ({reason}; "
                f"latency={latency}ms, error_rate={err_rate})."
            ),
            "risk_level": "HIGH_RISK" if not is_stateless else "LOW_RISK",
            "blast_radius": f"Impacts {service} endpoints and downstream callers.",
            "target_file": None,
            "search_text": None,
            "replace_text": None,
            "verification_command": (
                "pytest" if service == "ml-anomaly-detector" else "mvn test"
            ),
            "explanation": (
                "Generated deterministic engineering draft because local Ollama runtime "
                "was not reachable; inspect logs and recent commits before applying changes."
            ),
            "_llm_source": "deterministic_fallback",
        }
