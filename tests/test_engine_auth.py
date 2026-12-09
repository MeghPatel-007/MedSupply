"""API authentication tests for the deployed engine boundary."""

import pytest
from fastapi.testclient import TestClient

from ai_engine.main import app

client = TestClient(app)


@pytest.mark.parametrize(
    ("path", "method"),
    [("/baseline", "get"), ("/analyze", "post")],
)
def test_engine_data_routes_require_the_configured_bearer_token(
    monkeypatch: pytest.MonkeyPatch,
    path: str,
    method: str,
) -> None:
    """Data endpoints reject missing tokens and accept the shared deployment token."""
    monkeypatch.setenv("AI_ENGINE_TOKEN", "test-engine-token")
    request = getattr(client, method)
    kwargs = {"json": {}} if method == "post" else {}

    assert request(path, **kwargs).status_code == 401
    authorized = request(
        path,
        headers={"Authorization": "Bearer test-engine-token"},
        **kwargs,
    )
    assert authorized.status_code == 200


def test_required_token_missing_fails_closed_but_health_stays_public(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Production-like deployments fail closed when token configuration is missing."""
    monkeypatch.delenv("AI_ENGINE_TOKEN", raising=False)
    monkeypatch.setenv("MEDSUPPLY_ENGINE_REQUIRE_TOKEN", "1")

    assert client.get("/baseline").status_code == 503
    assert client.get("/health").status_code == 200
