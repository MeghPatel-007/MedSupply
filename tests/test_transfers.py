from fastapi.testclient import TestClient

from ai_engine.main import app
from factories import record, snapshot

client = TestClient(app)


def analyze(body: dict | None = None) -> dict:
    response = client.post("/analyze", json=body or {})
    assert response.status_code == 200, response.text
    return response.json()


def transfers_for(body: dict) -> list[dict]:
    return analyze(body)["transfers"]


def test_baseline_proposes_a_lateral_transfer_from_facility_b_to_facility_a():
    transfers = analyze()["transfers"]

    assert len(transfers) == 1

    transfer = transfers[0]
    assert transfer["medicine_id"] == "X"
    assert transfer["donor_facility_id"] == "B"
    assert transfer["recipient_facility_id"] == "A"
    assert transfer["quantity"] == 4.75
    assert transfer["rank"] == 1


def test_fefo_draws_the_earliest_expiring_usable_batch_first():
    body = {
        "snapshot": snapshot(
            [
                record(
                    "A",
                    "X",
                    safety_stock=6,
                    avg_daily_demand=7.0,
                    batches=[("A-X-01", 1, 200)],
                ),
                record(
                    "B",
                    "X",
                    safety_stock=10,
                    avg_daily_demand=0.1,
                    batches=[("B-X-01", 20, 150), ("B-X-02", 20, 40)],
                ),
            ]
        )
    }

    transfer = transfers_for(body)[0]

    assert transfer["batch_ids"] == ["B-X-02", "B-X-01"]
    assert transfer["quantity"] == 26


def test_donor_never_drops_below_its_safety_stock():
    body = {
        "snapshot": snapshot(
            [
                record("A", "X", safety_stock=6, avg_daily_demand=10.0, batches=[("A-X-01", 0, 200)]),
                record("B", "X", safety_stock=10, avg_daily_demand=0.1, batches=[("B-X-01", 10, 150)]),
            ]
        )
    }

    assert transfers_for(body) == []


def test_transfer_quantity_is_capped_by_the_donor_surplus():
    body = {
        "snapshot": snapshot(
            [
                record("A", "X", safety_stock=6, avg_daily_demand=10.0, batches=[("A-X-01", 0, 200)]),
                record("B", "X", safety_stock=30, avg_daily_demand=0.1, batches=[("B-X-01", 40, 150)]),
            ]
        )
    }

    transfer = transfers_for(body)[0]

    assert transfer["quantity"] == 10


def test_batches_too_short_lived_for_transit_are_never_donated():
    body = {
        "snapshot": snapshot(
            [
                record("A", "X", safety_stock=6, avg_daily_demand=10.0, batches=[("A-X-01", 0, 200)]),
                record(
                    "B",
                    "X",
                    safety_stock=0,
                    avg_daily_demand=0.1,
                    # 3 days left cannot survive 1 transit day + 3 usable days.
                    batches=[("B-X-01", 40, 3), ("B-X-02", 20, 10)],
                ),
            ]
        )
    }

    transfer = transfers_for(body)[0]

    assert transfer["batch_ids"] == ["B-X-02"]
    assert transfer["quantity"] == 20


def test_transfer_below_one_usable_unit_is_not_recommended():
    body = {
        "snapshot": snapshot(
            [
                record(
                    "A",
                    "X",
                    avg_daily_demand=10.0,
                    batches=[("A-X-01", 0, 200)],
                ),
                record(
                    "B",
                    "X",
                    avg_daily_demand=0.1,
                    batches=[("B-X-01", 0.5, 150), ("B-X-02", 1, 3)],
                ),
            ]
        )
    }

    assert transfers_for(body) == []
