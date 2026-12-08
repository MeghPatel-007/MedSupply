"""Request and response contracts for the stateless AI engine."""

from pydantic import BaseModel, Field


class Batch(BaseModel):
    """A distinct lot of a medicine at a facility."""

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

    buffer_days: float = 2.0
    e_min_usable: float = 3.0
    epsilon: float = 0.01


class BaselineResponse(BaseModel):
    """Deterministic 3x3 network snapshot that anchors every simulation."""

    facilities: list[Facility]
    medicines: list[Medicine]
    inventory: list[InventoryRecord]
    parameters: ForecastParameters
