"""Snapshot builders for engine tests.

Tests drive the HTTP seam only; these helpers shape request bodies instead of
stubbing engine internals.
"""

from collections.abc import Iterable


def record(
    facility_id: str,
    medicine_id: str,
    *,
    batches: Iterable[tuple[str, float, float]],
    lead_time_days: float = 3,
    safety_stock: float = 0,
    avg_daily_demand: float = 1.0,
    demand_trend: float = 1.0,
    pipeline_inventory: float = 0.0,
) -> dict:
    return {
        "facility_id": facility_id,
        "medicine_id": medicine_id,
        "lead_time_days": lead_time_days,
        "safety_stock": safety_stock,
        "avg_daily_demand": avg_daily_demand,
        "demand_trend": demand_trend,
        "pipeline_inventory": pipeline_inventory,
        "batches": [
            {"batch_id": batch_id, "quantity": quantity, "days_to_expiry": expiry}
            for batch_id, quantity, expiry in batches
        ],
    }


def snapshot(
    inventory: list[dict],
    *,
    facilities: Iterable[tuple[str, bool]] | None = None,
    medicines: Iterable[tuple[str, bool]] | None = None,
) -> dict:
    facility_rows = facilities or [("A", True), ("B", True), ("C", True)]
    medicine_rows = medicines or [("X", False), ("Y", True), ("Z", False)]
    return {
        "facilities": [
            {"id": facility_id, "name": f"Facility {facility_id}", "has_cold_chain": cold}
            for facility_id, cold in facility_rows
        ],
        "medicines": [
            {
                "id": medicine_id,
                "name": f"Medicine {medicine_id}",
                "requires_cold_chain": cold,
            }
            for medicine_id, cold in medicine_rows
        ],
        "inventory": inventory,
        "parameters": {"buffer_days": 2.0, "e_min_usable": 3.0, "epsilon": 0.01},
    }
