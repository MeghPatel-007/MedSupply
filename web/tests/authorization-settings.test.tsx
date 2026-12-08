import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ForecastWorkspace } from "@/components/dashboard/forecast-workspace";
import type { LateralTransfer, ProcurementOrder } from "@/lib/types";
import { analysisResponse, baselineSnapshot } from "./fixtures/engine";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }) }));
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut: mocks.signOut } }));

const coordinator = {
  staff: {
    id: "staff-coordinator-1",
    name: "Regional Supply Coordinator",
    email: "coordinator@medsupply.demo",
    role: "regional_coordinator" as const,
    facility: null,
  },
  session: { id: "session-coordinator-1", expiresAt: "2027-01-01T00:00:00.000Z" },
};

const pharmacist = {
  staff: {
    id: "staff-pharmacist-a",
    name: "Facility A Pharmacist",
    email: "pharmacist.a@medsupply.demo",
    role: "facility_pharmacist" as const,
    facility: "A" as const,
  },
  session: { id: "session-pharmacist-a", expiresAt: "2027-01-01T00:00:00.000Z" },
};

const externalTransfer: LateralTransfer = {
  ...analysisResponse.transfers[0],
  transfer_id: "LT-X-B-C",
  recipient_facility_id: "C",
  recipient_facility_name: "Facility C",
};

const externalOrder: ProcurementOrder = {
  ...analysisResponse.procurement_orders[0],
  order_id: "PO-X-B",
  facility_id: "B",
  facility_name: "Facility B",
};

function stubApi() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/baseline")) return Response.json(baselineSnapshot);
      if (url.endsWith("/api/analyze")) {
        return Response.json({
          ...analysisResponse,
          transfers: [...analysisResponse.transfers, externalTransfer],
          procurement_orders: [...analysisResponse.procurement_orders, externalOrder],
        });
      }
      throw new Error(`unexpected request: ${url}`);
    }),
  );
}

describe("staff authorization and dashboard settings", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    mocks.push.mockReset();
    mocks.refresh.mockReset();
    mocks.signOut.mockReset().mockResolvedValue({ data: { success: true }, error: null });
  });

  it("defaults pharmacists to their facility and blocks actions outside their scope", async () => {
    stubApi();
    render(<ForecastWorkspace {...pharmacist} />);

    expect(await screen.findByRole("table", { name: /network inventory & stockout forecast/i }))
      .toBeInTheDocument();
    expect(screen.getByLabelText(/facility filter/i)).toHaveValue("A");
    expect(screen.getByRole("button", { name: /approve transfer lt-x-b-a/i })).toBeEnabled();

    fireEvent.change(screen.getByLabelText(/facility filter/i), { target: { value: "all" } });
    const externalTransferButton = await screen.findByRole("button", {
      name: /approve transfer lt-x-b-c/i,
    });
    const externalOrderButton = screen.getByRole("button", { name: /approve procurement po-x-b/i });

    expect(externalTransferButton).toBeDisabled();
    expect(externalOrderButton).toBeDisabled();
    expect(screen.getAllByText(/only actions involving facility a can be approved/i)).toHaveLength(2);
    expect(externalTransferButton).toHaveAttribute("aria-describedby");
  });

  it("lets the Regional Supply Coordinator approve cross-facility actions", async () => {
    stubApi();
    render(<ForecastWorkspace {...coordinator} />);

    expect(await screen.findByRole("button", { name: /approve transfer lt-x-b-c/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /approve procurement po-x-b/i })).toBeEnabled();
  });

  it("supports arrow-key navigation between dashboard tabs", async () => {
    stubApi();
    render(<ForecastWorkspace {...coordinator} />);

    const workspaceTab = screen.getByRole("tab", { name: "Workspace" });
    const settingsTab = screen.getByRole("tab", { name: "Settings" });
    fireEvent.keyDown(workspaceTab, { key: "ArrowRight" });

    expect(settingsTab).toHaveAttribute("aria-selected", "true");
    expect(settingsTab).toHaveFocus();
    fireEvent.keyDown(settingsTab, { key: "ArrowLeft" });
    expect(workspaceTab).toHaveAttribute("aria-selected", "true");
    expect(workspaceTab).toHaveFocus();
  });

  it("shows profile, authorization scope, session, theme, reset and sign-out settings", async () => {
    stubApi();
    render(<ForecastWorkspace {...pharmacist} />);
    fireEvent.click(screen.getByRole("tab", { name: "Settings" }));

    const settings = screen.getByRole("tabpanel", { name: "Settings" });
    expect(within(settings).getByText("Facility A Pharmacist")).toBeInTheDocument();
    expect(within(settings).getByText("pharmacist.a@medsupply.demo")).toBeInTheDocument();
    expect(within(settings).getByText("staff-pharmacist-a")).toBeInTheDocument();
    expect(within(settings).getByText(/cannot approve actions that do not involve facility a/i))
      .toBeInTheDocument();
    expect(within(settings).getByText("session-pharmacist-a")).toBeInTheDocument();
    expect(within(settings).getByRole("button", { name: /switch to dark theme/i })).toBeInTheDocument();
    expect(within(settings).getByRole("button", { name: /reset simulation/i })).toBeInTheDocument();

    fireEvent.click(within(settings).getByRole("button", { name: /switch to dark theme/i }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(within(settings).getByRole("button", { name: /switch to light theme/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(within(settings).getByRole("button", { name: /reset simulation/i }));
    expect(await screen.findByText("Simulation reset")).toBeInTheDocument();
    fireEvent.click(within(settings).getByRole("button", { name: /sign out/i }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/login"));
  });
});
