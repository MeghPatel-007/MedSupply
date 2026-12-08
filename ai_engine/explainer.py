"""FR-5 decision intelligence: structured Why / Affected / Outcome explanations.

Every alert, Lateral Transfer and Procurement Order leaves here with the same
shape, so the dashboard never has to infer reasoning from numbers alone.
"""

from ai_engine.schemas import (
    Explanation,
    LateralTransfer,
    MedicineForecast,
    ProcurementOrder,
)


def _round(value: float) -> float:
    return round(float(value), 4)


def _days_of_inventory_after(units: float, demand: float, epsilon: float) -> float:
    """Mirror FR-1 so a silent facility still reports finite days of inventory."""
    return units / max(demand, epsilon)


def alert_explanation(forecast: MedicineForecast, surge_multiplier: float) -> Explanation:
    """Why one facility/medicine pair is a stockout or expiry alert."""
    factors: list[str] = []
    why = (
        f"{forecast.facility_name} / {forecast.medicine_name} projects "
        f"{forecast.days_of_inventory:.1f} days of inventory against a "
        f"{forecast.stockout_threshold_days:.1f}-day lead-time threshold at "
        f"{surge_multiplier:.2f}x Surge Multiplier."
    )
    outcomes: list[str] = []

    if forecast.stockout_risk:
        factors.append("stockout_risk")
        outcomes.append(
            f"A Lateral Transfer or Procurement Order restores days of inventory above "
            f"{forecast.stockout_threshold_days:.1f} days."
        )
    if forecast.waste_risk:
        factors.append("waste_risk")
        why += (
            f" {forecast.projected_waste_units:.1f} units are projected to expire "
            f"before they can be consumed."
        )
        outcomes.append(
            f"Redistributing the near-expiry batch prevents "
            f"{forecast.projected_waste_units:.1f} units of waste."
        )

    return Explanation(
        kind="forecast_alert",
        why=why,
        factors=factors,
        affected_facilities=[forecast.facility_id],
        affected_medicines=[forecast.medicine_id],
        expected_outcome=" ".join(outcomes),
        metrics={
            "days_of_inventory": _round(forecast.days_of_inventory),
            "stockout_threshold_days": _round(forecast.stockout_threshold_days),
            "predicted_daily_demand": _round(forecast.predicted_daily_demand),
            "projected_waste_units": _round(forecast.projected_waste_units),
        },
    )


def transfer_explanation(
    transfer: LateralTransfer,
    donor: MedicineForecast,
    recipient: MedicineForecast,
    donor_surplus: float,
    surge_multiplier: float,
    epsilon: float,
) -> Explanation:
    """Why this donor/recipient pair, which batch went FEFO, and what changes."""
    factors = ["recipient_stockout_risk", "donor_surplus_above_safety_stock", "fefo_batch_selection"]
    if transfer.expiry_waste_prevented > 0:
        factors.append("near_expiry_waste_prevented")
    if recipient.requires_cold_chain:
        factors.append("cold_chain_compatible")

    why = (
        f"{recipient.facility_name} / {recipient.medicine_name} projects "
        f"{recipient.days_of_inventory:.1f} days of inventory against a "
        f"{recipient.stockout_threshold_days:.1f}-day threshold at "
        f"{surge_multiplier:.2f}x Surge Multiplier, while "
        f"{donor.facility_name} holds {donor_surplus:.1f} units above its Safety Stock of "
        f"{donor.safety_stock:.1f}. Drawing {transfer.quantity:.2f} units first-expired-first-out "
        f"from batch {', '.join(transfer.batch_ids)} and moving them "
        f"{transfer.distance_km:.0f} km in {transfer.transit_days:.0f} day(s) prevents "
        f"{transfer.expiry_waste_prevented:.1f} units from expiring."
    )
    days_of_inventory_after = _days_of_inventory_after(
        recipient.on_hand + transfer.quantity, recipient.predicted_daily_demand, epsilon
    )

    return Explanation(
        kind="lateral_transfer",
        why=why,
        factors=factors,
        affected_facilities=[transfer.donor_facility_id, transfer.recipient_facility_id],
        affected_medicines=[transfer.medicine_id],
        expected_outcome=(
            f"{transfer.quantity:.2f} units reach {transfer.recipient_facility_name} in "
            f"{transfer.transit_days:.0f} day(s), lifting days of inventory to "
            f"{days_of_inventory_after:.1f} while {transfer.donor_facility_name} stays at or above its "
            f"Safety Stock."
        ),
        metrics={
            "units_moved": _round(transfer.quantity),
            "expiry_waste_prevented": _round(transfer.expiry_waste_prevented),
            "recipient_days_of_inventory_after": _round(days_of_inventory_after),
            "distance_km": _round(transfer.distance_km),
            "transit_days": _round(transfer.transit_days),
            "recipient_urgency": _round(transfer.recipient_urgency),
        },
    )


def procurement_explanation(
    order: ProcurementOrder,
    forecast: MedicineForecast,
    surge_multiplier: float,
) -> Explanation:
    """Why the residual shortage remains after transfers, and what to order."""
    factors = ["below_reorder_point"]
    if order.transfer_inflow > 0:
        factors.append("transfer_inflow_netted")
    if order.projected_waste > 0:
        factors.append("expiry_waste_netted")
    if forecast.stockout_risk:
        factors.append("stockout_risk")

    projected = (
        order.on_hand + order.pipeline_inventory + order.transfer_inflow - order.projected_waste
    )
    why = (
        f"{order.facility_name} / {order.medicine_name} projects {projected:.2f} units of cover "
        f"against a Reorder Point of {order.reorder_point:.2f} at "
        f"{surge_multiplier:.2f}x Surge Multiplier."
    )
    if order.transfer_inflow > 0:
        why += (
            f" The {order.transfer_inflow:.2f} units recommended for lateral transfer are netted "
            f"out first, so the same shortage is never ordered twice."
        )
    if order.projected_waste > 0:
        why += f" {order.projected_waste:.1f} units of projected expiry waste are excluded."

    return Explanation(
        kind="procurement_order",
        why=why,
        factors=factors,
        affected_facilities=[order.facility_id],
        affected_medicines=[order.medicine_id],
        expected_outcome=(
            f"Order {order.order_qty:.2f} units to reach {order.target_stock:.2f} units of "
            f"cover; the supplier lead time is {order.lead_time_days:.0f} day(s)."
        ),
        metrics={
            "order_qty": _round(order.order_qty),
            "reorder_point": _round(order.reorder_point),
            "projected_units": _round(projected),
            "target_stock": _round(order.target_stock),
            "transfer_inflow": _round(order.transfer_inflow),
            "projected_waste": _round(order.projected_waste),
            "lead_time_days": _round(order.lead_time_days),
        },
    )
