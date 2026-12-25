"""AI Remediation Agent with hard safety guardrails, staging patcher, and draft generator."""

from __future__ import annotations

import json
import logging
import os
import shutil
import subprocess
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from src.config import settings
from src.remediation.context_collector import RepoContextCollector
from src.remediation.ollama_client import OllamaClient

logger = logging.getLogger("RemediationAgent")

STATEFUL_SERVICES = {
    "patient-service",
    "clinical-service",
    "appointment-service",
    "insurance-service",
}

SENSITIVE_PATH_TOKENS = (
    "db/migration",
    "security",
    "jwt",
    "pom.xml",
    "dockerfile",
    ".env",
    "application.yaml",
    "application.yml",
)


class RemediationAgent:
    """Diagnoses escalated incidents via local LLM, patches minor issues, and drafts high-risk fixes."""

    def __init__(
        self,
        ollama_client: OllamaClient | None = None,
        context_collector: RepoContextCollector | None = None,
        drafts_dir: Path | None = None,
        auto_apply_low_risk: bool = False,
        auto_push_staging: bool = False,
    ) -> None:
        self.ollama = ollama_client or OllamaClient()
        self.collector = context_collector or RepoContextCollector()
        self.drafts_dir = Path(
            drafts_dir or os.getenv("REMEDIATION_DRAFTS_DIR", str(settings.data_dir / "remediation_drafts"))
        )
        self.drafts_dir.mkdir(parents=True, exist_ok=True)
        self.auto_apply_low_risk = auto_apply_low_risk
        self.auto_push_staging = auto_push_staging or (
            os.getenv("AUTO_PUSH_STAGING_BRANCH", "false").lower() in ("true", "1", "yes")
        )

    def handle_incident(
        self,
        service_name: str,
        state_category: str,
        reason: str,
        telemetry: dict[str, Any],
        logs_override: str | None = None,
    ) -> dict[str, Any]:
        incident_id = f"rem-{datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S')}-{uuid.uuid4().hex[:6]}"
        context = self.collector.collect(service_name, logs_override=logs_override)

        prompt_ctx = {
            "service_name": service_name,
            "state_category": state_category,
            "reason": reason,
            "telemetry": telemetry,
            **context,
        }
        diagnosis = self.ollama.diagnose_and_propose(prompt_ctx)

        # Hard code-enforced safety guardrails
        enforced_risk = self._enforce_risk_guardrails(service_name, state_category, diagnosis)
        diagnosis["risk_level"] = enforced_risk

        patch_result: dict[str, Any] = {"applied": False, "branch": None, "tests_passed": None}
        if (
            self.auto_apply_low_risk
            and enforced_risk == "LOW_RISK"
            and diagnosis.get("target_file")
            and diagnosis.get("search_text")
            and diagnosis.get("replace_text") is not None
        ):
            patch_result = self._try_staging_patch(incident_id, service_name, diagnosis)
            if not patch_result.get("tests_passed"):
                diagnosis["risk_level"] = "HIGH_RISK"

        draft_record = {
            "incident_id": incident_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "service_name": service_name,
            "state_category": state_category,
            "reason": reason,
            "telemetry": telemetry,
            "diagnosis": diagnosis,
            "patch_result": patch_result,
            "status": "AUTO_PATCHED_STAGING" if patch_result.get("applied") else "PENDING_DEVELOPER_SCREENING",
            "recent_commits": context.get("recent_commits", ""),
            "logs_excerpt": (context.get("logs_excerpt", "") or "")[-2500:],
        }

        self._persist_draft(draft_record, context.get("logs_excerpt", ""))
        return draft_record

    @staticmethod
    def _enforce_risk_guardrails(
        service_name: str, state_category: str, diagnosis: dict[str, Any]
    ) -> str:
        if service_name in STATEFUL_SERVICES or state_category == "STATEFUL_TRANSACTIONAL":
            return "HIGH_RISK"
        target_file = (diagnosis.get("target_file") or "").lower().replace("\\", "/")
        if any(tok in target_file for tok in SENSITIVE_PATH_TOKENS):
            return "HIGH_RISK"
        requested = str(diagnosis.get("risk_level", "HIGH_RISK")).upper()
        return "LOW_RISK" if requested == "LOW_RISK" else "HIGH_RISK"

    def _try_staging_patch(
        self, incident_id: str, service_name: str, diagnosis: dict[str, Any]
    ) -> dict[str, Any]:
        repo_root = self.collector.repo_root
        target_rel = Path(diagnosis["target_file"])
        target_path = (repo_root / target_rel).resolve()

        # Also support service-relative paths returned by LLM (e.g. src/main/java/...)
        if not target_path.exists():
            svc_candidate = (self.collector.service_dir(service_name) / target_rel).resolve()
            if svc_candidate.exists():
                target_path = svc_candidate
                target_rel = target_path.relative_to(repo_root.resolve())

        # Prevent path traversal outside repository root
        try:
            target_path.relative_to(repo_root.resolve())
        except ValueError:
            return {"applied": False, "error": "Target path outside repository root", "tests_passed": False}

        if not target_path.exists() or not target_path.is_file():
            return {"applied": False, "error": f"Target file not found: {target_rel}", "tests_passed": False}

        original_text = target_path.read_text(encoding="utf-8")
        search_text = diagnosis["search_text"]
        if search_text not in original_text:
            return {"applied": False, "error": "Search snippet did not match target file", "tests_passed": False}

        branch_name = f"ai-heal/{service_name}-{incident_id}"
        patched_text = original_text.replace(search_text, diagnosis["replace_text"], 1)

        try:
            target_path.write_text(patched_text, encoding="utf-8")
            verify_cmd = (diagnosis.get("verification_command") or "pytest").strip()
            first_bin = verify_cmd.split()[0] if verify_cmd else ""
            tests_passed: bool | None = True
            verification_skipped: str | None = None

            if first_bin and shutil.which(first_bin) is None:
                verification_skipped = f"'{first_bin}' not installed in this runtime; patch applied without running {first_bin}."
                tests_passed = None
            else:
                svc_cwd = self.collector.service_dir(service_name)
                proc = subprocess.run(
                    verify_cmd,
                    shell=True,
                    cwd=str(svc_cwd),
                    capture_output=True,
                    text=True,
                    timeout=120,
                )
                if proc.returncode != 0:
                    target_path.write_text(original_text, encoding="utf-8")
                    return {
                        "applied": False,
                        "tests_passed": False,
                        "verification_output": (proc.stdout + "\n" + proc.stderr)[-1500:],
                    }

            committed = self._commit_staging_branch(repo_root, branch_name, target_rel, incident_id)
            return {
                "applied": True,
                "branch": branch_name if committed else None,
                "tests_passed": tests_passed,
                "verification_skipped": verification_skipped,
                "pushed": False,
            }
        except Exception as exc:
            target_path.write_text(original_text, encoding="utf-8")
            return {"applied": False, "error": str(exc), "tests_passed": False}

    def _commit_staging_branch(
        self, repo_root: Path, branch_name: str, target_rel: Path, incident_id: str
    ) -> bool:
        try:
            subprocess.run(["git", "checkout", "-b", branch_name], cwd=str(repo_root), check=True, capture_output=True)
            subprocess.run(["git", "add", str(target_rel)], cwd=str(repo_root), check=True, capture_output=True)
            subprocess.run(
                ["git", "commit", "-m", f"fix(ai-heal): automated remediation for {incident_id}"],
                cwd=str(repo_root),
                check=True,
                capture_output=True,
            )
            if self.auto_push_staging:
                subprocess.run(["git", "push", "-u", "origin", branch_name], cwd=str(repo_root), capture_output=True)
            return True
        except Exception:
            return False

    def _persist_draft(self, record: dict[str, Any], logs_excerpt: str) -> None:
        incident_id = record["incident_id"]
        json_path = self.drafts_dir / f"{incident_id}.json"
        md_path = self.drafts_dir / f"{incident_id}.md"

        json_path.write_text(json.dumps(record, indent=2), encoding="utf-8")

        diag = record["diagnosis"]
        md = (
            f"# AI Remediation Draft — `{incident_id}`\n\n"
            f"- **Service**: `{record['service_name']}` ({record['state_category']})\n"
            f"- **Risk Level**: `{diag.get('risk_level')}`\n"
            f"- **Status**: `{record['status']}`\n"
            f"- **Created**: `{record['created_at']}`\n"
            f"- **LLM Source**: `{diag.get('_llm_source', 'unknown')}`\n\n"
            f"## Root Cause Analysis\n{diag.get('root_cause', 'N/A')}\n\n"
            f"## Blast Radius\n{diag.get('blast_radius', 'N/A')}\n\n"
            f"## Proposed Change\n"
            f"- **Target File**: `{diag.get('target_file') or 'Manual investigation required'}`\n"
            f"- **Verification**: `{diag.get('verification_command', 'N/A')}`\n\n"
            f"## Logs Excerpt\n```\n{logs_excerpt[-1200:]}\n```\n"
        )
        md_path.write_text(md, encoding="utf-8")

    def list_drafts(self) -> list[dict[str, Any]]:
        drafts: list[dict[str, Any]] = []
        for p in sorted(self.drafts_dir.glob("*.json"), reverse=True):
            try:
                drafts.append(json.loads(p.read_text(encoding="utf-8")))
            except Exception:
                continue
        return drafts

    def get_draft(self, incident_id: str) -> dict[str, Any] | None:
        p = self.drafts_dir / f"{incident_id}.json"
        if not p.exists():
            return None
        return json.loads(p.read_text(encoding="utf-8"))

    def approve_draft(self, incident_id: str) -> dict[str, Any] | None:
        record = self.get_draft(incident_id)
        if not record:
            return None

        record["approved_at"] = datetime.now(timezone.utc).isoformat()
        diag = record.get("diagnosis") or {}

        if diag.get("target_file") and diag.get("search_text") and diag.get("replace_text") is not None:
            patch_result = self._try_staging_patch(incident_id, record["service_name"], diag)
            record["patch_result"] = patch_result
            if patch_result.get("applied"):
                record["status"] = "APPLIED_BY_AI"
            else:
                record["status"] = "APPROVED_PATCH_FAILED"
        else:
            record["status"] = "APPROVED_BY_DEVELOPER"

        (self.drafts_dir / f"{incident_id}.json").write_text(json.dumps(record, indent=2), encoding="utf-8")
        return record
