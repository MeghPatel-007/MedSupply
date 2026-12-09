import { describe, expect, it } from "vitest";

import { applyLateralTransfer, applyProcurementOrder } from "@/lib/workspace/simulation";
import type { BaselineResponse, LateralTransfer, ProcurementOrder } from "@/lib/types";
import { baselineSnapshot, transferRecommendation } from "./fixtures/engine";

function snapshotWithInventory(): BaselineResponse {
  return {
    ...baselineSnapshot,
    inventory: [
      {
        facility_id: "A",
        medicine_id: "X",
        lead_time_days: 3,
        safety_stock: 10,
        avg_daily_demand: 1.25,
        demand_trend: 1,
        pipeline_inventory: 0,
        batches: [{ batch_id: "A-X-01", quantity: 5, days_to_expiry: 30 }],
      },
      {
        facility_id: "B",
        medicine_id: "X",
        lead_time_days: 3,
        safety_stock: 20,
        avg_daily_demand: 0.6,
        demand_trend: 1,
        pipeline_inventory: 0,
        batches: [
          { batch_id: "B-X-01", quantity: 20, days_to_expiry: 90 },
          { batch_id: "B-X-02", quantity: 80, days_to_expiry: 9 },
        ],
      },
    ],
  };
}

const transfer: LateralTransfer = transferRecommendation;

const order: ProcurementOrder = {
  order_id: "PO-X-A",
  facility_id: "A",
  facility_name: "Facility A",
  medicine_id: "X",
  medicine_name: "Medicine X",
  reorder_point: 9.75,
  order_qty: 1.25,
  on_hand: 5,
  pipeline_inventory: 0,
  transfer_inflow: 4.75,
  projected_waste: 0,
  target_stock: 11,
  lead_time_days: 3,
  explanation: null,
};

describe("simulation transitions", () => {
  it("draws the transfer quantity first-expired-first-out and shortens its shelf life by transit", () => {
    const result = applyLateralTransfer(snapshotWithInventory(), transfer);
    const donor = result.inventory.find(
      (record) => record.facility_id === "B" && record.medicine_id === "X",
    );
    const recipient = result.inventory.find(
      (record) => record.facility_id === "A" && record.medicine_id === "X",
    );

    expect(donor?.batches.find((batch) => batch.batch_id === "B-X-02")).toMatchObject({
      quantity: 75.25,
      days_to_expiry: 9,
    });
    expect(recipient?.batches).toContainEqual({
      batch_id: "B-X-02",
      quantity: 4.75,
      days_to_expiry: 8,
    });
  });

  it("returns a new snapshot and leaves the previous one untouched", () => {
    const before = snapshotWithInventory();
    applyLateralTransfer(before, transfer);

    const donor = before.inventory.find(
      (record) => record.facility_id === "B" && record.medicine_id === "X",
    );
    expect(donor?.batches.find((batch) => batch.batch_id === "B-X-02")?.quantity).toBe(80);
  });

  it("throws when the transfer involves a missing inventory record", () => {
    expect(() =>
      applyLateralTransfer(snapshotWithInventory(), {
        ...transfer,
        recipient_facility_id: "C",
      }),
    ).toThrow("Transfer inventory record is missing.");
  });

  it("adds an approved procurement order to Pipeline Inventory", () => {
    const result = applyProcurementOrder(snapshotWithInventory(), order);
    const record = result.inventory.find(
      (candidate) => candidate.facility_id === "A" && candidate.medicine_id === "X",
    );

    expect(record?.pipeline_inventory).toBe(1.25);
  });

  it("throws when the procurement target is missing", () => {
    expect(() =>
      applyProcurementOrder(snapshotWithInventory(), { ...order, facility_id: "C" }),
    ).toThrow("Procurement inventory record is missing.");
  });
});
