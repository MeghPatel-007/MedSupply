import pytest
from fastapi.testclient import TestClient

from ai_engine.main import app

client = TestClient(app)


def analyze(body: dict | None = None) -> dict:
    response = client.post("/analyze", json=body or {})
    assert response.status_code == 200, response.text
    return response.json()


def forecast(body: dict, facility_id: str, medicine_id: str) -> dict:
    return next(
        item
        for item in analyze(body)["forecasts"]
        if item["facility_id"] == facility_id and item["medicine_id"] == medicine_id
    )


def test_near_expiry_batch_is_projected_to_waste():
    row = forecast({}, "B", "X")
    batch = next(
        item for item in row["batch_projections"] if item["batch_id"] == "B-X-02"
    )

    # FR-2: usable = min(40, 0.6 * (12 - 3)) = 5.4 -> waste = 34.6
    assert batch["usable_units"] == pytest.approx(5.4)
    assert batch["waste_units"] == pytest.approx(34.6)
    assert batch["waste_risk"] is True
    assert row["waste_risk"] is True
    assert row["projected_waste_units"] == pytest.approx(34.6)


def test_long_dated_batch_with_steady_consumption_has_no_waste():
    row = forecast({}, "B", "X")
    batch = next(
        item for item in row["batch_projections"] if item["batch_id"] == "B-X-01"
    )

    assert batch["usable_units"] == pytest.approx(60.0)
    assert batch["waste_units"] == pytest.approx(0.0)
    assert batch["waste_risk"] is False


def test_stable_facility_c_medicine_x_has_no_expiry_exposure():
    row = forecast({}, "C", "X")

    assert row["waste_risk"] is False
    assert row["projected_waste_units"] == pytest.approx(0.0)


def test_batch_already_inside_the_usability_margin_is_entirely_waste():
    request = {
        "snapshot": {
            "facilities": [{"id": "A", "name": "Facility A", "has_cold_chain": True}],
            "medicines": [{"id": "X", "name": "Medicine X", "requires_cold_chain": False}],
            "inventory": [
                {
                    "facility_id": "A",
                    "medicine_id": "X",
                    "lead_time_days": 3,
                    "safety_stock": 2,
                    "avg_daily_demand": 2.0,
                    "demand_trend": 1.0,
                    "batches": [
                        {"batch_id": "A-X-01", "quantity": 10, "days_to_expiry": 2}
                    ],
                }
            ],
        }
    }

    row = forecast(request, "A", "X")

    assert row["batch_projections"][0]["usable_units"] == pytest.approx(0.0)
    assert row["batch_projections"][0]["waste_units"] == pytest.approx(10.0)
    assert row["waste_risk"] is True


def test_network_kpis_summarise_the_calibrated_baseline():
    kpis = analyze()["kpis"]

    assert kpis["facilities"] == 3
    assert kpis["medicines"] == 3
    assert kpis["stockout_risks"] == 1
    assert kpis["waste_risk_batches"] == 1
    assert kpis["projected_waste_units"] == pytest.approx(34.6)
    assert kpis["units_on_hand"] == pytest.approx(385.0)


def test_surge_multiplier_reduces_projected_waste():
    calm = analyze({"surge_multiplier": 1.0})["kpis"]
    surged = analyze({"surge_multiplier": 3.0})["kpis"]

    assert surged["projected_waste_units"] < calm["projected_waste_units"]
    assert surged["stockout_risks"] > calm["stockout_risks"]
