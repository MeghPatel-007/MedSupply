from fastapi.testclient import TestClient

from ai_engine.main import app
from factories import record, snapshot

client = TestClient(app)


def analyze(body: dict | None = None) -> dict:
    response = client.post("/analyze", json=body or {})
    assert response.status_code == 200, response.text
    return response.json()


def order_for(body: dict, facility_id: str, medicine_id: str) -> dict | None:
    return next(
        (
            order
            for order in analyze(body)["procurement_orders"]
            if order["facility_id"] == facility_id and order["medicine_id"] == medicine_id
        ),
        None,
    )


def netting_snapshot(donor_safety_stock: float) -> dict:
    return snapshot(
        [
            record("A", "X", safety_stock=10, avg_daily_demand=2.0, batches=[("A-X-01", 2, 200)]),
            record(
                "B",
                "X",
                safety_stock=donor_safety_stock,
                avg_daily_demand=0.1,
                batches=[("B-X-01", 60, 180)],
            ),
        ],
        facilities=[("A", True), ("B", True)],
    )


def test_reorder_point_and_order_quantity_follow_the_fr_4_formula():
    order = order_for({"snapshot": netting_snapshot(10)}, "A", "X")

    assert order is not None
    # ROP = D_pred * L + S_safe = 2.0 * 3 + 10
    assert order["reorder_point"] == 16
    assert order["lead_time_days"] == 3


def test_order_quantity_nets_out_the_recommended_transfer_inflow():
    with_transfer = analyze({"snapshot": netting_snapshot(10)})
    without_transfer = analyze({"snapshot": netting_snapshot(60)})

    transfer = with_transfer["transfers"][0]
    assert transfer["quantity"] == 14
    assert without_transfer["transfers"] == []

    netted = with_transfer["procurement_orders"][0]
    unnetted = without_transfer["procurement_orders"][0]

    assert netted["transfer_inflow"] == 14
    assert netted["order_qty"] == 2
    # Same shortage, no double order: the transfer removes 14 of the 16 units.
    assert unnetted["order_qty"] == 16
    assert unnetted["transfer_inflow"] == 0


def test_no_procurement_order_while_projected_stock_clears_the_reorder_point():
    body = snapshot(
        [record("A", "X", safety_stock=6, avg_daily_demand=1.0, batches=[("A-X-01", 60, 180)])],
        facilities=[("A", True)],
    )

    assert analyze({"snapshot": body})["procurement_orders"] == []


def test_zero_consumption_neither_transfers_nor_divides_by_zero():
    body = snapshot(
        [record("A", "X", safety_stock=6, avg_daily_demand=0, batches=[("A-X-01", 5, 90)])],
        facilities=[("A", True)],
    )
    analysis = analyze({"snapshot": body})
    forecast = analysis["forecasts"][0]

    assert forecast["days_of_inventory"] == 500
    assert analysis["transfers"] == []
    # FR-2 projects every unit as waste when nothing is consumed, so the order refills to target.
    order = analysis["procurement_orders"][0]
    assert order["projected_waste"] == 5
    assert order["order_qty"] == 6


def test_projected_expiry_waste_is_netted_out_of_the_order_quantity():
    near_expiry = snapshot(
        [
            record(
                "A",
                "X",
                safety_stock=10,
                avg_daily_demand=5.0,
                batches=[("A-X-01", 40, 4), ("A-X-02", 5, 180)],
            )
        ],
        facilities=[("A", True)],
    )
    long_lived = snapshot(
        [
            record(
                "A",
                "X",
                safety_stock=10,
                avg_daily_demand=5.0,
                batches=[("A-X-01", 40, 180), ("A-X-02", 5, 180)],
            )
        ],
        facilities=[("A", True)],
    )

    order = analyze({"snapshot": near_expiry})["procurement_orders"][0]

    assert order["projected_waste"] == 35
    # target = 5.0 * (3 + 1) + 10 = 30, projected = 45 - 35 = 10
    assert order["order_qty"] == 20
    assert analyze({"snapshot": long_lived})["procurement_orders"] == []


def test_cold_chain_deficit_without_a_compatible_donor_falls_back_to_procurement():
    orders = analyze({"surge_multiplier": 2.0})["procurement_orders"]

    assert any(
        order["medicine_id"] == "Y" and order["facility_id"] == "C" for order in orders
    )


def test_a_surge_spike_raises_the_order_quantity():
    calm = order_for({}, "A", "X")
    surged = order_for({"surge_multiplier": 2.0}, "A", "X")

    assert calm is not None and surged is not None
    assert surged["reorder_point"] > calm["reorder_point"]
    assert surged["order_qty"] > calm["order_qty"]
    assert calm["order_qty"] == 1.25
    assert surged["order_qty"] == 2.5
