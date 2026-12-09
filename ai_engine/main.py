"""FastAPI application for the stateless MedSupply AI engine.

The engine holds no mutable state: every request carries its own inventory
snapshot (or accepts the deterministic baseline) and the response is a pure
function of that input. See ADR-0001.
"""

import hmac
import os

from fastapi import Depends, FastAPI, Header, HTTPException

from ai_engine import baseline as baseline_dataset
from ai_engine import forecaster
from ai_engine.schemas import AnalysisResponse, AnalyzeRequest, BaselineResponse

app = FastAPI(
    title="MedSupply AI Engine",
    version="0.1.0",
    description="Stateless stockout and expiry intelligence for a 3x3 medicine network.",
)


def require_engine_token(authorization: str | None = Header(default=None)) -> None:
    """Protect data endpoints with the shared BFF token when deployment requires it."""
    token = os.environ.get("AI_ENGINE_TOKEN")
    if not token:
        if os.environ.get("MEDSUPPLY_ENGINE_REQUIRE_TOKEN") == "1":
            raise HTTPException(status_code=503, detail="Engine authentication is not configured.")
        return

    if authorization is None or not hmac.compare_digest(authorization, f"Bearer {token}"):
        raise HTTPException(status_code=401, detail="Invalid engine credentials.")


@app.get("/health")
def health() -> dict[str, str]:
    """Readiness probe used by the container and the Next.js BFF."""
    return {"status": "ok"}


@app.get(
    "/baseline",
    response_model=BaselineResponse,
    dependencies=[Depends(require_engine_token)],
)
def get_baseline() -> BaselineResponse:
    """Single source of truth for the deterministic 3x3 network."""
    return baseline_dataset.baseline()


@app.post(
    "/analyze",
    response_model=AnalysisResponse,
    dependencies=[Depends(require_engine_token)],
)
def post_analyze(request: AnalyzeRequest) -> AnalysisResponse:
    """Forecast stockout and expiry risk for the supplied snapshot."""
    snapshot = request.snapshot or baseline_dataset.baseline()
    return forecaster.analyze(snapshot, request.surge_multiplier)
