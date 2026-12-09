"""Unit tests for forecast projection helpers (ai_engine.forecaster)."""

from ai_engine.forecaster import project_batches
from ai_engine.schemas import ForecastParameters, InventoryRecord


def make_record(batches) -> InventoryRecord:
    return InventoryRecord(
        facility_id="A",
        medicine_id="X",
        lead_time_days=3,
        safety_stock=0,
        avg_daily_demand=1.0,
        demand_trend=1.0,
        batches=batches,
    )


def test_project_batches_with_no_batches_returns_empty():
    """A record without batches projects nothing (covers the early return)."""
    assert project_batches(make_record([]), 1.0, ForecastParameters()) == []
