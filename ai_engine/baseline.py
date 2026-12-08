"""Deterministic baseline dataset for the 3x3 network.

Calibrated around the Medicine X scenario in PRD section 4:

* Facility A holds 5 units of a 1.25 units/day medicine -> 4.0 days DOI stockout risk.
* Facility B holds 100 units and a 40-unit batch expiring in 12 days -> surplus plus waste risk.
* Facility C holds 20 units -> stable.

Medicines Y (cold chain) and Z are calm at a 1.0 Surge Multiplier and cross their
stockout thresholds as the multiplier rises, so the what-if simulation is meaningful.

Facility C has no cold-chain equipment, so it can never receive or donate Medicine Y.
That keeps the FR-3 cold-chain constraint live: C's Medicine Y deficit has to be
procured rather than transferred.
"""

from ai_engine.schemas import (
    BaselineResponse,
    Batch,
    Facility,
    ForecastParameters,
    InventoryRecord,
    Medicine,
)

FACILITIES = [
    Facility(id="A", name="Facility A", has_cold_chain=True),
    Facility(id="B", name="Facility B", has_cold_chain=True),
    Facility(id="C", name="Facility C", has_cold_chain=False),
]

MEDICINES = [
    Medicine(id="X", name="Medicine X", requires_cold_chain=False),
    Medicine(id="Y", name="Medicine Y", requires_cold_chain=True),
    Medicine(id="Z", name="Medicine Z", requires_cold_chain=False),
]

INVENTORY = [
    InventoryRecord(
        facility_id="A",
        medicine_id="X",
        lead_time_days=3,
        safety_stock=6,
        avg_daily_demand=1.25,
        demand_trend=1.0,
        batches=[Batch(batch_id="A-X-01", quantity=5, days_to_expiry=120)],
    ),
    InventoryRecord(
        facility_id="B",
        medicine_id="X",
        lead_time_days=3,
        safety_stock=20,
        avg_daily_demand=0.6,
        demand_trend=1.0,
        batches=[
            Batch(batch_id="B-X-01", quantity=60, days_to_expiry=180),
            Batch(batch_id="B-X-02", quantity=40, days_to_expiry=12),
        ],
    ),
    InventoryRecord(
        facility_id="C",
        medicine_id="X",
        lead_time_days=4,
        safety_stock=8,
        avg_daily_demand=0.5,
        demand_trend=1.0,
        batches=[Batch(batch_id="C-X-01", quantity=20, days_to_expiry=150)],
    ),
    InventoryRecord(
        facility_id="A",
        medicine_id="Y",
        lead_time_days=3,
        safety_stock=24,
        avg_daily_demand=2.5,
        demand_trend=1.0,
        batches=[Batch(batch_id="A-Y-01", quantity=80, days_to_expiry=60)],
    ),
    InventoryRecord(
        facility_id="B",
        medicine_id="Y",
        lead_time_days=5,
        safety_stock=6,
        avg_daily_demand=1.0,
        demand_trend=1.0,
        batches=[Batch(batch_id="B-Y-01", quantity=10, days_to_expiry=45)],
    ),
    InventoryRecord(
        facility_id="C",
        medicine_id="Y",
        lead_time_days=5,
        safety_stock=4,
        avg_daily_demand=1.2,
        demand_trend=1.0,
        batches=[Batch(batch_id="C-Y-01", quantity=15, days_to_expiry=30)],
    ),
    InventoryRecord(
        facility_id="A",
        medicine_id="Z",
        lead_time_days=4,
        safety_stock=6,
        avg_daily_demand=1.0,
        demand_trend=1.0,
        batches=[Batch(batch_id="A-Z-01", quantity=20, days_to_expiry=200)],
    ),
    InventoryRecord(
        facility_id="B",
        medicine_id="Z",
        lead_time_days=4,
        safety_stock=5,
        avg_daily_demand=1.0,
        demand_trend=1.0,
        batches=[Batch(batch_id="B-Z-01", quantity=15, days_to_expiry=180)],
    ),
    InventoryRecord(
        facility_id="C",
        medicine_id="Z",
        lead_time_days=4,
        safety_stock=30,
        avg_daily_demand=1.5,
        demand_trend=1.0,
        batches=[Batch(batch_id="C-Z-01", quantity=120, days_to_expiry=240)],
    ),
]

PARAMETERS = ForecastParameters()

# FR-3 transfer cost and shelf-life budget for the simulated road network.
# Symmetric because every transfer uses the same road in either direction.
TRANSIT_DAYS = 1.0
UNKNOWN_DISTANCE_KM = 999.0
FACILITY_DISTANCES: dict[frozenset[str], float] = {
    frozenset(("A", "B")): 45.0,
    frozenset(("B", "C")): 60.0,
    frozenset(("A", "C")): 105.0,
}


def baseline() -> BaselineResponse:
    """Return a fresh copy of the calibrated baseline snapshot."""
    return BaselineResponse(
        facilities=FACILITIES,
        medicines=MEDICINES,
        inventory=INVENTORY,
        parameters=PARAMETERS,
    )
