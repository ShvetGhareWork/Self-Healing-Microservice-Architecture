"""Kubernetes Recovery Executor for application-aware Pod recycling and scaling."""

from __future__ import annotations

import logging
import os
from typing import Any

logger = logging.getLogger("K8sRecoveryExecutor")


class KubernetesRecoveryExecutor:
    """Executes Pod deletion (restart) and Deployment scaling via the Kubernetes API."""

    def __init__(
        self,
        namespace: str | None = None,
        core_v1: Any = None,
        apps_v1: Any = None,
    ) -> None:
        self.namespace = namespace or os.getenv("K8S_NAMESPACE", "medicore")
        self._core_v1 = core_v1
        self._apps_v1 = apps_v1

    def _ensure_clients(self) -> tuple[Any, Any]:
        if self._core_v1 is not None and self._apps_v1 is not None:
            return self._core_v1, self._apps_v1

        from kubernetes import client, config

        if os.getenv("KUBERNETES_SERVICE_HOST"):
            config.load_incluster_config()
        else:
            config.load_kube_config()

        if self._core_v1 is None:
            self._core_v1 = client.CoreV1Api()
        if self._apps_v1 is None:
            self._apps_v1 = client.AppsV1Api()
        return self._core_v1, self._apps_v1

    def restart_service(self, service_name: str, namespace: str | None = None) -> bool:
        """Delete one unhealthy Pod for `app=<service_name>` so its Deployment replaces it."""
        ns = namespace or self.namespace
        try:
            core_v1, _ = self._ensure_clients()
            pods = core_v1.list_namespaced_pod(
                namespace=ns,
                label_selector=f"app={service_name}",
            )
            items = getattr(pods, "items", []) or []
            if not items:
                logger.warning(
                    "[K8s Executor] No Pods found for app=%s in namespace=%s",
                    service_name,
                    ns,
                )
                return False

            target_pod = items[0].metadata.name
            core_v1.delete_namespaced_pod(name=target_pod, namespace=ns)
            logger.info(
                "[K8s Executor] Deleted Pod '%s' (app=%s, ns=%s); Deployment will recreate it.",
                target_pod,
                service_name,
                ns,
            )
            return True
        except Exception as exc:
            logger.error(
                "[K8s Executor] Failed to recycle Pod for %s in ns=%s: %s",
                service_name,
                ns,
                exc,
            )
            return False

    def scale_deployment(
        self, service_name: str, replicas: int, namespace: str | None = None
    ) -> bool:
        """Scale a Kubernetes Deployment to `replicas`."""
        ns = namespace or self.namespace
        if replicas < 1:
            raise ValueError("replicas must be >= 1")
        try:
            _, apps_v1 = self._ensure_clients()
            apps_v1.patch_namespaced_deployment_scale(
                name=service_name,
                namespace=ns,
                body={"spec": {"replicas": replicas}},
            )
            logger.info(
                "[K8s Executor] Scaled Deployment '%s' in ns=%s to %d replica(s).",
                service_name,
                ns,
                replicas,
            )
            return True
        except Exception as exc:
            logger.error(
                "[K8s Executor] Failed to scale Deployment %s in ns=%s: %s",
                service_name,
                ns,
                exc,
            )
            return False
