from fastapi.testclient import TestClient

from ai_engine.main import app
from factories import record, snapshot

client = TestClient(app)


def analyze(body: dict | None = None) -> dict:
    response = client.post("/analyze", json=body or {})
    assert response.status_code == 200, response.text
    return response.json()


def cold_chain_snapshot(donor_cold: bool, recipient_cold: bool) -> dict:
    return snapshot(
        [
            record(
                "A",
                "Y",
                safety_stock=4,
                avg_daily_demand=0.5,
                batches=[("A-Y-01", 60, 90)],
            ),
            record(
                "B",
                "Y",
                safety_stock=4,
                avg_daily_demand=4.0,
                lead_time_days=5,
                batches=[("B-Y-01", 2, 90)],
            ),
        ],
        facilities=[("A", donor_cold), ("B", recipient_cold)],
    )


def test_baseline_makes_cold_chain_a_live_constraint():
    facilities = {row["id"]: row["has_cold_chain"] for row in client.get("/baseline").json()["facilities"]}

    assert facilities["B"] is True
    assert facilities["C"] is False


def test_cold_chain_medicine_is_not_transferred_into_a_facility_without_equipment():
    transfers = analyze({"surge_multiplier": 2.0})["transfers"]

    assert not [
        transfer
        for transfer in transfers
        if transfer["medicine_id"] == "Y" and transfer["recipient_facility_id"] == "C"
    ]


def test_cold_chain_medicine_transfers_between_capable_facilities():
    transfers = analyze({"snapshot": cold_chain_snapshot(True, True)})["transfers"]

    assert [(transfer["donor_facility_id"], transfer["recipient_facility_id"]) for transfer in transfers] == [
        ("A", "B")
    ]


def test_cold_chain_medicine_is_not_donated_by_a_facility_without_equipment():
    transfers = analyze({"snapshot": cold_chain_snapshot(False, True)})["transfers"]

    assert transfers == []


def test_cold_chain_rules_do_not_apply_to_ambient_medicines():
    body = snapshot(
        [
            record("A", "X", safety_stock=4, avg_daily_demand=0.5, batches=[("A-X-01", 60, 90)]),
            record(
                "B",
                "X",
                safety_stock=4,
                avg_daily_demand=4.0,
                lead_time_days=5,
                batches=[("B-X-01", 2, 90)],
            ),
        ],
        facilities=[("A", False), ("B", False)],
    )

    transfers = analyze({"snapshot": body})["transfers"]

    assert [(transfer["donor_facility_id"], transfer["recipient_facility_id"]) for transfer in transfers] == [
        ("A", "B")
    ]
