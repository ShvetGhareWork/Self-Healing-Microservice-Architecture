from __future__ import annotations

import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from src.watcher.k8s_executor import KubernetesRecoveryExecutor
from src.watcher.telemetry_watcher import RecoveryExecutor


class FakeCoreV1Api:
    def __init__(self, pod_names: list[str]):
        self.pod_names = pod_names
        self.deleted: list[tuple[str, str]] = []

    def list_namespaced_pod(self, namespace: str, label_selector: str):
        items = [SimpleNamespace(metadata=SimpleNamespace(name=n)) for n in self.pod_names]
        return SimpleNamespace(items=items)

    def delete_namespaced_pod(self, name: str, namespace: str):
        self.deleted.append((name, namespace))


class FakeAppsV1Api:
    def __init__(self):
        self.scaled: list[tuple[str, str, int]] = []

    def patch_namespaced_deployment_scale(self, name: str, namespace: str, body: dict):
        self.scaled.append((name, namespace, body["spec"]["replicas"]))


def test_k8s_executor_deletes_pod_for_service():
    core = FakeCoreV1Api(["doctor-service-abc123"])
    apps = FakeAppsV1Api()
    executor = KubernetesRecoveryExecutor(namespace="medicore", core_v1=core, apps_v1=apps)

    ok = executor.restart_service("doctor-service")
    assert ok is True
    assert core.deleted == [("doctor-service-abc123", "medicore")]


def test_k8s_executor_returns_false_when_no_pods_found():
    core = FakeCoreV1Api([])
    apps = FakeAppsV1Api()
    executor = KubernetesRecoveryExecutor(namespace="medicore", core_v1=core, apps_v1=apps)

    assert executor.restart_service("missing-service") is False
    assert core.deleted == []


def test_k8s_executor_scales_deployment():
    core = FakeCoreV1Api([])
    apps = FakeAppsV1Api()
    executor = KubernetesRecoveryExecutor(namespace="medicore", core_v1=core, apps_v1=apps)

    assert executor.scale_deployment("api-gateway", replicas=3) is True
    assert apps.scaled == [("api-gateway", "medicore", 3)]

    with pytest.raises(ValueError):
        executor.scale_deployment("api-gateway", replicas=0)


def test_recovery_executor_dispatches_kubernetes_backend(monkeypatch):
    called = {}

    def fake_restart(self, service_name: str, namespace: str | None = None) -> bool:
        called["service"] = service_name
        called["ns"] = self.namespace
        return True

    monkeypatch.setattr(KubernetesRecoveryExecutor, "restart_service", fake_restart)
    ok = RecoveryExecutor.execute_restart("identity-service", backend="kubernetes")
    assert ok is True
    assert called["service"] == "identity-service"
