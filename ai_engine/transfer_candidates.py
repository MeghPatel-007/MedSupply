"""FR-3 lateral transfer candidates and their deterministic ranking."""

from dataclasses import dataclass

from ai_engine.fefo import draw_fefo, usable_batches
from ai_engine.network import distance_between
from ai_engine.planning import MIN_TRANSFER_UNITS, reorder_point
from ai_engine.schemas import BaselineResponse, InventoryRecord, MedicineForecast


@dataclass
class TransferCandidate:
    """One donor and recipient pair for a Medicine, before greedy allocation."""

    medicine_id: str
    donor: MedicineForecast
    recipient: MedicineForecast
    need: float
    urgency: float
    waste_prevented: float
    distance_km: float


def waste_by_batch(forecast: MedicineForecast) -> dict[str, float]:
    """Waste units per Batch, so a draw can report how much waste it prevents."""
    return {
        projection.batch_id: projection.waste_units
        for projection in forecast.batch_projections
    }


def transfer_candidates(
    snapshot: BaselineResponse,
    forecasts: list[MedicineForecast],
    records: dict[tuple[str, str], InventoryRecord],
) -> list[TransferCandidate]:
    """Every donor/recipient pair that could move stock to a deficit recipient."""
    facilities = {facility.id: facility for facility in snapshot.facilities}
    index = {(row.facility_id, row.medicine_id): row for row in forecasts}
    parameters = snapshot.parameters
    candidates: list[TransferCandidate] = []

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
                waste = waste_by_batch(donor_row)
                candidates.append(
                    TransferCandidate(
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


def rank_key(candidate: TransferCandidate) -> tuple[float, float, float, str, str, str]:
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
