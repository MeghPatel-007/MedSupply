"""FastAPI application for the stateless MedSupply AI engine.

The engine holds no mutable state: every request carries its own inventory
snapshot (or accepts the deterministic baseline) and the response is a pure
function of that input. See ADR-0001.
"""

from fastapi import FastAPI

from ai_engine import baseline as baseline_dataset
from ai_engine import forecaster
from ai_engine.schemas import AnalysisResponse, AnalyzeRequest, BaselineResponse

app = FastAPI(
    title="MedSupply AI Engine",
    version="0.1.0",
    description="Stateless stockout and expiry intelligence for a 3x3 medicine network.",
)


@app.get("/health")
def health() -> dict[str, str]:
    """Readiness probe used by the container and the Next.js BFF."""
    return {"status": "ok"}


@app.get("/baseline", response_model=BaselineResponse)
def get_baseline() -> BaselineResponse:
    """Single source of truth for the deterministic 3x3 network."""
    return baseline_dataset.baseline()


@app.post("/analyze", response_model=AnalysisResponse)
def post_analyze(request: AnalyzeRequest) -> AnalysisResponse:
    """Forecast stockout and expiry risk for the supplied snapshot."""
    snapshot = request.snapshot or baseline_dataset.baseline()
    return forecaster.analyze(snapshot, request.surge_multiplier)
