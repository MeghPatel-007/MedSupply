from fastapi.testclient import TestClient

from ai_engine.main import app

client = TestClient(app)

STRUCTURED_FIELDS = (
    "kind",
    "why",
    "factors",
    "affected_facilities",
    "affected_medicines",
    "expected_outcome",
    "metrics",
)


def analyze(body: dict | None = None) -> dict:
    response = client.post("/analyze", json=body or {})
    assert response.status_code == 200, response.text
    return response.json()


def assert_explanation(explanation: dict) -> None:
    assert set(STRUCTURED_FIELDS) <= set(explanation)
    assert explanation["why"].strip()
    assert explanation["expected_outcome"].strip()
    assert explanation["factors"], "factors must be machine-readable reason codes"
    assert explanation["affected_facilities"]
    assert explanation["affected_medicines"]
    assert isinstance(explanation["metrics"], dict)


def test_every_alert_carries_a_structured_explanation():
    analysis = analyze({"surge_multiplier": 2.0})
    alerts = [
        row
        for row in analysis["forecasts"]
        if row["stockout_risk"] or row["waste_risk"]
    ]

    assert alerts
    for row in alerts:
        assert_explanation(row["explanation"])
        assert row["explanation"]["kind"] == "forecast_alert"
        assert row["explanation"]["affected_facilities"] == [row["facility_id"]]
        assert row["explanation"]["affected_medicines"] == [row["medicine_id"]]


def test_stockout_and_waste_alerts_expose_distinct_reason_codes():
    analysis = analyze()
    rows = {(row["facility_id"], row["medicine_id"]): row for row in analysis["forecasts"]}

    stockout = rows[("A", "X")]["explanation"]
    waste = rows[("B", "X")]["explanation"]

    assert "stockout_risk" in stockout["factors"]
    assert "waste_risk" not in stockout["factors"]
    assert "waste_risk" in waste["factors"]
    assert waste["metrics"]["projected_waste_units"] == 34.6


def test_every_lateral_transfer_explains_why_who_and_the_outcome():
    analysis = analyze()
    transfer = analysis["transfers"][0]

    explanation = transfer["explanation"]
    assert_explanation(explanation)
    assert explanation["kind"] == "lateral_transfer"
    assert explanation["affected_facilities"] == ["B", "A"]
    assert explanation["affected_medicines"] == ["X"]
    assert "Facility A" in explanation["why"]
    assert "Facility B" in explanation["why"]
    assert explanation["metrics"]["units_moved"] == 4.75
    assert explanation["metrics"]["expiry_waste_prevented"] == 4.75
    assert explanation["metrics"]["recipient_days_of_inventory_after"] == 7.8
    assert "cold_chain" not in explanation["factors"]


def test_cold_chain_transfer_reports_the_compatibility_reason_code():
    transfer = analyze({"surge_multiplier": 2.0})["transfers"]
    cold_chain = next(item for item in transfer if item["medicine_id"] == "Y")

    assert "cold_chain_compatible" in cold_chain["explanation"]["factors"]


def test_every_procurement_order_explains_the_netted_shortage():
    analysis = analyze()
    order = next(item for item in analysis["procurement_orders"] if item["medicine_id"] == "X")

    explanation = order["explanation"]
    assert_explanation(explanation)
    assert explanation["kind"] == "procurement_order"
    assert explanation["affected_facilities"] == ["A"]
    assert explanation["affected_medicines"] == ["X"]
    assert "transfer_inflow_netted" in explanation["factors"]
    assert explanation["metrics"]["order_qty"] == 1.25
    assert explanation["metrics"]["reorder_point"] == 9.75
    assert explanation["metrics"]["transfer_inflow"] == 4.75
