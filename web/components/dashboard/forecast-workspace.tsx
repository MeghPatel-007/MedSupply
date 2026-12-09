"use client";

import { useEffect, useMemo, useState } from "react";
import { toast, Toaster } from "sonner";

import { DaysOfInventoryChart } from "@/components/dashboard/days-of-inventory-chart";
import { ForecastTable } from "@/components/dashboard/forecast-table";
import { KpiBentoRow } from "@/components/dashboard/kpi-bento-row";
import { Recommendations } from "@/components/dashboard/recommendations";
import { WorkspaceSettings } from "@/components/dashboard/workspace-settings";
import type { StaffProfile } from "@/lib/demo-staff";
import type {
  AnalysisResponse,
  BaselineResponse,
  LateralTransfer,
  ProcurementOrder,
} from "@/lib/types";
import { approvalRestriction } from "@/lib/workspace/approval";
import { deriveForecastView } from "@/lib/workspace/forecast-view";
import { applyLateralTransfer, applyProcurementOrder } from "@/lib/workspace/simulation";

/**
 * Browser-held simulation state (ADR-0001). Every change re-runs the stateless
 * engine against the current snapshot; Reset Simulation restores its baseline.
 */
type ForecastWorkspaceProps = {
  staff: StaffProfile;
  session: { id: string; expiresAt: string };
};

const TOAST_DURATION_MS = 5000;
const SURGE_DEFAULT = 1;
const SURGE_MIN = 0.5;
const SURGE_MAX = 3;
const SURGE_STEP = 0.1;

export function ForecastWorkspace({ staff, session }: ForecastWorkspaceProps) {
  const [snapshot, setSnapshot] = useState<BaselineResponse | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [surgeMultiplier, setSurgeMultiplier] = useState(SURGE_DEFAULT);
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

    // The filters are intentional re-run triggers, even though the request only
    // carries the snapshot and surge multiplier: analysis always covers the full
    // network and the view filters it afterwards.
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

  const view = useMemo(
    () =>
      analysis && snapshot
        ? deriveForecastView(analysis, snapshot, facilityFilter, medicineFilter, pendingActionIds)
        : null,
    [analysis, snapshot, facilityFilter, medicineFilter, pendingActionIds],
  );
  const visibleAnalysis = view?.analysis ?? null;
  const visiblePipelineInventory = view?.pipelineInventory ?? 0;

  function transferRestriction(transfer: LateralTransfer) {
    return approvalRestriction(staff, [
      transfer.donor_facility_id,
      transfer.recipient_facility_id,
    ]);
  }

  function procurementRestriction(order: ProcurementOrder) {
    return approvalRestriction(staff, [order.facility_id]);
  }

  function approveTransfer(transfer: LateralTransfer) {
    if (!snapshot) return;
    const restriction = transferRestriction(transfer);
    if (restriction) {
      toast.error(restriction);
      return;
    }
    try {
      setSnapshot(applyLateralTransfer(snapshot, transfer));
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
      setSnapshot(applyProcurementOrder(snapshot, order));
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
      setSurgeMultiplier(SURGE_DEFAULT);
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
      <Toaster position="top-right" duration={TOAST_DURATION_MS} />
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
                min={SURGE_MIN}
                max={SURGE_MAX}
                step={SURGE_STEP}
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

          {view && visibleAnalysis ? (
            <>
              <div className="grid gap-6 lg:grid-cols-2">
                {snapshot ? (
                  <DaysOfInventoryChart forecasts={view.rows} />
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
                forecasts={view.rows}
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
