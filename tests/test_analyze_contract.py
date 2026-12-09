import pytest
from fastapi.testclient import TestClient

from ai_engine.main import app
from factories import record, snapshot

client = TestClient(app)


def analyze(body: dict | None = None) -> dict:
    response = client.post("/analyze", json=body or {})
    assert response.status_code == 200, response.text
    return response.json()


def test_no_surplus_anywhere_still_procures_the_whole_shortage():
    body = snapshot(
        [
            record("A", "X", safety_stock=10, avg_daily_demand=2.0, batches=[("A-X-01", 2, 180)]),
            # Every other facility sits exactly on its Safety Stock floor.
            record("B", "X", safety_stock=20, avg_daily_demand=0.1, batches=[("B-X-01", 20, 180)]),
            record("C", "X", safety_stock=10, avg_daily_demand=0.1, batches=[("C-X-01", 10, 180)]),
        ]
    )
    analysis = analyze({"snapshot": body})

    assert analysis["transfers"] == []
    order = next(item for item in analysis["procurement_orders"] if item["facility_id"] == "A")
    assert order["transfer_inflow"] == 0
    # target = 2.0 * (3 + 1) + 10 = 18, projected = 2
    assert order["order_qty"] == 16


def test_mutated_snapshot_is_analysed_instead_of_the_baseline():
    mutated = snapshot(
        [
            record("A", "X", safety_stock=6, avg_daily_demand=1.25, batches=[("A-X-01", 90, 120)]),
            record("B", "X", safety_stock=20, avg_daily_demand=0.6, batches=[("B-X-01", 100, 180)]),
            record("C", "X", safety_stock=8, avg_daily_demand=0.5, batches=[("C-X-01", 20, 150)]),
        ]
    )
    analysis = analyze({"snapshot": mutated})

    assert analysis["transfers"] == []
    assert analysis["procurement_orders"] == []
    assert {row["on_hand"] for row in analysis["forecasts"]} == {90, 100, 20}


def test_analysis_response_keeps_the_ticket_two_contract():
    analysis = analyze()

    assert analysis["surge_multiplier"] == 1
    assert set(analysis["kpis"]) >= {
        "facilities",
        "medicines",
        "stockout_risks",
        "waste_risk_batches",
        "projected_waste_units",
        "units_on_hand",
    }
    assert len(analysis["forecasts"]) == 9
    row = next(
        item
        for item in analysis["forecasts"]
        if item["facility_id"] == "A" and item["medicine_id"] == "X"
    )
    assert row["days_of_inventory"] == pytest.approx(4.0)
    assert row["stockout_risk"] is True


def test_ids_and_rank_fields_are_stable_across_calls():
    first = analyze({"surge_multiplier": 3.0})
    second = analyze({"surge_multiplier": 3.0})

    assert [item["transfer_id"] for item in first["transfers"]] == [
        item["transfer_id"] for item in second["transfers"]
    ]
    assert [item["order_id"] for item in first["procurement_orders"]] == [
        item["order_id"] for item in second["procurement_orders"]
    ]
    assert len({item["transfer_id"] for item in first["transfers"]}) == len(
        first["transfers"]
    )


def test_unknown_inventory_facility_is_rejected():
    body = snapshot([record("D", "X", batches=[("D-X-01", 10, 120)])])

    response = client.post("/analyze", json={"snapshot": body})

    assert response.status_code == 422
    assert "Unknown facility_id" in response.text


def test_unknown_inventory_medicine_is_rejected():
    body = snapshot([record("A", "M", batches=[("A-M-01", 10, 120)])])

    response = client.post("/analyze", json={"snapshot": body})

    assert response.status_code == 422
    assert "Unknown medicine_id" in response.text


def test_duplicate_inventory_record_is_rejected():
    body = snapshot(
        [
            record("A", "X", batches=[("A-X-01", 5, 120)]),
            record("A", "X", batches=[("A-X-02", 5, 120)]),
        ]
    )

    response = client.post("/analyze", json={"snapshot": body})

    assert response.status_code == 422
    assert "Duplicate inventory record" in response.text
