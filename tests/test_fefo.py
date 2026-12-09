"""Unit tests for FEFO batch selection (ai_engine.fefo)."""

from ai_engine.fefo import draw_fefo, usable_batches
from ai_engine.schemas import Batch, InventoryRecord


def make_record(batches) -> InventoryRecord:
    return InventoryRecord(
        facility_id="A",
        medicine_id="X",
        lead_time_days=3,
        safety_stock=0,
        avg_daily_demand=1.0,
        demand_trend=1.0,
        batches=batches,
    )


def test_usable_batches_requires_transit_days_plus_usable_margin():
    """Batch must survive one transit day plus the e_min_usable margin."""
    record = make_record(
        [
            Batch(batch_id="short", quantity=10, days_to_expiry=3),  # 3 < 1 + 3
            Batch(batch_id="ok", quantity=10, days_to_expiry=4),  # 4 >= 1 + 3
        ]
    )
    usable = usable_batches(record, 3.0)
    assert [batch.batch_id for batch in usable] == ["ok"]


def test_draw_fefo_skips_zero_quantity_eligible_batch():
    """A zero-quantity eligible batch is skipped (covers the take <= 0 branch)."""
    # Same expiry, so batch_id breaks the tie: "A-X-00" sorts before "A-X-01".
    record = make_record(
        [
            Batch(batch_id="A-X-00", quantity=0, days_to_expiry=10),
            Batch(batch_id="A-X-01", quantity=5, days_to_expiry=10),
        ]
    )
    draws = draw_fefo(record, 3, 3.0)
    assert [(batch.batch_id, take) for batch, take in draws] == [("A-X-01", 3.0)]


def test_draw_fefo_returns_empty_when_no_eligible_batches():
    """All batches too short-lived for transit yields no draws."""
    record = make_record(
        [Batch(batch_id="short", quantity=10, days_to_expiry=2)]  # 2 < 1 + 3
    )
    assert draw_fefo(record, 3, 3.0) == []
