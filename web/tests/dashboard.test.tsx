import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ForecastWorkspace } from "@/components/dashboard/forecast-workspace";
import { analysisResponse, baselineSnapshot } from "./fixtures/engine";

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

function stubEngine() {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith("/api/baseline")) {
      return Promise.resolve(Response.json(baselineSnapshot));
    }
    if (url.endsWith("/api/analyze")) {
      return Promise.resolve(Response.json(analysisResponse));
    }
    return Promise.reject(new Error(`unexpected request: ${url}`));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("dashboard forecast view", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads the baseline and analysis through the BFF proxies", async () => {
    const fetchMock = stubEngine();

    render(<ForecastWorkspace {...coordinatorProps} />);

    expect(await screen.findByText("Stockout risk")).toBeInTheDocument();
    const urls = fetchMock.mock.calls.map(([input]) => String(input));
    expect(urls).toContain("/api/baseline");
    expect(urls).toContain("/api/analyze");
  });

  it("shows the four network KPIs from the analysis", async () => {
    stubEngine();

    render(<ForecastWorkspace {...coordinatorProps} />);

    const kpis = await screen.findByRole("list", { name: /network key indicators/i });
    const cells = within(kpis).getAllByRole("listitem");
    expect(cells).toHaveLength(4);

    expect(within(cells[0]).getByText(/stockout risks/i)).toBeVisible();
    expect(within(cells[0]).getByText("1")).toBeVisible();
    expect(within(cells[2]).getByText(/units on hand/i)).toBeVisible();
    expect(within(cells[2]).getByText("385")).toBeVisible();
    expect(within(cells[3]).getByText(/pending actions/i)).toBeVisible();
    expect(within(cells[3]).getByText("3")).toBeVisible();
  });

  it("renders a semantic table with one row per facility and medicine", async () => {
    stubEngine();

    render(<ForecastWorkspace {...coordinatorProps} />);

    const table = await screen.findByRole("table", {
      name: /network inventory & stockout forecast/i,
    });
    expect(within(table).getAllByRole("row")).toHaveLength(10);

    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual([
      "Facility",
      "Medicine",
      "On hand",
      "Pipeline Inventory",
      "Predicted daily demand",
      "Days of inventory",
      "Lead time",
      "Batch projections",
      "Status",
    ]);
  });

  it("pairs every status badge with an icon and a text label", async () => {
    stubEngine();

    render(<ForecastWorkspace {...coordinatorProps} />);

    const table = await screen.findByRole("table", {
      name: /network inventory & stockout forecast/i,
    });
    const stockoutRow = within(table)
      .getAllByRole("row")
      .find((row) => row.textContent?.includes("Facility AMedicine X"));

    expect(stockoutRow).toBeDefined();
    const badge = within(stockoutRow as HTMLElement).getByText("Stockout risk");
    expect(badge.closest("[data-status]")).toHaveAttribute("data-status", "stockout");
    expect(badge.closest("[data-status]")?.querySelector("svg")).not.toBeNull();

    expect(
      within(table).getAllByText("Stable").length,
    ).toBeGreaterThan(0);
  });

  it("keeps the expiry waste signal visible for the near-expiry batch", async () => {
    stubEngine();

    render(<ForecastWorkspace {...coordinatorProps} />);

    const table = await screen.findByRole("table", {
      name: /network inventory & stockout forecast/i,
    });
    const wasteRow = within(table)
      .getAllByRole("row")
      .find((row) => row.textContent?.includes("Facility BMedicine X"));

    const row = within(wasteRow as HTMLElement);
    const wasteBadges = row.getAllByText("Waste risk");
    expect(wasteBadges).toHaveLength(2);
    expect(row.getByText("34.6")).toBeVisible();

    const details = row.getByRole("group");
    expect(details).not.toHaveAttribute("open");
    const summary = details.querySelector("summary");
    expect(summary).not.toBeNull();
    fireEvent.click(summary!);
    expect(details).toHaveAttribute("open");
    expect(row.getByText("B-X-01")).toBeVisible();
    expect(row.getByText(/65.4 units usable/i)).toBeVisible();
    expect(row.getByText(/34.6 units projected waste/i)).toBeVisible();
  });

  it("renders days of inventory against lead time and ranked recommendations with explanations", async () => {
    stubEngine();

    render(<ForecastWorkspace {...coordinatorProps} />);

    expect(await screen.findByRole("img", { name: /days of inventory remaining vs. lead time/i })).toBeVisible();
    const recommendations = await screen.findByRole("list", {
      name: /ranked ai recommendations/i,
    });
    const items = within(recommendations).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Lateral transfer · Facility B → Facility A");
    expect(items[0]).toHaveTextContent("Why");
    expect(items[0]).toHaveTextContent("Affected");
    expect(items[0]).toHaveTextContent("Expected outcome");
    expect(items[2]).toHaveTextContent("Procurement order · Facility A");
  });

  it("announces a loading state before the engine responds", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));

    render(<ForecastWorkspace {...coordinatorProps} />);

    expect(screen.getByText(/loading forecast/i)).toHaveAttribute("role", "status");
  });

  it("announces an engine failure instead of an empty dashboard", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));

    render(<ForecastWorkspace {...coordinatorProps} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(/AI engine did not respond/i);
  });
});
