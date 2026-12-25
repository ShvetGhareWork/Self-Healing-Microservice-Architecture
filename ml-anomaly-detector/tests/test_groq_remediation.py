"""Tests for PHI log redaction and Groq Cloud LLM remediation client."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.remediation.context_collector import redact_phi
from src.remediation.ollama_client import OllamaClient


def test_redact_phi_scrubs_patient_identifiers_and_tokens() -> None:
    raw = (
        "Error for patientName: Aarav Kulkarni, MRN PT-2026-0004, UHID-2026-004829, "
        "email aarav@example.com, phone +91-9820112233, Aadhaar 4829-1940-8812, "
        "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret.sig at LabDiagnosticsService.java:142"
    )
    scrubbed = redact_phi(raw)

    assert "Aarav Kulkarni" not in scrubbed
    assert "PT-2026-0004" not in scrubbed
    assert "UHID-2026-004829" not in scrubbed
    assert "aarav@example.com" not in scrubbed
    assert "9820112233" not in scrubbed
    assert "4829-1940-8812" not in scrubbed
    assert "eyJhbGciOiJIUzI1NiJ9" not in scrubbed
    assert "LabDiagnosticsService.java:142" in scrubbed


def test_groq_client_parses_json_and_scrubs_prompt() -> None:
    fake_response = MagicMock()
    fake_response.read.return_value = json.dumps(
        {
            "choices": [
                {
                    "message": {
                        "content": json.dumps(
                            {
                                "root_cause": "Null orderEntryId dereference",
                                "risk_level": "HIGH_RISK",
                                "blast_radius": "clinical-service",
                                "target_file": "clinical-service/LabDiagnosticsService.java",
                                "search_text": None,
                                "replace_text": None,
                                "verification_command": "mvn test -pl clinical-service",
                                "explanation": "Guard against null orderEntryId.",
                            }
                        )
                    }
                }
            ]
        }
    ).encode("utf-8")
    fake_response.__enter__.return_value = fake_response
    fake_response.__exit__.return_value = False

    client = OllamaClient(groq_api_key="gsk_test_key", groq_model="llama-3.3-70b-versatile")
    with patch("urllib.request.urlopen", return_value=fake_response) as mock_open:
        result = client.diagnose_and_propose(
            {
                "service_name": "clinical-service",
                "state_category": "STATEFUL_TRANSACTIONAL",
                "reason": "5xx spike",
                "telemetry": {"latency_ms": 920.0, "error_rate": 0.28},
                "logs_excerpt": "NullPointerException for PT-2026-0004 at LabDiagnosticsService.java:142",
            }
        )

    assert result["_llm_source"] == "groq:llama-3.3-70b-versatile"
    assert result["root_cause"] == "Null orderEntryId dereference"
    sent_payload = json.loads(mock_open.call_args[0][0].data.decode("utf-8"))
    user_prompt = sent_payload["messages"][1]["content"]
    assert "PT-2026-0004" not in user_prompt
    assert "[REDACTED_MRN]" in user_prompt
