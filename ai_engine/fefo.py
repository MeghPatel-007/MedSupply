"""FR-3 batch selection: First-Expired, First-Out over usable Batch stock."""

from ai_engine.network import TRANSIT_DAYS
from ai_engine.schemas import Batch, InventoryRecord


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
