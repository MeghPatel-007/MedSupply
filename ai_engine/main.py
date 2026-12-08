"""FastAPI application for the stateless MedSupply AI engine.

The engine holds no mutable state: every request carries its own inventory
snapshot (or accepts the deterministic baseline) and the response is a pure
function of that input. See ADR-0001.
"""

from fastapi import FastAPI

app = FastAPI(
    title="MedSupply AI Engine",
    version="0.1.0",
    description="Stateless stockout and expiry intelligence for a 3x3 medicine network.",
)


@app.get("/health")
def health() -> dict[str, str]:
    """Readiness probe used by the container and the Next.js BFF."""
    return {"status": "ok"}
