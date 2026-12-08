import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ForecastWorkspace } from "@/components/dashboard/forecast-workspace";
import type { BaselineResponse } from "@/lib/types";
import { analysisResponse, baselineSnapshot } from "./fixtures/engine";
import { toast } from "sonner";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const coordinatorProps = {
  staff: {
    id: "coordinator-1",
    name: "Regional Supply Coordinator",
    email: "coordinator@medsupply.demo",
    role: "regional_coordinator" as const,
    facility: null,
  },
  session: { id: "session-1", expiresAt: "2027-01-01T00:00:00.000Z" },
};

function simulationSnapshot(): BaselineResponse {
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

function stubApi(options: { holdSecondAnalysis?: boolean } = {}) {
  const baseline = simulationSnapshot();
  const analyzeBodies: Record<string, unknown>[] = [];
  let baselineRequests = 0;
  let releaseSecondAnalysis: (() => void) | null = null;
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/api/baseline")) {
      baselineRequests += 1;
      return Response.json(baseline);
    }
    if (url.endsWith("/api/analyze")) {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      analyzeBodies.push(body);
      const snapshot = body.snapshot as BaselineResponse;
      const donor = snapshot.inventory.find(
        (record) => record.facility_id === "B" && record.medicine_id === "X",
      );
      const transferApproved = (donor?.batches.find((batch) => batch.batch_id === "B-X-02")?.quantity ?? 80) < 80;
      const procurementApproved = snapshot.inventory.find(
        (record) => record.facility_id === "A" && record.medicine_id === "X",
      )?.pipeline_inventory;
      const forecasts = analysisResponse.forecasts.map((forecast) => {
        if (!transferApproved) return forecast;
        if (forecast.facility_id === "A" && forecast.medicine_id === "X") {
          return { ...forecast, on_hand: 9.75, days_of_inventory: 7.8, stockout_risk: false };
        }
        if (forecast.facility_id === "B" && forecast.medicine_id === "X") {
          return { ...forecast, on_hand: 95.25 };
        }
        return forecast;
      });
      const result = Response.json({
        ...analysisResponse,
        forecasts,
        surge_multiplier: Number(body.surge_multiplier),
        transfers: transferApproved ? [] : analysisResponse.transfers,
        procurement_orders: procurementApproved ? [] : analysisResponse.procurement_orders,
      });
      if (options.holdSecondAnalysis && analyzeBodies.length === 2) {
        return await new Promise<Response>((resolve) => {
          releaseSecondAnalysis = () => resolve(result);
        });
      }
      return result;
    }
    throw new Error(`unexpected request: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    analyzeBodies,
    baselineRequests: () => baselineRequests,
    releaseSecondAnalysis: () => releaseSecondAnalysis?.(),
  };
}

describe("browser-held simulation workflow", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    toast.dismiss();
  });

  it("re-analyzes What-If multiplier and facility and medicine filters", async () => {
    const api = stubApi();
    render(<ForecastWorkspace {...coordinatorProps} />);

    const table = await screen.findByRole("table", {
      name: /network inventory & stockout forecast/i,
    });
    const initialRequestCount = api.analyzeBodies.length;

    fireEvent.change(screen.getByRole("slider", { name: /surge multiplier/i }), {
      target: { value: "2.5" },
    });
    await waitFor(() => {
      expect(api.analyzeBodies.some((body) => body.surge_multiplier === 2.5)).toBe(true);
    });

    fireEvent.change(screen.getByLabelText(/facility filter/i), {
      target: { value: "A" },
    });
    await waitFor(() => expect(api.analyzeBodies.length).toBeGreaterThan(initialRequestCount + 1));
    expect(within(table).getAllByRole("row")).toHaveLength(4);

    const beforeMedicineFilter = api.analyzeBodies.length;
    fireEvent.change(screen.getByLabelText(/medicine filter/i), {
      target: { value: "X" },
    });
    await waitFor(() => expect(api.analyzeBodies.length).toBeGreaterThan(beforeMedicineFilter));
    await waitFor(() => expect(within(table).getAllByRole("row")).toHaveLength(2));
    expect(await screen.findByText("Facility A · Medicine X")).toBeInTheDocument();
  });

  it("hides stale same-medicine recommendations until transfer analysis refreshes", async () => {
    const api = stubApi({ holdSecondAnalysis: true });
    render(<ForecastWorkspace {...coordinatorProps} />);

    fireEvent.click(await screen.findByRole("button", { name: /approve transfer lt-x-b-a/i }));
    await waitFor(() => expect(api.analyzeBodies.length).toBe(2));
    expect(screen.queryByRole("button", { name: /approve procurement po-x-a/i })).toBeNull();

    await act(async () => api.releaseSecondAnalysis());
    expect(await screen.findByRole("button", { name: /approve procurement po-x-a/i })).toBeEnabled();
  });

  it("hides stale same-medicine recommendations until transfer analysis refreshes", async () => {
    const api = stubApi({ holdSecondAnalysis: true });
    render(<ForecastWorkspace {...coordinatorProps} />);

    fireEvent.click(await screen.findByRole("button", { name: /approve transfer lt-x-b-a/i }));
    await waitFor(() => expect(api.analyzeBodies.length).toBe(2));
    expect(screen.queryByRole("button", { name: /approve procurement po-x-a/i })).toBeNull();

    await act(async () => api.releaseSecondAnalysis());
    expect(await screen.findByRole("button", { name: /approve procurement po-x-a/i })).toBeEnabled();
  });

  it("approves a FEFO transfer and posts donor and recipient batch changes", async () => {
    const api = stubApi();
    render(<ForecastWorkspace {...coordinatorProps} />);

    await screen.findByRole("button", { name: /approve transfer lt-x-b-a/i });
    fireEvent.click(screen.getByRole("button", { name: /approve transfer lt-x-b-a/i }));

    const actionLog = within(screen.getByRole("region", { name: /approved actions & feedback/i }));
    await actionLog.findByText(/transfer lt-x-b-a approved/i);
    expect(await screen.findAllByText("Transfer LT-X-B-A approved")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /approve transfer lt-x-b-a/i })).toBeNull();
    await waitFor(() => expect(api.analyzeBodies.length).toBeGreaterThan(1));
    const latest = api.analyzeBodies.at(-1)?.snapshot as BaselineResponse;
    const donor = latest.inventory.find((record) => record.facility_id === "B" && record.medicine_id === "X");
    const recipient = latest.inventory.find((record) => record.facility_id === "A" && record.medicine_id === "X");

    expect(donor?.batches.find((batch) => batch.batch_id === "B-X-02")).toMatchObject({
      quantity: 75.25,
      days_to_expiry: 9,
    });
    expect(recipient?.batches).toContainEqual({
      batch_id: "B-X-02",
      quantity: 4.75,
      days_to_expiry: 8,
    });
    const kpis = await screen.findByRole("list", { name: /network key indicators/i });
    expect(within(within(kpis).getAllByRole("listitem")[0]).getByText("0")).toBeVisible();
  });

  it("approves procurement into Pipeline Inventory and suppresses duplicate recommendation", async () => {
    const api = stubApi();
    render(<ForecastWorkspace {...coordinatorProps} />);

    fireEvent.click(await screen.findByRole("button", { name: /approve procurement po-x-a/i }));

    const actionLog = within(screen.getByRole("region", { name: /approved actions & feedback/i }));
    await actionLog.findByText(/procurement po-x-a approved/i);
    expect(await screen.findAllByText("Procurement PO-X-A approved")).toHaveLength(2);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /approve procurement po-x-a/i })).toBeNull(),
    );
    await waitFor(() => expect(api.analyzeBodies.length).toBeGreaterThan(1));
    const latest = api.analyzeBodies.at(-1)?.snapshot as BaselineResponse;
    expect(latest.inventory.find((record) => record.facility_id === "A" && record.medicine_id === "X"))
      .toMatchObject({ pipeline_inventory: 1.25 });
  });

  it("resets simulation state and clears the approval log", async () => {
    const api = stubApi();
    render(<ForecastWorkspace {...coordinatorProps} />);

    fireEvent.click(await screen.findByRole("button", { name: /approve procurement po-x-a/i }));
    const actionLog = within(screen.getByRole("region", { name: /approved actions & feedback/i }));
    await actionLog.findByText(/procurement po-x-a approved/i);
    fireEvent.change(screen.getByRole("slider", { name: /surge multiplier/i }), {
      target: { value: "2.5" },
    });
    fireEvent.change(screen.getByLabelText(/facility filter/i), { target: { value: "A" } });
    fireEvent.change(screen.getByLabelText(/medicine filter/i), { target: { value: "X" } });
    fireEvent.click(screen.getByRole("button", { name: /reset simulation/i }));

    await waitFor(() => expect(api.baselineRequests()).toBe(2));
    await waitFor(() => {
      const resetSnapshot = api.analyzeBodies.at(-1)?.snapshot as BaselineResponse | undefined;
      expect(
        resetSnapshot?.inventory.find((record) => record.facility_id === "A" && record.medicine_id === "X")
          ?.pipeline_inventory,
      ).toBe(0);
    });
    expect(await screen.findByText("Simulation reset")).toBeInTheDocument();
    expect(await screen.findByText(/no approved actions yet/i)).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: /surge multiplier/i })).toHaveValue("1");
    expect(screen.getByLabelText(/facility filter/i)).toHaveValue("all");
    expect(screen.getByLabelText(/medicine filter/i)).toHaveValue("all");
    const resetSnapshot = api.analyzeBodies.at(-1)?.snapshot as BaselineResponse;
    expect(resetSnapshot.inventory.find((record) => record.facility_id === "A" && record.medicine_id === "X"))
      .toMatchObject({ pipeline_inventory: 0 });
  });
});
