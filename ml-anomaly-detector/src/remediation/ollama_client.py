"""LLM remediation client (Groq Cloud primary + local Ollama + deterministic fallback)."""

from __future__ import annotations

import json
import logging
import os
import urllib.request
from typing import Any

from src.remediation.context_collector import redact_phi

logger = logging.getLogger("RemediationOllama")

DEFAULT_OLLAMA_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
DEFAULT_OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5-coder:3b")
DEFAULT_GROQ_URL = os.getenv("GROQ_API_URL", "https://api.groq.com/openai/v1/chat/completions")
DEFAULT_GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")


class OllamaClient:
    """Thin HTTP client for Groq / local Ollama inference with offline fallback."""

    def __init__(
        self,
        base_url: str = DEFAULT_OLLAMA_URL,
        model: str = DEFAULT_OLLAMA_MODEL,
        timeout_seconds: int = 90,
        groq_api_key: str | None = None,
        groq_model: str | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.timeout_seconds = timeout_seconds
        self.groq_api_key = (groq_api_key if groq_api_key is not None else os.getenv("GROQ_API_KEY", "")).strip()
        self.groq_model = (groq_model or os.getenv("GROQ_MODEL", DEFAULT_GROQ_MODEL)).strip()

    def diagnose_and_propose(self, prompt_context: dict[str, Any]) -> dict[str, Any]:
        """Ask Groq (if configured) or local Ollama for a structured JSON diagnosis and patch."""
        prompt = self._build_prompt(prompt_context)

        if self.groq_api_key:
            groq_result = self._call_groq(prompt)
            if groq_result is not None:
                return groq_result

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

    def _call_groq(self, prompt: str) -> dict[str, Any] | None:
        payload = json.dumps(
            {
                "model": self.groq_model,
                "messages": [
                    {
                        "role": "system",
                        "content": "You are a senior reliability engineer. Respond ONLY with a valid JSON object.",
                    },
                    {"role": "user", "content": prompt},
                ],
                "temperature": 0.1,
                "response_format": {"type": "json_object"},
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            DEFAULT_GROQ_URL,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.groq_api_key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout_seconds) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                content = (
                    body.get("choices", [{}])[0]
                    .get("message", {})
                    .get("content", "")
                    .strip()
                )
                parsed = json.loads(content)
                if isinstance(parsed, dict):
                    parsed.setdefault("_llm_source", f"groq:{self.groq_model}")
                    return parsed
        except Exception as exc:
            logger.warning("Groq inference failed (%s); falling back.", exc)
        return None

    @staticmethod
    def _build_prompt(ctx: dict[str, Any]) -> str:
        safe_logs = redact_phi(str(ctx.get("logs_excerpt", "") or ""))
        safe_reason = redact_phi(str(ctx.get("reason", "") or ""))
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
            f"Reason: {safe_reason}\n"
            f"Telemetry: {json.dumps(ctx.get('telemetry', {}))}\n"
            f"Recent Commits:\n{ctx.get('recent_commits', '')}\n\n"
            f"Logs / Stacktrace:\n{safe_logs}\n\n"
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
