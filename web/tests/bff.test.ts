import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as analyze } from "@/app/api/analyze/route";
import { GET as baseline } from "@/app/api/baseline/route";
import { requireStaffSession } from "@/lib/session";

vi.mock("@/lib/session", () => ({ requireStaffSession: vi.fn() }));

const snapshot = {
  facilities: [{ id: "A", name: "Facility A", has_cold_chain: true }],
  medicines: [{ id: "X", name: "Medicine X", requires_cold_chain: false }],
  inventory: [],
  parameters: { buffer_days: 2, e_min_usable: 3, epsilon: 0.01 },
};

describe("engine proxy routes", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.stubEnv("AI_ENGINE_TOKEN", "test-engine-token");
    vi.mocked(requireStaffSession).mockResolvedValue({
      user: {
        id: "staff-coordinator",
        name: "Coordinator",
        email: "coordinator@example.test",
        role: "regional_coordinator",
        facility: null,
      },
      session: { id: "session-1", expiresAt: new Date("2027-01-01") },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("proxies GET /api/baseline to the engine baseline endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(snapshot), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await baseline(new Request("http://localhost/api/baseline"));

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:8000/baseline",
      expect.objectContaining({ cache: "no-store" }),
    );
    expect(
      new Headers(fetchMock.mock.calls[0][1]?.headers).get("authorization"),
    ).toBe("Bearer test-engine-token");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(snapshot);
  });

  it("rejects an unauthenticated baseline request without calling the engine", async () => {
    vi.mocked(requireStaffSession).mockResolvedValueOnce(null);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await baseline(new Request("http://localhost/api/baseline"));

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards the analyzed snapshot and surge multiplier", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ surge_multiplier: 2 }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const request = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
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

  it("rejects an unauthenticated analysis request before parsing or calling the engine", async () => {
    vi.mocked(requireStaffSession).mockResolvedValueOnce(null);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const request = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });

    const response = await analyze(request);

    expect(response.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards engine validation failures with their status", async () => {
    const detail = { detail: [{ msg: "Unknown facility_id" }] };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json(detail, { status: 422 })),
    );
    const request = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ surge_multiplier: 2, snapshot }),
    });

    const response = await analyze(request);

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual(detail);
  });

  it("rejects non-JSON requests without calling the engine", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const request = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "{}",
    });

    const response = await analyze(request);

    expect(response.status).toBe(415);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const request = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });

    const response = await analyze(request);

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 413 when streamed JSON exceeds the body limit", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const body = JSON.stringify({ padding: "x".repeat(1_048_576) });
    const request = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });

    const response = await analyze(request);

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("answers 502 when the engine is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));

    const response = await baseline(new Request("http://localhost/api/baseline"));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "AI engine unavailable" });
  });
});
