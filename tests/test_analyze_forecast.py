import pytest
from fastapi.testclient import TestClient

from ai_engine.main import app

client = TestClient(app)


def forecast(body: dict, facility_id: str, medicine_id: str) -> dict:
    response = client.post("/analyze", json=body)
    assert response.status_code == 200, response.text
    return next(
        item
        for item in response.json()["forecasts"]
        if item["facility_id"] == facility_id and item["medicine_id"] == medicine_id
    )


def test_analyze_forecasts_every_facility_and_medicine_pair():
    response = client.post("/analyze", json={})

    assert response.status_code == 200
    assert len(response.json()["forecasts"]) == 9


def test_analyze_flags_facility_a_medicine_x_as_a_stockout_risk():
    row = forecast({}, "A", "X")

    assert row["on_hand"] == 5
    assert row["predicted_daily_demand"] == pytest.approx(1.25)
    assert row["days_of_inventory"] == pytest.approx(4.0)
    assert row["stockout_threshold_days"] == pytest.approx(5.0)
    assert row["stockout_risk"] is True
    assert row["days_until_stockout"] == pytest.approx(4.0)


def test_analyze_rates_facility_b_medicine_x_as_surplus_and_facility_c_as_stable():
    facility_b = forecast({}, "B", "X")
    facility_c = forecast({}, "C", "X")

    assert facility_b["days_of_inventory"] == pytest.approx(100 / 0.6)
    assert facility_b["stockout_risk"] is False
    assert facility_c["days_of_inventory"] == pytest.approx(40.0)
    assert facility_c["stockout_risk"] is False


def test_surge_multiplier_scales_predicted_demand_and_days_of_inventory():
    calm = forecast({"surge_multiplier": 1.0}, "A", "X")
    surged = forecast({"surge_multiplier": 2.0}, "A", "X")

    assert surged["predicted_daily_demand"] == pytest.approx(2 * calm["predicted_daily_demand"])
    assert surged["days_of_inventory"] == pytest.approx(calm["days_of_inventory"] / 2)
    assert surged["days_until_stockout"] == pytest.approx(2.0)


def test_surge_multiplier_pushes_medicine_y_cold_chain_stock_into_risk():
    assert forecast({"surge_multiplier": 1.0}, "C", "Y")["stockout_risk"] is False
    assert forecast({"surge_multiplier": 2.0}, "C", "Y")["stockout_risk"] is True


def test_surge_multiplier_pushes_medicine_z_stock_into_risk():
    assert forecast({"surge_multiplier": 1.0}, "B", "Z")["stockout_risk"] is False
    assert forecast({"surge_multiplier": 3.0}, "B", "Z")["stockout_risk"] is True


def test_zero_consumption_never_divides_by_zero():
    request = {
        "snapshot": {
            "facilities": [{"id": "A", "name": "Facility A", "has_cold_chain": True}],
            "medicines": [{"id": "X", "name": "Medicine X", "requires_cold_chain": False}],
            "inventory": [
                {
                    "facility_id": "A",
                    "medicine_id": "X",
                    "lead_time_days": 3,
                    "safety_stock": 6,
                    "avg_daily_demand": 0,
                    "demand_trend": 1.0,
                    "batches": [{"batch_id": "A-X-01", "quantity": 5, "days_to_expiry": 90}],
                }
            ],
        }
    }

    row = forecast(request, "A", "X")

    assert row["days_of_inventory"] == pytest.approx(500.0)
    assert row["stockout_risk"] is False


def test_analyze_rejects_a_non_positive_surge_multiplier():
    response = client.post("/analyze", json={"surge_multiplier": 0})

    assert response.status_code == 422
