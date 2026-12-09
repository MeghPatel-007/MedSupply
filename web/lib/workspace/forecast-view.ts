/**
 * One derivation of the visible forecast view.
 *
 * The engine returns the network analysis; the dashboard filters it by Facility
 * and Medicine, removes actions already in flight, recalculates the KPIs for the
 * visible subset, and projects Days of Inventory after Pipeline Inventory.
 * Keeping that derivation here means the KPI band, the chart, and the table all
 * read the same numbers.
 */

import type {
  AnalysisResponse,
  BaselineResponse,
  MedicineForecast,
} from "@/lib/types";

export type ForecastRow = MedicineForecast & {
  /** Days of Inventory Remaining after Pipeline Inventory arrives (C5). */
  days_after_pipeline: number;
};

export type ForecastView = {
  analysis: AnalysisResponse;
  /** Pipeline Inventory units across the visible Facilities and Medicines. */
  pipelineInventory: number;
  rows: ForecastRow[];
};

/** Stable key for one Facility/Medicine inventory pair. */
export function inventoryKey(facilityId: string, medicineId: string): string {
  return `${facilityId}:${medicineId}`;
}

export function deriveForecastView(
  analysis: AnalysisResponse,
  snapshot: BaselineResponse,
  facilityId: string,
  medicineId: string,
  pendingActionIds: string[],
): ForecastView {
  const forecasts = analysis.forecasts.filter(
    (forecast) =>
      (facilityId === "all" || forecast.facility_id === facilityId) &&
      (medicineId === "all" || forecast.medicine_id === medicineId),
  );
  const pipelineByKey = new Map(
    snapshot.inventory.map((record) => [
      inventoryKey(record.facility_id, record.medicine_id),
      record.pipeline_inventory,
    ]),
  );
  const rows = forecasts.map((forecast) => ({
    ...forecast,
    days_after_pipeline:
      (forecast.on_hand +
        (pipelineByKey.get(inventoryKey(forecast.facility_id, forecast.medicine_id)) ?? 0)) /
      Math.max(forecast.predicted_daily_demand, snapshot.parameters.epsilon),
  }));

  const facilityIds = new Set(rows.map((forecast) => forecast.facility_id));
  const medicineIds = new Set(rows.map((forecast) => forecast.medicine_id));

  return {
    analysis: {
      ...analysis,
      forecasts: rows,
      transfers: analysis.transfers.filter(
        (transfer) =>
          !pendingActionIds.includes(transfer.transfer_id) &&
          (facilityId === "all" ||
            transfer.donor_facility_id === facilityId ||
            transfer.recipient_facility_id === facilityId) &&
          (medicineId === "all" || transfer.medicine_id === medicineId),
      ),
      procurement_orders: analysis.procurement_orders.filter(
        (order) =>
          !pendingActionIds.includes(order.order_id) &&
          (facilityId === "all" || order.facility_id === facilityId) &&
          (medicineId === "all" || order.medicine_id === medicineId),
      ),
      kpis: {
        facilities: facilityIds.size,
        medicines: medicineIds.size,
        stockout_risks: rows.filter((forecast) => forecast.stockout_risk).length,
        waste_risk_batches: rows.reduce(
          (total, forecast) =>
            total + forecast.batch_projections.filter((batch) => batch.waste_risk).length,
          0,
        ),
        projected_waste_units: rows.reduce(
          (total, forecast) => total + forecast.projected_waste_units,
          0,
        ),
        units_on_hand: rows.reduce((total, forecast) => total + forecast.on_hand, 0),
      },
    },
    pipelineInventory: snapshot.inventory.reduce(
      (total, record) =>
        (facilityId === "all" || record.facility_id === facilityId) &&
        (medicineId === "all" || record.medicine_id === medicineId)
          ? total + record.pipeline_inventory
          : total,
      0,
    ),
    rows,
  };
}
