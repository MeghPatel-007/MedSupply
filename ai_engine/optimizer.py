"""FR-3 lateral redistribution and FR-4 procurement planning.

The optimizer is pure: it reads a snapshot plus its forecasts and returns
recommendations. Nothing here mutates inventory, because approvals are a later
ticket (see ADR-0001).
"""

from __future__ import annotations

from dataclasses import dataclass

from ai_engine.baseline import FACILITY_DISTANCES, UNKNOWN_DISTANCE_KM, TRANSIT_DAYS
from ai_engine.explainer import procurement_explanation, transfer_explanation
from ai_engine.schemas import (
    BaselineResponse,
    Batch,
    InventoryRecord,
    LateralTransfer,
    MedicineForecast,
    ProcurementOrder,
)

# A recommendation smaller than one unit is not worth an approval decision.
MIN_TRANSFER_UNITS = 1.0
MIN_ORDER_UNITS = 1.0

# FR-4 network defaults: one delivery day in transit, one day between reviews.
REVIEW_PERIOD_DAYS = 1.0
# Float slack so an exactly-at-threshold projection still triggers the formula.
COMPARISON_TOLERANCE = 1e-9


@dataclass
class _Candidate:
    medicine_id: str
    donor: MedicineForecast
    recipient: MedicineForecast
    need: float
    urgency: float
    waste_prevented: float
    distance_km: float


def reorder_point(forecast: MedicineForecast) -> float:
    """FR-4: ROP = D_pred * L + S_safe."""
    return forecast.predicted_daily_demand * forecast.lead_time_days + forecast.safety_stock


def distance_between(donor_id: str, recipient_id: str) -> float:
    """Road distance for the pair; an unlisted pair counts as far away."""
    return FACILITY_DISTANCES.get(frozenset((donor_id, recipient_id)), UNKNOWN_DISTANCE_KM)


def usable_batches(record: InventoryRecord, e_min_usable: float) -> list[Batch]:
    """Batches whose remaining shelf life survives transit plus the usability margin."""
    eligible = [
        batch
        for batch in record.batches
        if batch.days_to_expiry >= TRANSIT_DAYS + e_min_usable
    ]
    return sorted(eligible, key=lambda batch: (batch.days_to_expiry, batch.batch_id))


def draw_fefo(
    record: InventoryRecord, units: float, e_min_usable: float
) -> list[tuple[Batch, float]]:
    """FR-3: draw units first-expired, first-out from the donor's usable batches."""
    remaining = units
    draws: list[tuple[Batch, float]] = []
    for batch in usable_batches(record, e_min_usable):
        if remaining <= 0:
            break
        take = min(batch.quantity, remaining)
        if take <= 0:
            continue
        draws.append((batch, take))
        remaining -= take
    return draws


def _waste_rate(forecast: MedicineForecast) -> dict[str, float]:
    """Waste units per batch, so a draw can report how much waste it prevents."""
    return {
        projection.batch_id: projection.waste_units
        for projection in forecast.batch_projections
    }


def _candidates(
    snapshot: BaselineResponse,
    forecasts: list[MedicineForecast],
    records: dict[tuple[str, str], InventoryRecord],
) -> list[_Candidate]:
    facilities = {facility.id: facility for facility in snapshot.facilities}
    index = {(row.facility_id, row.medicine_id): row for row in forecasts}
    parameters = snapshot.parameters
    candidates: list[_Candidate] = []

    for medicine in snapshot.medicines:
        for recipient_id, recipient in facilities.items():
            recipient_row = index.get((recipient_id, medicine.id))
            if recipient_row is None:
                continue
            # FR-3 cold chain: a requirement without equipment on either end blocks the transfer.
            if medicine.requires_cold_chain and not recipient.has_cold_chain:
                continue
            need = reorder_point(recipient_row) - recipient_row.on_hand
            if need < MIN_TRANSFER_UNITS or not recipient_row.stockout_risk:
                continue

            urgency = max(
                0.0, recipient_row.stockout_threshold_days - recipient_row.days_of_inventory
            )
            for donor_id, donor in facilities.items():
                if donor_id == recipient_id:
                    continue
                if medicine.requires_cold_chain and not donor.has_cold_chain:
                    continue
                donor_row = index.get((donor_id, medicine.id))
                if donor_row is None:
                    continue

                # FR-3 safety stock floor: only the surplus above S_safe may leave.
                surplus = donor_row.on_hand - donor_row.safety_stock
                record = records[(donor_id, medicine.id)]
                eligible_units = sum(
                    batch.quantity for batch in usable_batches(record, parameters.e_min_usable)
                )
                quantity = min(surplus, eligible_units, need)
                if quantity < MIN_TRANSFER_UNITS:
                    continue

                draws = draw_fefo(record, quantity, parameters.e_min_usable)
                waste = _waste_rate(donor_row)
                candidates.append(
                    _Candidate(
                        medicine_id=medicine.id,
                        donor=donor_row,
                        recipient=recipient_row,
                        need=need,
                        urgency=urgency,
                        waste_prevented=sum(
                            min(take, waste.get(batch.batch_id, 0.0))
                            for batch, take in draws
                        ),
                        distance_km=distance_between(donor_id, recipient_id),
                    )
                )

    return candidates


def _rank_key(candidate: _Candidate) -> tuple[float, float, float, str, str, str]:
    """Deterministic FR-3 ranking: urgency desc, waste prevented desc, distance asc.

    Facility and medicine ids close the tuple so equal candidates always sort the
    same way on every call.
    """
    return (
        -candidate.urgency,
        -candidate.waste_prevented,
        candidate.distance_km,
        candidate.medicine_id,
        candidate.donor.facility_id,
        candidate.recipient.facility_id,
    )


def plan_transfers(
    snapshot: BaselineResponse,
    forecasts: list[MedicineForecast],
    surge_multiplier: float,
) -> list[LateralTransfer]:
    """Rank every candidate, then allocate greedily so no stock is promised twice."""
    parameters = snapshot.parameters
    records = {
        (record.facility_id, record.medicine_id): record for record in snapshot.inventory
    }
    candidates = sorted(_candidates(snapshot, forecasts, records), key=_rank_key)

    donor_left: dict[tuple[str, str], float] = {}
    recipient_left: dict[tuple[str, str], float] = {}
    transfers: list[LateralTransfer] = []

    for candidate in candidates:
        donor_key = (candidate.donor.facility_id, candidate.medicine_id)
        recipient_key = (candidate.recipient.facility_id, candidate.medicine_id)
        donor_available = donor_left.setdefault(
            donor_key, candidate.donor.on_hand - candidate.donor.safety_stock
        )
        recipient_need = recipient_left.setdefault(recipient_key, candidate.need)

        quantity = min(donor_available, recipient_need)
        if quantity < MIN_TRANSFER_UNITS:
            continue

        draws = draw_fefo(records[donor_key], quantity, parameters.e_min_usable)
        quantity = sum(take for _, take in draws)
        if quantity < MIN_TRANSFER_UNITS:
            continue

        waste = _waste_rate(candidate.donor)
        donor_left[donor_key] = donor_available - quantity
        recipient_left[recipient_key] = recipient_need - quantity
        transfer = LateralTransfer(
            transfer_id=f"LT-{candidate.medicine_id}-{candidate.donor.facility_id}-{candidate.recipient.facility_id}",
            medicine_id=candidate.medicine_id,
            medicine_name=candidate.recipient.medicine_name,
            donor_facility_id=candidate.donor.facility_id,
            donor_facility_name=candidate.donor.facility_name,
            recipient_facility_id=candidate.recipient.facility_id,
            recipient_facility_name=candidate.recipient.facility_name,
            quantity=quantity,
            batch_ids=[batch.batch_id for batch, _ in draws],
            distance_km=candidate.distance_km,
            transit_days=TRANSIT_DAYS,
            recipient_urgency=candidate.urgency,
            expiry_waste_prevented=sum(
                min(take, waste.get(batch.batch_id, 0.0)) for batch, take in draws
            ),
            rank=len(transfers) + 1,
        )
        transfers.append(
            transfer.model_copy(
                update={
                    "explanation": transfer_explanation(
                        transfer=transfer,
                        donor=candidate.donor,
                        recipient=candidate.recipient,
                        donor_surplus=candidate.donor.on_hand - candidate.donor.safety_stock,
                        surge_multiplier=surge_multiplier,
                        epsilon=parameters.epsilon,
                    )
                }
            )
        )

    return transfers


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
