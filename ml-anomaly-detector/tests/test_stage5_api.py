from __future__ import annotations

from fastapi.testclient import TestClient

from src.api.main import create_app
from src.inference.predictor import InferenceRuntime


def test_health_returns_success_when_model_is_loaded() -> None:
    with TestClient(create_app()) as client:
        response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "healthy"
    assert payload["model_loaded"] is True
    assert payload["detector"] == "isolation_forest"
    assert payload["model_version"]


def test_valid_predict_request_succeeds() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/predict",
            json={
                "service_name": "patient-service",
                "cpu_usage": 92.4,
                "memory_usage": 84.1,
                "request_rate": 215.3,
                "latency_ms": 780.2,
                "error_rate": 8.7,
                "kafka_lag": 1250,
            },
        )
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["service_name"] == "patient-service"
    assert payload["anomaly"] in {True, False}
    assert isinstance(payload["anomaly_score"], (int, float))
    assert payload["detector"] == "isolation_forest"
    assert payload["model_version"]


def test_invalid_cpu_is_rejected() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/predict",
            json={
                "service_name": "patient-service",
                "cpu_usage": 101,
                "memory_usage": 70,
                "request_rate": 150,
                "latency_ms": 200,
                "error_rate": 5,
                "kafka_lag": 100,
            },
        )
    assert response.status_code == 422


def test_invalid_memory_is_rejected() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/predict",
            json={
                "service_name": "patient-service",
                "cpu_usage": 70,
                "memory_usage": -1,
                "request_rate": 150,
                "latency_ms": 200,
                "error_rate": 5,
                "kafka_lag": 100,
            },
        )
    assert response.status_code == 422


def test_negative_latency_is_rejected() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/predict",
            json={
                "service_name": "patient-service",
                "cpu_usage": 70,
                "memory_usage": 70,
                "request_rate": 150,
                "latency_ms": -10,
                "error_rate": 5,
                "kafka_lag": 100,
            },
        )
    assert response.status_code == 422


def test_negative_request_rate_is_rejected() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/predict",
            json={
                "service_name": "patient-service",
                "cpu_usage": 70,
                "memory_usage": 70,
                "request_rate": -1,
                "latency_ms": 200,
                "error_rate": 5,
                "kafka_lag": 100,
            },
        )
    assert response.status_code == 422


def test_invalid_error_rate_is_rejected() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/predict",
            json={
                "service_name": "patient-service",
                "cpu_usage": 70,
                "memory_usage": 70,
                "request_rate": 150,
                "latency_ms": 200,
                "error_rate": 101,
                "kafka_lag": 100,
            },
        )
    assert response.status_code == 422


def test_negative_kafka_lag_is_rejected() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/predict",
            json={
                "service_name": "patient-service",
                "cpu_usage": 70,
                "memory_usage": 70,
                "request_rate": 150,
                "latency_ms": 200,
                "error_rate": 5,
                "kafka_lag": -10,
            },
        )
    assert response.status_code == 422


def test_missing_required_field_is_rejected() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/predict",
            json={
                "service_name": "patient-service",
                "cpu_usage": 70,
                "memory_usage": 70,
                "request_rate": 150,
                "latency_ms": 200,
                "error_rate": 5,
            },
        )
    assert response.status_code == 422


def test_prediction_response_has_expected_schema() -> None:
    with TestClient(create_app()) as client:
        response = client.post(
            "/predict",
            json={
                "service_name": "appointment-service",
                "cpu_usage": 52,
                "memory_usage": 48,
                "request_rate": 130,
                "latency_ms": 300,
                "error_rate": 2.1,
                "kafka_lag": 55,
            },
        )
    assert response.status_code == 200
    payload = response.json()
    assert set(payload.keys()) == {"service_name", "anomaly", "anomaly_score", "threshold", "detector", "model_version", "timestamp"}
    assert isinstance(payload["anomaly"], bool)
    assert isinstance(payload["anomaly_score"], (int, float))
    assert payload["detector"] == "isolation_forest"
    assert payload["model_version"]


def test_model_loading_failure_is_handled_correctly() -> None:
    runtime = InferenceRuntime(model_path="missing_model.joblib", metadata_path="missing_metadata.json", preprocessing_path="missing_preprocessing.joblib")
    try:
        runtime.load()
    except FileNotFoundError:
        return
    raise AssertionError("Expected a missing-artifact error when the model file is absent.")
