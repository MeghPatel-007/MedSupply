# Stateless AI Engine with Browser-Held Simulation State

`ai_engine` (`POST /analyze`) is pure and stateless: it receives the current inventory, batch, and surge snapshot and returns forecasts, risk flags, recommendations, and explanations. Mutable simulation state (approved Lateral Transfers, Procurement Orders, and updated Batch quantities) lives in the browser session with a Reset Simulation action, rather than in FastAPI memory or a database.

This keeps Cloud Run deployment single-container and database-free while making `ai_engine` deterministic and trivial to unit-test, at the cost of not persisting simulation edits across browser reloads or sharing them across concurrent users.
