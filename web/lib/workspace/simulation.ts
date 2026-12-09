/**
 * Browser-held simulation transitions (ADR-0001).
 *
 * An approved Lateral Transfer or Procurement Order changes the snapshot the
 * stateless engine is re-run against. These functions return a new snapshot so
 * React state updates never mutate the previous one.
 */

import type {
  BaselineResponse,
  InventoryRecord,
  LateralTransfer,
  ProcurementOrder,
} from "@/lib/types";

/** Float slack when checking that a FEFO draw covers the full transfer quantity. */
const QUANTITY_TOLERANCE = 1e-6;

/** FEFO draw of an approved Lateral Transfer from donor batches into the recipient. */
export function applyLateralTransfer(
  snapshot: BaselineResponse,
  transfer: LateralTransfer,
): BaselineResponse {
  const inventory = snapshot.inventory.map((record) => ({
    ...record,
    batches: record.batches.map((batch) => ({ ...batch })),
  }));
  const donor = inventory.find(
    (record) =>
      record.facility_id === transfer.donor_facility_id &&
      record.medicine_id === transfer.medicine_id,
  );
  const recipient = inventory.find(
    (record) =>
      record.facility_id === transfer.recipient_facility_id &&
      record.medicine_id === transfer.medicine_id,
  );
  if (!donor || !recipient) throw new Error("Transfer inventory record is missing.");

  let remaining = transfer.quantity;
  const moved: InventoryRecord["batches"] = [];
  for (const batchId of transfer.batch_ids) {
    const batch = donor.batches.find((candidate) => candidate.batch_id === batchId);
    if (!batch || remaining <= 0) continue;
    const quantity = Math.min(batch.quantity, remaining);
    if (quantity <= 0) continue;
    batch.quantity -= quantity;
    remaining -= quantity;
    moved.push({
      ...batch,
      quantity,
      days_to_expiry: Math.max(0, batch.days_to_expiry - transfer.transit_days),
    });
  }
  if (remaining > QUANTITY_TOLERANCE) {
    throw new Error("Transfer batch stock changed. Re-run analysis before approval.");
  }

  recipient.batches.push(...moved);
  return { ...snapshot, inventory };
}

/** Adds an approved Procurement Order quantity to the target Pipeline Inventory. */
export function applyProcurementOrder(
  snapshot: BaselineResponse,
  order: ProcurementOrder,
): BaselineResponse {
  let found = false;
  const inventory = snapshot.inventory.map((record) => {
    if (record.facility_id !== order.facility_id || record.medicine_id !== order.medicine_id) {
      return record;
    }
    found = true;
    return { ...record, pipeline_inventory: record.pipeline_inventory + order.order_qty };
  });
  if (!found) throw new Error("Procurement inventory record is missing.");
  return { ...snapshot, inventory };
}
