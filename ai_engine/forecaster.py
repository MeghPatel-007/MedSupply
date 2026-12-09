"""FR-1 predictive stockout intelligence and FR-2 medicine expiry intelligence."""

import numpy as np

from ai_engine.explainer import alert_explanation
from ai_engine.planning import days_of_inventory
from ai_engine.procurement import plan_procurement
from ai_engine.transfers import plan_transfers
from ai_engine.schemas import (
    AnalysisResponse,
    BatchProjection,
    BaselineResponse,
    ForecastParameters,
    InventoryRecord,
    MedicineForecast,
    NetworkKpis,
)


def predicted_daily_demand(record: InventoryRecord, surge_multiplier: float) -> float:
    """FR-1: D_pred = D_recent * trend * SurgeMultiplier."""
    return float(record.avg_daily_demand * record.demand_trend * surge_multiplier)


def project_batches(
    record: InventoryRecord,
    demand: float,
    parameters: ForecastParameters,
) -> list[BatchProjection]:
    """FR-2: usable units before expiry versus projected waste, computed across all batches."""
    if not record.batches:
        return []

    quantities = np.array([batch.quantity for batch in record.batches], dtype=np.float64)
    days_to_expiry = np.array(
        [batch.days_to_expiry for batch in record.batches], dtype=np.float64
    )
    usable_days = np.maximum(0.0, days_to_expiry - parameters.e_min_usable)
    usable = np.minimum(quantities, demand * usable_days)
    waste = np.maximum(0.0, quantities - usable)

    return [
        BatchProjection(
            batch_id=batch.batch_id,
            quantity=float(batch.quantity),
            days_to_expiry=float(batch.days_to_expiry),
            usable_units=float(usable[index]),
            waste_units=float(waste[index]),
            waste_risk=bool(waste[index] > parameters.epsilon),
        )
        for index, batch in enumerate(record.batches)
    ]


def build_forecasts(
    snapshot: BaselineResponse,
    surge_multiplier: float,
    parameters: ForecastParameters,
) -> list[MedicineForecast]:
    """FR-1 and FR-2: one forecast row per inventory record in the snapshot."""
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
        batch_projections = project_batches(record, demand, parameters)
        waste_units = float(sum(projection.waste_units for projection in batch_projections))

        forecast = MedicineForecast(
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
            batch_projections=batch_projections,
            projected_waste_units=waste_units,
            waste_risk=waste_units > parameters.epsilon,
        )
        if forecast.stockout_risk or forecast.waste_risk:
            forecast = forecast.model_copy(
                update={"explanation": alert_explanation(forecast, surge_multiplier)}
            )
        forecasts.append(forecast)

    return forecasts


def summarize(snapshot: BaselineResponse, forecasts: list[MedicineForecast]) -> NetworkKpis:
    """Headline counters across the network for the KPI band."""
    return NetworkKpis(
        facilities=len(snapshot.facilities),
        medicines=len(snapshot.medicines),
        stockout_risks=sum(1 for forecast in forecasts if forecast.stockout_risk),
        waste_risk_batches=sum(
            1
            for forecast in forecasts
            for projection in forecast.batch_projections
            if projection.waste_risk
        ),
        projected_waste_units=float(
            sum(forecast.projected_waste_units for forecast in forecasts)
        ),
        units_on_hand=float(sum(forecast.on_hand for forecast in forecasts)),
    )


def analyze(snapshot: BaselineResponse, surge_multiplier: float) -> AnalysisResponse:
    """Run the stateless pipeline: forecast, redistribute, then procure."""
    forecasts = build_forecasts(snapshot, surge_multiplier, snapshot.parameters)
    transfers = plan_transfers(snapshot, forecasts, surge_multiplier)
    return AnalysisResponse(
        surge_multiplier=surge_multiplier,
        kpis=summarize(snapshot, forecasts),
        forecasts=forecasts,
        transfers=transfers,
        procurement_orders=plan_procurement(snapshot, forecasts, transfers, surge_multiplier),
    )
