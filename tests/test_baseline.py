from fastapi.testclient import TestClient

from ai_engine.baseline import baseline as build_baseline
from ai_engine.main import app

client = TestClient(app)


def on_hand(baseline: dict, facility_id: str, medicine_id: str) -> float:
    record = next(
        item
        for item in baseline["inventory"]
        if item["facility_id"] == facility_id and item["medicine_id"] == medicine_id
    )
    return sum(batch["quantity"] for batch in record["batches"])


def test_baseline_covers_the_full_3x3_network():
    baseline = client.get("/baseline").json()

    assert [facility["id"] for facility in baseline["facilities"]] == ["A", "B", "C"]
    assert [medicine["id"] for medicine in baseline["medicines"]] == ["X", "Y", "Z"]
    assert len(baseline["inventory"]) == 9


def test_baseline_matches_the_calibrated_medicine_x_scenario():
    baseline = client.get("/baseline").json()

    assert on_hand(baseline, "A", "X") == 5
    assert on_hand(baseline, "B", "X") == 100
    assert on_hand(baseline, "C", "X") == 20


def test_baseline_facility_b_medicine_x_carries_a_near_expiry_batch():
    baseline = client.get("/baseline").json()

    record = next(
        item
        for item in baseline["inventory"]
        if item["facility_id"] == "B" and item["medicine_id"] == "X"
    )
    near_expiry = [batch for batch in record["batches"] if batch["days_to_expiry"] <= 30]

    assert near_expiry, "Facility B / Medicine X must carry a near-expiry batch"
    assert sum(batch["quantity"] for batch in near_expiry) >= 20


def test_baseline_medicine_y_requires_cold_chain():
    baseline = client.get("/baseline").json()

    medicine_y = next(item for item in baseline["medicines"] if item["id"] == "Y")
    assert medicine_y["requires_cold_chain"] is True


def test_baseline_exposes_forecast_parameters():
    baseline = client.get("/baseline").json()

    assert baseline["parameters"] == {
        "buffer_days": 2.0,
        "e_min_usable": 3.0,
        "epsilon": 0.01,
    }


def test_baseline_returns_an_isolated_copy():
    first = build_baseline()
    first.inventory[0].batches[0].quantity = 999
    first.facilities.clear()

    fresh = build_baseline()

    assert fresh.inventory[0].batches[0].quantity == 5
    assert len(fresh.facilities) == 3
