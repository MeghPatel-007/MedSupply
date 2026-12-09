"""Request and response contracts for the stateless AI engine."""

from typing import Self

from pydantic import BaseModel, Field, model_validator

from ai_engine.config import (
    DEFAULT_BUFFER_DAYS,
    DEFAULT_E_MIN_USABLE,
    DEFAULT_EPSILON,
    DEFAULT_SURGE_MULTIPLIER,
)


class Batch(BaseModel):
    """A distinct batch of a medicine at a facility."""

    batch_id: str
    quantity: float = Field(ge=0, description="Units physically on the shelf.")
    days_to_expiry: float = Field(ge=0, description="Remaining shelf life in days.")


class Facility(BaseModel):
    """A healthcare site that holds inventory and consumes stock daily."""

    id: str
    name: str
    has_cold_chain: bool


class Medicine(BaseModel):
    """A pharmaceutical product tracked at every facility."""

    id: str
    name: str
    requires_cold_chain: bool = False


class InventoryRecord(BaseModel):
    """One facility/medicine inventory snapshot."""

    facility_id: str
    medicine_id: str
    lead_time_days: float = Field(gt=0)
    safety_stock: float = Field(ge=0)
    avg_daily_demand: float = Field(ge=0)
    demand_trend: float = Field(gt=0)
    pipeline_inventory: float = Field(default=0.0, ge=0)
    batches: list[Batch] = Field(default_factory=list)


class ForecastParameters(BaseModel):
    """Network-wide thresholds used by the FR-1 and FR-2 formulas."""

    buffer_days: float = DEFAULT_BUFFER_DAYS
    e_min_usable: float = DEFAULT_E_MIN_USABLE
    epsilon: float = DEFAULT_EPSILON


class BaselineResponse(BaseModel):
    """Deterministic 3x3 network snapshot that anchors every simulation."""

    facilities: list[Facility]
    medicines: list[Medicine]
    inventory: list[InventoryRecord]
    parameters: ForecastParameters = Field(default_factory=ForecastParameters)

    @model_validator(mode="after")
    def _require_known_inventory_references(self) -> Self:
        """Reject inventory rows that name an unknown or duplicated Facility/Medicine."""
        facility_ids = {facility.id for facility in self.facilities}
        medicine_ids = {medicine.id for medicine in self.medicines}
        seen: set[tuple[str, str]] = set()
        for record in self.inventory:
            if record.facility_id not in facility_ids:
                raise ValueError(f"Unknown facility_id: {record.facility_id!r}.")
            if record.medicine_id not in medicine_ids:
                raise ValueError(f"Unknown medicine_id: {record.medicine_id!r}.")
            key = (record.facility_id, record.medicine_id)
            if key in seen:
                raise ValueError(f"Duplicate inventory record for {key}.")
            seen.add(key)
        return self


class Explanation(BaseModel):
    """FR-5 structured Why / Affected / Outcome explanation.

    Prose stays readable while `factors` and `metrics` keep the reasoning
    machine-readable for ranking and later approval tickets.
    """

    kind: str
    why: str
    factors: list[str] = Field(default_factory=list)
    affected_facilities: list[str] = Field(default_factory=list)
    affected_medicines: list[str] = Field(default_factory=list)
    expected_outcome: str
    metrics: dict[str, float] = Field(default_factory=dict)


class BatchProjection(BaseModel):
    """FR-2 outcome for one batch: usable units versus projected waste."""

    batch_id: str
    quantity: float
    days_to_expiry: float
    usable_units: float
    waste_units: float
    waste_risk: bool


class MedicineForecast(BaseModel):
    """FR-1 and FR-2 forecast for one facility/medicine pair."""

    facility_id: str
    facility_name: str
    medicine_id: str
    medicine_name: str
    requires_cold_chain: bool
    on_hand: float
    predicted_daily_demand: float
    days_of_inventory: float
    lead_time_days: float
    safety_stock: float
    stockout_threshold_days: float
    stockout_risk: bool
    days_until_stockout: float
    batch_projections: list[BatchProjection]
    projected_waste_units: float
    waste_risk: bool
    explanation: Explanation | None = None


class NetworkKpis(BaseModel):
    """Headline counters for the KPI Bento row."""

    facilities: int
    medicines: int
    stockout_risks: int
    waste_risk_batches: int
    projected_waste_units: float
    units_on_hand: float


class LateralTransfer(BaseModel):
    """FR-3 recommendation: move usable batch stock from a donor to a deficit facility."""

    transfer_id: str
    medicine_id: str
    medicine_name: str
    donor_facility_id: str
    donor_facility_name: str
    recipient_facility_id: str
    recipient_facility_name: str
    quantity: float
    batch_ids: list[str] = Field(
        default_factory=list, description="FEFO draw order, earliest-expiring batch first."
    )
    distance_km: float
    transit_days: float
    recipient_urgency: float
    expiry_waste_prevented: float
    rank: int
    explanation: Explanation | None = None


class ProcurementOrder(BaseModel):
    """FR-4 recommendation: supplier order sized after transfers are applied."""

    order_id: str
    facility_id: str
    facility_name: str
    medicine_id: str
    medicine_name: str
    reorder_point: float
    order_qty: float
    on_hand: float
    pipeline_inventory: float
    transfer_inflow: float
    projected_waste: float
    target_stock: float
    lead_time_days: float
    explanation: Explanation | None = None


class AnalyzeRequest(BaseModel):
    """Stateless analysis input: the current snapshot plus the scenario surge."""

    surge_multiplier: float = Field(default=DEFAULT_SURGE_MULTIPLIER, gt=0)
    snapshot: BaselineResponse | None = None


class AnalysisResponse(BaseModel):
    """Forecast rows and network KPIs returned for the supplied snapshot."""

    surge_multiplier: float
    kpis: NetworkKpis
    forecasts: list[MedicineForecast]
    transfers: list[LateralTransfer] = Field(default_factory=list)
    procurement_orders: list[ProcurementOrder] = Field(default_factory=list)
