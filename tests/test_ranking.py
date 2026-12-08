from fastapi.testclient import TestClient

from ai_engine.main import app
from factories import record, snapshot

client = TestClient(app)


def analyze(body: dict | None = None) -> dict:
    response = client.post("/analyze", json=body or {})
    assert response.status_code == 200, response.text
    return response.json()


def test_repeated_analysis_returns_identical_ranking():
    first = analyze({"surge_multiplier": 2.0})["transfers"]
    second = analyze({"surge_multiplier": 2.0})["transfers"]

    assert first == second
    assert [transfer["rank"] for transfer in first] == list(range(1, len(first) + 1))


def test_recipient_urgency_outranks_distance():
    body = snapshot(
        [
            # Facility A is nearly out of stock, Facility B is only just inside its threshold.
            record("A", "X", safety_stock=6, avg_daily_demand=3.0, batches=[("A-X-01", 2, 180)]),
            record("B", "X", safety_stock=6, avg_daily_demand=1.2, batches=[("B-X-01", 5, 180)]),
            record("C", "X", safety_stock=10, avg_daily_demand=0.5, batches=[("C-X-01", 60, 180)]),
        ]
    )

    transfers = analyze({"snapshot": body})["transfers"]

    recipients = [transfer["recipient_facility_id"] for transfer in transfers]
    # A is 4.33 days inside its threshold, B only 0.83, even though C is closer to B.
    assert recipients == ["A", "B"]
    assert transfers[0]["recipient_urgency"] > transfers[1]["recipient_urgency"]


def test_expiry_waste_prevented_outranks_distance():
    body = snapshot(
        [
            record("A", "X", safety_stock=6, avg_daily_demand=3.0, batches=[("A-X-01", 2, 180)]),
            # B is the nearest donor but gives away long-lived stock.
            record("B", "X", safety_stock=10, avg_daily_demand=5.0, batches=[("B-X-01", 60, 180)]),
            # C is farther away and its whole batch expires in 12 days.
            record("C", "X", safety_stock=10, avg_daily_demand=0.2, batches=[("C-X-01", 40, 12)]),
        ]
    )

    transfers = analyze({"snapshot": body})["transfers"]

    assert [transfer["donor_facility_id"] for transfer in transfers] == ["C"]
    assert transfers[0]["expiry_waste_prevented"] == 13
    assert transfers[0]["distance_km"] == 105


def test_distance_breaks_ties_between_equally_urgent_equal_waste_candidates():
    body = snapshot(
        [
            record("A", "X", safety_stock=6, avg_daily_demand=9.0, batches=[("A-X-01", 2, 180)]),
            record("B", "X", safety_stock=20, avg_daily_demand=5.0, batches=[("B-X-01", 40, 180)]),
            record("C", "X", safety_stock=20, avg_daily_demand=5.0, batches=[("C-X-01", 40, 180)]),
        ]
    )

    transfers = analyze({"snapshot": body})["transfers"]

    assert [(transfer["donor_facility_id"], transfer["quantity"]) for transfer in transfers] == [
        ("B", 20),
        ("C", 11),
    ]
    assert transfers[0]["expiry_waste_prevented"] == transfers[1]["expiry_waste_prevented"] == 0
