"""FR-1 predictive stockout intelligence."""

from ai_engine.schemas import (
    AnalysisResponse,
    BaselineResponse,
    ForecastParameters,
    InventoryRecord,
    MedicineForecast,
)

import numpy as np


def predicted_daily_demand(
    record: InventoryRecord, surge_multiplier: float
) -> float:
    """FR-1: D_pred = D_recent * trend * SurgeMultiplier."""
    return float(
        np.float64(record.avg_daily_demand) * record.demand_trend * surge_multiplier
    )


def days_of_inventory(on_hand: float, demand: float, epsilon: float) -> float:
    """FR-1: DOI = I / max(D_pred, epsilon), so a silent facility never divides by zero."""
    return float(on_hand / np.maximum(demand, epsilon))


def build_forecasts(
    snapshot: BaselineResponse,
    surge_multiplier: float,
    parameters: ForecastParameters,
) -> list[MedicineForecast]:
    facilities = {facility.id: facility for facility in snapshot.facilities}
    medicines = {medicine.id: medicine for medicine in snapshot.medicines}

    forecasts: list[MedicineForecast] = []
    for record in snapshot.inventory:
        facility = facilities[record.facility_id]
        medicine = medicines[record.medicine_id]
        on_hand = float(sum(batch.quantity for batch in record.batches))
        demand = predicted_daily_demand(record, surge_multiplier)
        doi = days_of_inventory(on_hand, demand, parameters.epsilon)
        threshold = record.lead_time_days + parameters.buffer_days

        forecasts.append(
            MedicineForecast(
                facility_id=facility.id,
                facility_name=facility.name,
                medicine_id=medicine.id,
                medicine_name=medicine.name,
                requires_cold_chain=medicine.requires_cold_chain,
                on_hand=on_hand,
                predicted_daily_demand=demand,
                days_of_inventory=doi,
                lead_time_days=record.lead_time_days,
                safety_stock=record.safety_stock,
                stockout_threshold_days=threshold,
                stockout_risk=doi <= threshold,
                days_until_stockout=doi,
            )
        )

    return forecasts


def analyze(
    snapshot: BaselineResponse, surge_multiplier: float
) -> AnalysisResponse:
    return AnalysisResponse(
        surge_multiplier=surge_multiplier,
        forecasts=build_forecasts(snapshot, surge_multiplier, snapshot.parameters),
    )
