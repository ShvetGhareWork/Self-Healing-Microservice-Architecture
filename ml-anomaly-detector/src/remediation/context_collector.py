"""Repository and runtime log context collector for the AI remediation agent."""

from __future__ import annotations

import os
import re
import subprocess
from pathlib import Path
from typing import Any

STACKTRACE_FILE_PATTERN = re.compile(
    r"([A-Za-z0-9_./\\-]+\.(?:java|py|ts|tsx|yaml|yml))(?::(\d+))?"
)

_PHI_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"Bearer\s+[A-Za-z0-9\-._~+/]+=*", re.IGNORECASE), "Bearer [REDACTED_TOKEN]"),
    (re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"), "[REDACTED_EMAIL]"),
    (re.compile(r"\b(?:PT|UHID|MRN)-\d{4}-\d+\b", re.IGNORECASE), "[REDACTED_MRN]"),
    (re.compile(r"\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b"), "[REDACTED_ID]"),
    (re.compile(r"(?:\+?\d{1,3}[-\s]?)?\b[6-9]\d{9}\b"), "[REDACTED_PHONE]"),
    (
        re.compile(
            r'(["\']?(?:patientName|firstName|lastName|middleName|fullName|dob|dateOfBirth|address)["\']?\s*[:=]\s*["\']?)[^"\'\n,}]+',
            re.IGNORECASE,
        ),
        r"\1[REDACTED_PHI]",
    ),
]


def redact_phi(text: str) -> str:
    """Scrub patient identifiers, contact details, and auth tokens from log text."""
    if not text:
        return ""
    sanitized = text
    for pattern, replacement in _PHI_PATTERNS:
        sanitized = pattern.sub(replacement, sanitized)
    return sanitized


class RepoContextCollector:
    """Collects bounded logs, git history, and source snippets for an escalated service."""

    def __init__(self, repo_root: Path | None = None) -> None:
        if repo_root is None:
            env_root = os.getenv("REPO_ROOT")
            if env_root:
                repo_root = Path(env_root)
            else:
                # ml-anomaly-detector/src/remediation/context_collector.py -> repo root is 3 parents up
                repo_root = Path(__file__).resolve().parents[3]
        self.repo_root = Path(repo_root)

    def service_dir(self, service_name: str) -> Path:
        candidate = self.repo_root / service_name
        return candidate if candidate.exists() else self.repo_root

    def collect(
        self,
        service_name: str,
        logs_override: str | None = None,
        max_files: int = 3,
    ) -> dict[str, Any]:
        raw_logs = logs_override if logs_override is not None else self._fetch_docker_logs(service_name)
        logs_excerpt = redact_phi(raw_logs)
        recent_commits = self._fetch_recent_commits(service_name)
        source_snippets = self._extract_relevant_snippets(service_name, logs_excerpt, max_files=max_files)
        return {
            "service_dir": str(self.service_dir(service_name)),
            "logs_excerpt": logs_excerpt[-4000:] if logs_excerpt else "",
            "recent_commits": recent_commits,
            "source_snippets": source_snippets,
        }

    def _fetch_docker_logs(self, container_name: str, tail: int = 80) -> str:
        try:
            proc = subprocess.run(
                ["docker", "logs", container_name, "--tail", str(tail)],
                capture_output=True,
                text=True,
                timeout=8,
            )
            combined = (proc.stdout or "") + "\n" + (proc.stderr or "")
            return combined.strip()
        except Exception:
            return ""

    def _fetch_recent_commits(self, service_name: str, limit: int = 5) -> str:
        svc_path = self.service_dir(service_name)
        rel = svc_path.relative_to(self.repo_root) if svc_path != self.repo_root else Path(".")
        try:
            proc = subprocess.run(
                ["git", "log", f"-n{limit}", "--oneline", "--", str(rel)],
                cwd=str(self.repo_root),
                capture_output=True,
                text=True,
                timeout=6,
            )
            if proc.returncode == 0:
                return proc.stdout.strip()
        except Exception:
            pass
        return ""

    def _extract_relevant_snippets(
        self, service_name: str, logs_excerpt: str, max_files: int = 3
    ) -> str:
        svc_path = self.service_dir(service_name)
        if not svc_path.exists():
            return ""

        matched_files: list[tuple[Path, int | None]] = []
        seen: set[Path] = set()

        for m in STACKTRACE_FILE_PATTERN.finditer(logs_excerpt or ""):
            raw_name = Path(m.group(1)).name
            line_no = int(m.group(2)) if m.group(2) else None
            for found in svc_path.rglob(raw_name):
                if found not in seen and found.is_file():
                    seen.add(found)
                    matched_files.append((found, line_no))
                    break
            if len(matched_files) >= max_files:
                break

        snippets: list[str] = []
        for path, line_no in matched_files:
            try:
                lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
                if line_no and 1 <= line_no <= len(lines):
                    start = max(0, line_no - 15)
                    end = min(len(lines), line_no + 15)
                else:
                    start, end = 0, min(len(lines), 40)
                rel_path = path.relative_to(self.repo_root)
                body = "\n".join(f"{i + 1}: {lines[i]}" for i in range(start, end))
                snippets.append(f"--- {rel_path} ---\n{body}")
            except Exception:
                continue

        return "\n\n".join(snippets)
