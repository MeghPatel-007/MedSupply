"use client";

import { useEffect, useMemo, useState } from "react";
import { toast, Toaster } from "sonner";

import { DaysOfInventoryChart } from "@/components/dashboard/days-of-inventory-chart";
import { ForecastTable } from "@/components/dashboard/forecast-table";
import { KpiBentoRow } from "@/components/dashboard/kpi-bento-row";
import { Recommendations } from "@/components/dashboard/recommendations";
import { WorkspaceSettings } from "@/components/dashboard/workspace-settings";
import type { FacilityId, StaffRole } from "@/lib/demo-staff";
import type {
  AnalysisResponse,
  BaselineResponse,
  InventoryRecord,
  LateralTransfer,
  ProcurementOrder,
} from "@/lib/types";

function applyTransfer(snapshot: BaselineResponse, transfer: LateralTransfer) {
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
  if (remaining > 1e-6) throw new Error("Transfer batch stock changed. Re-run analysis before approval.");

  recipient.batches.push(...moved);
  return { ...snapshot, inventory };
}

function applyProcurement(snapshot: BaselineResponse, order: ProcurementOrder) {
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

function filteredAnalysis(
  analysis: AnalysisResponse,
  facilityId: string,
  medicineId: string,
  pendingActionIds: string[],
): AnalysisResponse {
  const forecasts = analysis.forecasts.filter(
    (forecast) =>
      (facilityId === "all" || forecast.facility_id === facilityId) &&
      (medicineId === "all" || forecast.medicine_id === medicineId),
  );
  const facilityIds = new Set(forecasts.map((forecast) => forecast.facility_id));
  const medicineIds = new Set(forecasts.map((forecast) => forecast.medicine_id));
  return {
    ...analysis,
    forecasts,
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
      stockout_risks: forecasts.filter((forecast) => forecast.stockout_risk).length,
      waste_risk_batches: forecasts.reduce(
        (total, forecast) =>
          total + forecast.batch_projections.filter((batch) => batch.waste_risk).length,
        0,
      ),
      projected_waste_units: forecasts.reduce(
        (total, forecast) => total + forecast.projected_waste_units,
        0,
      ),
      units_on_hand: forecasts.reduce((total, forecast) => total + forecast.on_hand, 0),
    },
  };
}

/**
 * Browser-held simulation state (ADR-0001). Every change re-runs the stateless
 * engine against the current snapshot; Reset Simulation restores its baseline.
 */
type ForecastWorkspaceProps = {
  staff: {
    id: string;
    name: string;
    email: string;
    role: StaffRole;
    facility: FacilityId | null;
  };
  session: { id: string; expiresAt: string };
};

export function ForecastWorkspace({ staff, session }: ForecastWorkspaceProps) {
  const [snapshot, setSnapshot] = useState<BaselineResponse | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [surgeMultiplier, setSurgeMultiplier] = useState(1);
  const [facilityFilter, setFacilityFilter] = useState(staff.facility ?? "all");
  const [medicineFilter, setMedicineFilter] = useState("all");
  const [approvedActions, setApprovedActions] = useState<string[]>([]);
  const [pendingActionIds, setPendingActionIds] = useState<string[]>([]);
  const [resetting, setResetting] = useState(false);
  const [activeView, setActiveView] = useState<"workspace" | "settings">("workspace");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/baseline")
      .then(async (response) => {
        if (!response.ok) throw new Error("baseline request failed");
        return (await response.json()) as BaselineResponse;
      })
      .then((baseline) => {
        if (!cancelled) setSnapshot(baseline);
      })
      .catch(() => {
        if (!cancelled) setError("The AI engine did not respond. Check that it is running on port 8000.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    let cancelled = false;

    fetch("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ surge_multiplier: surgeMultiplier, snapshot }),
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("analysis request failed");
        return (await response.json()) as AnalysisResponse;
      })
      .then((result) => {
        if (!cancelled) {
          setError(null);
          setAnalysis(result);
          setPendingActionIds([]);
        }
      })
      .catch(() => {
        if (!cancelled) setError("The AI engine did not respond. Check that it is running on port 8000.");
      });

    return () => {
      cancelled = true;
    };
  }, [snapshot, surgeMultiplier, facilityFilter, medicineFilter]);

  const visibleAnalysis = useMemo(
    () =>
      analysis
        ? filteredAnalysis(analysis, facilityFilter, medicineFilter, pendingActionIds)
        : null,
    [analysis, facilityFilter, medicineFilter, pendingActionIds],
  );
  const visiblePipelineInventory = snapshot?.inventory.reduce(
    (total, record) =>
      (facilityFilter === "all" || record.facility_id === facilityFilter) &&
      (medicineFilter === "all" || record.medicine_id === medicineFilter)
        ? total + record.pipeline_inventory
        : total,
    0,
  ) ?? 0;

  function restrictionForFacilities(facilityIds: string[]) {
    if (staff.role === "regional_coordinator") return null;
    if (!staff.facility) return "No facility assigned; approval is unavailable.";
    return facilityIds.includes(staff.facility)
      ? null
      : `Only actions involving Facility ${staff.facility} can be approved by your Facility Pharmacist role.`;
  }

  function transferRestriction(transfer: LateralTransfer) {
    return restrictionForFacilities([
      transfer.donor_facility_id,
      transfer.recipient_facility_id,
    ]);
  }

  function procurementRestriction(order: ProcurementOrder) {
    return restrictionForFacilities([order.facility_id]);
  }

  function approveTransfer(transfer: LateralTransfer) {
    if (!snapshot) return;
    const restriction = transferRestriction(transfer);
    if (restriction) {
      toast.error(restriction);
      return;
    }
    try {
      setSnapshot(applyTransfer(snapshot, transfer));
      const staleIds = [
        ...(analysis?.transfers
          .filter((candidate) => candidate.medicine_id === transfer.medicine_id)
          .map((candidate) => candidate.transfer_id) ?? []),
        ...(analysis?.procurement_orders
          .filter((candidate) => candidate.medicine_id === transfer.medicine_id)
          .map((candidate) => candidate.order_id) ?? []),
      ];
      setPendingActionIds((ids) => [...new Set([...ids, ...staleIds])]);
      setApprovedActions((actions) => [`Transfer ${transfer.transfer_id} approved`, ...actions]);
      toast.success(`Transfer ${transfer.transfer_id} approved`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Transfer approval failed.");
    }
  }

  function approveProcurement(order: ProcurementOrder) {
    if (!snapshot) return;
    const restriction = procurementRestriction(order);
    if (restriction) {
      toast.error(restriction);
      return;
    }
    try {
      setSnapshot(applyProcurement(snapshot, order));
      setPendingActionIds((ids) => [...ids, order.order_id]);
      setApprovedActions((actions) => [`Procurement ${order.order_id} approved`, ...actions]);
      toast.success(`Procurement ${order.order_id} approved`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Procurement approval failed.");
    }
  }

  async function resetSimulation() {
    setResetting(true);
    try {
      const response = await fetch("/api/baseline");
      if (!response.ok) throw new Error("baseline request failed");
      const baseline = (await response.json()) as BaselineResponse;
      setError(null);
      setSnapshot(baseline);
      setSurgeMultiplier(1);
      setFacilityFilter(staff.facility ?? "all");
      setMedicineFilter("all");
      setApprovedActions([]);
      setPendingActionIds([]);
      toast.success("Simulation reset");
    } catch {
      toast.error("Could not reset simulation. Try again.");
    } finally {
      setResetting(false);
    }
  }

  return (
    <>
      <Toaster position="top-right" duration={5000} />
      <section aria-label="Network overview" className="band-dark bg-abyssal-ink text-paper">
        <div className="mx-auto w-full max-w-[1200px] px-6 pt-8 pb-12">
          <div className="grid gap-6 md:grid-cols-[1fr_auto_auto] md:items-end">
            <label className="block">
              <span className="flex items-center justify-between label-mono text-paper">
                <span>Surge Multiplier</span>
                <output htmlFor="surge-multiplier">{surgeMultiplier.toFixed(2)}x</output>
              </span>
              <input
                id="surge-multiplier"
                aria-label="Surge Multiplier"
                className="mt-3 w-full accent-bioluminescent-lime focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bioluminescent-lime"
                type="range"
                min="0.5"
                max="3.0"
                step="0.1"
                value={surgeMultiplier}
                onChange={(event) => setSurgeMultiplier(Number(event.target.value))}
              />
              <span className="mt-1 flex justify-between font-mono text-caption text-paper/70">
                <span>0.5x</span><span>3.0x</span>
              </span>
            </label>
            <label className="label-mono text-paper">
              Facility filter
              <select
                aria-label="Facility filter"
                className="mt-2 block min-w-40 rounded-button border border-graphite bg-abyssal-ink px-3 py-2 text-body text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bioluminescent-lime"
                value={facilityFilter}
                onChange={(event) => setFacilityFilter(event.target.value)}
              >
                <option value="all">All facilities</option>
                {snapshot?.facilities.map((facility) => (
                  <option key={facility.id} value={facility.id}>{facility.name}</option>
                ))}
              </select>
            </label>
            <label className="label-mono text-paper">
              Medicine filter
              <select
                aria-label="Medicine filter"
                className="mt-2 block min-w-40 rounded-button border border-graphite bg-abyssal-ink px-3 py-2 text-body text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bioluminescent-lime"
                value={medicineFilter}
                onChange={(event) => setMedicineFilter(event.target.value)}
              >
                <option value="all">All medicines</option>
                {snapshot?.medicines.map((medicine) => (
                  <option key={medicine.id} value={medicine.id}>{medicine.name}</option>
                ))}
              </select>
            </label>
          </div>
          {visibleAnalysis ? (
            <div className="mt-6">
              <KpiBentoRow
                kpis={visibleAnalysis.kpis}
                pendingActions={
                  visibleAnalysis.transfers.length + visibleAnalysis.procurement_orders.length
                }
                pipelineInventory={visiblePipelineInventory}
              />
            </div>
          ) : null}
          {snapshot ? (
            <p className="mt-4 label-mono text-paper/70">
              {snapshot.facilities.length} facilities / {snapshot.medicines.length} medicines / surge {surgeMultiplier.toFixed(2)}x
            </p>
          ) : null}
        </div>
      </section>

      <section className="bg-bone-white">
        <div className="mx-auto w-full max-w-[1200px] space-y-6 px-6 py-10">
          <div
            role="tablist"
            aria-label="Dashboard views"
            className="flex gap-2 border-b border-lichen"
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              const nextView = activeView === "workspace" ? "settings" : "workspace";
              setActiveView(nextView);
              document.getElementById(`${nextView}-tab`)?.focus();
            }}
          >
            <button
              type="button"
              role="tab"
              id="workspace-tab"
              aria-controls="workspace-panel"
              aria-selected={activeView === "workspace"}
              tabIndex={activeView === "workspace" ? 0 : -1}
              onClick={() => setActiveView("workspace")}
              className="border-b-2 border-transparent px-4 py-3 label-mono text-graphite aria-selected:border-abyssal-ink aria-selected:text-abyssal-ink"
            >
              Workspace
            </button>
            <button
              type="button"
              role="tab"
              id="settings-tab"
              aria-controls="settings-panel"
              aria-selected={activeView === "settings"}
              tabIndex={activeView === "settings" ? 0 : -1}
              onClick={() => setActiveView("settings")}
              className="border-b-2 border-transparent px-4 py-3 label-mono text-graphite aria-selected:border-abyssal-ink aria-selected:text-abyssal-ink"
            >
              Settings
            </button>
          </div>
          <div
            id="workspace-panel"
            role="tabpanel"
            aria-labelledby="workspace-tab"
            hidden={activeView !== "workspace"}
            className="space-y-6"
          >
          {error ? (
            <p role="alert" className="rounded-card border border-lichen bg-paper p-6 text-body">
              {error}
            </p>
          ) : null}

          {!error && !visibleAnalysis ? (
            <p role="status" className="label-mono text-graphite">Loading forecast…</p>
          ) : null}

          {visibleAnalysis ? (
            <>
              <div className="grid gap-6 lg:grid-cols-2">
                {snapshot ? (
                  <DaysOfInventoryChart
                    forecasts={visibleAnalysis.forecasts}
                    snapshot={snapshot}
                  />
                ) : null}
                <Recommendations
                  analysis={visibleAnalysis}
                  onApproveTransfer={approveTransfer}
                  onApproveProcurement={approveProcurement}
                  transferRestriction={transferRestriction}
                  procurementRestriction={procurementRestriction}
                />
              </div>
              <ForecastTable
                forecasts={visibleAnalysis.forecasts}
                inventory={snapshot?.inventory ?? []}
              />
            </>
          ) : null}

          <section
            aria-labelledby="approved-actions-title"
            className="rounded-card border border-lichen bg-tissue p-6"
          >
            <h2 id="approved-actions-title" className="label-mono text-abyssal-ink">
              Approved Actions &amp; Feedback
            </h2>
            {approvedActions.length ? (
              <ol className="mt-4 space-y-2">
                {approvedActions.map((action, index) => (
                  <li key={`${action}-${index}`} className="text-body text-abyssal-ink">{action}</li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-body text-graphite">No approved actions yet.</p>
            )}
            <button
              type="button"
              onClick={() => void resetSimulation()}
              disabled={resetting}
              className="mt-5 rounded-button border border-graphite bg-paper px-3 py-2 label-mono text-abyssal-ink transition-colors hover:bg-abyssal-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-abyssal-ink disabled:opacity-60"
            >
              {resetting ? "Resetting…" : "Reset Simulation"}
            </button>
          </section>
          </div>
          <div
            id="settings-panel"
            role="tabpanel"
            aria-labelledby="settings-tab"
            hidden={activeView !== "settings"}
          >
            <WorkspaceSettings
              staff={staff}
              session={session}
              onResetSimulation={() => void resetSimulation()}
              resetting={resetting}
            />
          </div>
        </div>
      </section>
    </>
  );
}
