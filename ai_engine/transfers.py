"""FR-3 lateral transfer allocation: greedily fill ranked candidates.

Pure: reads a snapshot plus its forecasts and returns recommendations. Nothing
here mutates inventory, because approvals are a later ticket (see ADR-0001).
"""

from __future__ import annotations

from ai_engine.explainer import transfer_explanation
from ai_engine.fefo import draw_fefo
from ai_engine.network import TRANSIT_DAYS
from ai_engine.planning import MIN_TRANSFER_UNITS
from ai_engine.schemas import (
    BaselineResponse,
    LateralTransfer,
    MedicineForecast,
)
from ai_engine.transfer_candidates import (
    rank_key,
    transfer_candidates,
    waste_by_batch,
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
    candidates = sorted(transfer_candidates(snapshot, forecasts, records), key=rank_key)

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

        waste = waste_by_batch(candidate.donor)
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
