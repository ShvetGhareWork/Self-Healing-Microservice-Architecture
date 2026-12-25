from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.api.main import create_app
from src.remediation.agent import RemediationAgent
from src.remediation.context_collector import RepoContextCollector
from src.remediation.ollama_client import OllamaClient


class StubOllamaClient(OllamaClient):
    def __init__(self, payload: dict):
        super().__init__(base_url="http://127.0.0.1:11434", model="qwen2.5-coder:3b")
        self._payload = payload

    def diagnose_and_propose(self, prompt_context: dict) -> dict:
        return dict(self._payload)


def test_stateful_service_forced_to_high_risk_screening_draft(tmp_path: Path):
    target_dir = tmp_path / "clinical-service"
    target_dir.mkdir(parents=True)
    sample_file = target_dir / "Example.java"
    sample_file.write_text("public class Example { int x = 1; }\n", encoding="utf-8")

    # Even if LLM claims LOW_RISK, stateful clinical-service MUST be forced to HIGH_RISK
    stub_llm = StubOllamaClient(
        {
            "root_cause": "NullPointerException in clinical order handler",
            "risk_level": "LOW_RISK",
            "blast_radius": "Clinical orders",
            "target_file": "clinical-service/Example.java",
            "search_text": "int x = 1;",
            "replace_text": "int x = 2;",
            "verification_command": "echo ok",
        }
    )

    agent = RemediationAgent(
        ollama_client=stub_llm,
        context_collector=RepoContextCollector(repo_root=tmp_path),
        drafts_dir=tmp_path / "drafts",
        auto_apply_low_risk=True,
    )

    result = agent.handle_incident(
        service_name="clinical-service",
        state_category="STATEFUL_TRANSACTIONAL",
        reason="5xx spike",
        telemetry={"latency_ms": 900.0, "error_rate": 0.25},
        logs_override="NullPointerException at Example.java:1",
    )

    assert result["diagnosis"]["risk_level"] == "HIGH_RISK"
    assert result["status"] == "PENDING_DEVELOPER_SCREENING"
    assert result["patch_result"]["applied"] is False
    assert "int x = 1;" in sample_file.read_text(encoding="utf-8")
    assert (tmp_path / "drafts" / f"{result['incident_id']}.md").exists()


def test_low_risk_stateless_patch_applies_and_reverts_on_test_failure(tmp_path: Path):
    svc_dir = tmp_path / "doctor-service"
    svc_dir.mkdir(parents=True)
    target_file = svc_dir / "helper.py"
    target_file.write_text("VALUE = 1\n", encoding="utf-8")

    # 1. Passing verification command applies patch
    passing_llm = StubOllamaClient(
        {
            "root_cause": "Minor constant mismatch",
            "risk_level": "LOW_RISK",
            "blast_radius": "Stateless doctor lookup",
            "target_file": "doctor-service/helper.py",
            "search_text": "VALUE = 1",
            "replace_text": "VALUE = 2",
            "verification_command": "python -c \"assert True\"",
        }
    )
    agent = RemediationAgent(
        ollama_client=passing_llm,
        context_collector=RepoContextCollector(repo_root=tmp_path),
        drafts_dir=tmp_path / "drafts",
        auto_apply_low_risk=True,
    )
    res_ok = agent.handle_incident(
        service_name="doctor-service",
        state_category="STATELESS_AUTO_HEAL",
        reason="Minor config bug",
        telemetry={"latency_ms": 120.0},
        logs_override="Error at helper.py:1",
    )
    assert res_ok["patch_result"]["applied"] is True
    assert res_ok["patch_result"]["tests_passed"] is True
    assert "VALUE = 2" in target_file.read_text(encoding="utf-8")

    # 2. Failing verification command reverts patch cleanly
    failing_llm = StubOllamaClient(
        {
            "root_cause": "Bad patch",
            "risk_level": "LOW_RISK",
            "blast_radius": "Stateless doctor lookup",
            "target_file": "doctor-service/helper.py",
            "search_text": "VALUE = 2",
            "replace_text": "VALUE = 999",
            "verification_command": "python -c \"import sys; sys.exit(1)\"",
        }
    )
    agent2 = RemediationAgent(
        ollama_client=failing_llm,
        context_collector=RepoContextCollector(repo_root=tmp_path),
        drafts_dir=tmp_path / "drafts2",
        auto_apply_low_risk=True,
    )
    res_fail = agent2.handle_incident(
        service_name="doctor-service",
        state_category="STATELESS_AUTO_HEAL",
        reason="Minor bug",
        telemetry={"latency_ms": 120.0},
        logs_override="Error at helper.py:1",
    )
    assert res_fail["patch_result"]["applied"] is False
    assert res_fail["patch_result"]["tests_passed"] is False
    assert res_fail["diagnosis"]["risk_level"] == "HIGH_RISK"
    assert "VALUE = 2" in target_file.read_text(encoding="utf-8")


def test_remediation_api_endpoints_analyze_list_and_approve(tmp_path: Path):
    app = create_app()
    app.state.remediation_agent = RemediationAgent(
        ollama_client=StubOllamaClient(
            {
                "root_cause": "Fallback test diagnosis",
                "risk_level": "HIGH_RISK",
                "blast_radius": "patient-service",
                "verification_command": "mvn test",
            }
        ),
        context_collector=RepoContextCollector(repo_root=tmp_path),
        drafts_dir=tmp_path / "api_drafts",
    )
    client = TestClient(app)

    resp = client.post(
        "/remediation/analyze",
        json={
            "service_name": "patient-service",
            "state_category": "STATEFUL_TRANSACTIONAL",
            "reason": "High p95 latency",
            "telemetry": {"latency_ms": 750.0},
            "logs_override": "TimeoutException",
        },
    )
    assert resp.status_code == 200
    assert "TimeoutException" in resp.json().get("logs_excerpt", "")
    incident_id = resp.json()["incident_id"]

    list_resp = client.get("/remediation/drafts")
    assert list_resp.status_code == 200
    assert any(d["incident_id"] == incident_id for d in list_resp.json())

    events_resp = client.get("/remediation/events?limit=10")
    assert events_resp.status_code == 200
    assert isinstance(events_resp.json(), list)

    approve_resp = client.post(f"/remediation/drafts/{incident_id}/approve")
    assert approve_resp.status_code == 200
    assert approve_resp.json()["status"] == "APPROVED_BY_DEVELOPER"


def test_approve_draft_actually_applies_code_patch(tmp_path: Path):
    svc_dir = tmp_path / "patient-service"
    svc_dir.mkdir(parents=True)
    target_file = svc_dir / "Sample.java"
    target_file.write_text("public class Sample { String s = null; }\n", encoding="utf-8")

    app = create_app()
    app.state.remediation_agent = RemediationAgent(
        ollama_client=StubOllamaClient(
            {
                "root_cause": "Null pointer risk",
                "risk_level": "HIGH_RISK",
                "blast_radius": "patient-service",
                "target_file": "patient-service/Sample.java",
                "search_text": "String s = null;",
                "replace_text": 'String s = "";',
                "verification_command": "python -c \"assert True\"",
            }
        ),
        context_collector=RepoContextCollector(repo_root=tmp_path),
        drafts_dir=tmp_path / "apply_drafts",
    )
    client = TestClient(app)

    res = client.post(
        "/remediation/analyze",
        json={
            "service_name": "patient-service",
            "state_category": "STATEFUL_TRANSACTIONAL",
            "reason": "NPE in Sample.java",
            "telemetry": {"error_rate": 0.5},
            "logs_override": "NullPointerException at Sample.java:1",
        },
    )
    assert res.status_code == 200
    incident_id = res.json()["incident_id"]
    assert res.json()["status"] == "PENDING_DEVELOPER_SCREENING"
    assert "String s = null;" in target_file.read_text(encoding="utf-8")

    approve_res = client.post(f"/remediation/drafts/{incident_id}/approve")
    assert approve_res.status_code == 200
    body = approve_res.json()
    assert body["status"] == "APPLIED_BY_AI"
    assert body["patch_result"]["applied"] is True
    assert 'String s = "";' in target_file.read_text(encoding="utf-8")
