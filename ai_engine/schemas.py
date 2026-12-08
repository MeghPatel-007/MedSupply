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
    parameters: ForecastParameters = Field(default_factory=ForecastParameters)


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


class NetworkKpis(BaseModel):
    """Headline counters for the KPI Bento row."""

    facilities: int
    medicines: int
    stockout_risks: int
    waste_risk_batches: int
    projected_waste_units: float
    units_on_hand: float


class AnalyzeRequest(BaseModel):
    """Stateless analysis input: the current snapshot plus the scenario surge."""

    surge_multiplier: float = Field(default=1.0, gt=0)
    snapshot: BaselineResponse | None = None


class AnalysisResponse(BaseModel):
    """Forecast rows and network KPIs returned for the supplied snapshot."""

    surge_multiplier: float
    kpis: NetworkKpis
    forecasts: list[MedicineForecast]
