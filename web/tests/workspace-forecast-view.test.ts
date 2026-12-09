import { describe, expect, it } from "vitest";

import { deriveForecastView } from "@/lib/workspace/forecast-view";
import type { BaselineResponse } from "@/lib/types";
import { analysisResponse, baselineSnapshot } from "./fixtures/engine";

function snapshotWithPipeline(): BaselineResponse {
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
        pipeline_inventory: 2,
        batches: [],
      },
    ],
  };
}

describe("forecast view derivation", () => {
  it("recalculates the KPIs for the visible forecast rows", () => {
    const view = deriveForecastView(
      analysisResponse,
      snapshotWithPipeline(),
      "all",
      "all",
      [],
    );

    expect(view.rows).toHaveLength(9);
    expect(view.analysis.kpis).toEqual({
      facilities: 3,
      medicines: 3,
      stockout_risks: 1,
      waste_risk_batches: 1,
      projected_waste_units: 34.6,
      units_on_hand: 385,
    });
    expect(view.pipelineInventory).toBe(2);
  });

  it("projects Days of Inventory after Pipeline Inventory per row", () => {
    const view = deriveForecastView(
      analysisResponse,
      snapshotWithPipeline(),
      "A",
      "X",
      [],
    );

    const row = view.rows[0];
    expect(row.days_of_inventory).toBe(4);
    expect(row.days_after_pipeline).toBeCloseTo((5 + 2) / 1.25);
  });

  it("filters forecasts, connected actions, and Pipeline Inventory to the visible scope", () => {
    const view = deriveForecastView(
      analysisResponse,
      snapshotWithPipeline(),
      "A",
      "X",
      [],
    );

    expect(view.rows).toHaveLength(1);
    expect(view.analysis.transfers.map((transfer) => transfer.transfer_id)).toEqual([
      "LT-X-B-A",
    ]);
    expect(view.analysis.procurement_orders.map((order) => order.order_id)).toEqual([
      "PO-X-A",
    ]);
    expect(view.analysis.kpis).toMatchObject({
      facilities: 1,
      medicines: 1,
      stockout_risks: 1,
      units_on_hand: 5,
    });
  });

  it("removes actions already in flight from the visible view", () => {
    const view = deriveForecastView(
      analysisResponse,
      snapshotWithPipeline(),
      "all",
      "all",
      ["LT-X-B-A", "PO-X-A"],
    );

    expect(view.analysis.transfers.map((transfer) => transfer.transfer_id)).toEqual([
      "LT-Y-A-B",
    ]);
    expect(view.analysis.procurement_orders).toEqual([]);
  });

  it("uses epsilon when predicted demand is silent", () => {
    const silent = {
      ...analysisResponse,
      forecasts: analysisResponse.forecasts.map((forecast) =>
        forecast.facility_id === "A" && forecast.medicine_id === "X"
          ? { ...forecast, predicted_daily_demand: 0 }
          : forecast,
      ),
    };

    const view = deriveForecastView(silent, snapshotWithPipeline(), "A", "X", []);

    expect(view.rows[0].days_after_pipeline).toBeCloseTo(7 / snapshotWithPipeline().parameters.epsilon);
  });
});
