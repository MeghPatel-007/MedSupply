import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST as analyze } from "@/app/api/analyze/route";
import { GET as baseline } from "@/app/api/baseline/route";

const snapshot = {
  facilities: [{ id: "A", name: "Facility A", has_cold_chain: true }],
  medicines: [{ id: "X", name: "Medicine X", requires_cold_chain: false }],
  inventory: [],
  parameters: { buffer_days: 2, e_min_usable: 3, epsilon: 0.01 },
};

describe("engine proxy routes", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("proxies GET /api/baseline to the engine baseline endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(snapshot), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await baseline();

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8000/baseline",
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(snapshot);
  });

  it("forwards the analyzed snapshot and surge multiplier", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ surge_multiplier: 2 }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const request = new Request("http://localhost/api/analyze", {
      method: "POST",
      body: JSON.stringify({ surge_multiplier: 2, snapshot }),
    });
    const response = await analyze(request);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8000/analyze",
      expect.objectContaining({ method: "POST", cache: "no-store" }),
    );
    expect(JSON.parse(fetchMock.mock.calls[0][1]?.body as string)).toEqual({
      surge_multiplier: 2,
      snapshot,
    });
    expect(response.status).toBe(200);
  });

  it("answers 502 when the engine is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));

    const response = await baseline();

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "AI engine unavailable" });
  });
});
