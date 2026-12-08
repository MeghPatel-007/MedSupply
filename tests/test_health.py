from fastapi.testclient import TestClient

from ai_engine.main import app

client = TestClient(app)


def test_health_reports_service_ready():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
