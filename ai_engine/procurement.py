"""FR-4 procurement sizing.

Pure: reads a snapshot plus its forecasts and transfer inflows, and returns
supplier orders. Nothing here mutates inventory (see ADR-0001).
"""

from __future__ import annotations

from ai_engine.explainer import procurement_explanation
from ai_engine.planning import (
    COMPARISON_TOLERANCE,
    MIN_ORDER_UNITS,
    REVIEW_PERIOD_DAYS,
    reorder_point,
)
from ai_engine.schemas import (
    BaselineResponse,
    LateralTransfer,
    MedicineForecast,
    ProcurementOrder,
)


def plan_procurement(
    snapshot: BaselineResponse,
    forecasts: list[MedicineForecast],
    transfers: list[LateralTransfer],
    surge_multiplier: float,
) -> list[ProcurementOrder]:
    """FR-4: size supplier orders against stock plus transfer inflows, never both."""
    resources = {(record.facility_id, record.medicine_id): record for record in snapshot.inventory}
    inflow: dict[tuple[str, str], float] = {}
    for transfer in transfers:
        key = (transfer.recipient_facility_id, transfer.medicine_id)
        inflow[key] = inflow.get(key, 0.0) + transfer.quantity

    orders: list[ProcurementOrder] = []
    for forecast in forecasts:
        key = (forecast.facility_id, forecast.medicine_id)
        record = resources[key]
        rop = reorder_point(forecast)
        transfer_inflow = inflow.get(key, 0.0)
        projected = (
            forecast.on_hand
            + record.pipeline_inventory
            + transfer_inflow
            - forecast.projected_waste_units
        )
        if projected > rop + COMPARISON_TOLERANCE:
            continue

        target = forecast.predicted_daily_demand * (
            forecast.lead_time_days + REVIEW_PERIOD_DAYS
        ) + forecast.safety_stock
        order_qty = max(0.0, target - projected)
        if order_qty < MIN_ORDER_UNITS:
            continue

        order = ProcurementOrder(
            order_id=f"PO-{forecast.medicine_id}-{forecast.facility_id}",
            facility_id=forecast.facility_id,
            facility_name=forecast.facility_name,
            medicine_id=forecast.medicine_id,
            medicine_name=forecast.medicine_name,
            reorder_point=rop,
            order_qty=order_qty,
            on_hand=forecast.on_hand,
            pipeline_inventory=record.pipeline_inventory,
            transfer_inflow=transfer_inflow,
            projected_waste=forecast.projected_waste_units,
            target_stock=target,
            lead_time_days=forecast.lead_time_days,
        )
        orders.append(
            order.model_copy(
                update={
                    "explanation": procurement_explanation(
                        order=order,
                        forecast=forecast,
                        surge_multiplier=surge_multiplier,
                    )
                }
            )
        )

    return orders
