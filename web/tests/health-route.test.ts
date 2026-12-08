import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "@/app/health/route";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("container health route", () => {
  it("proxies the engine readiness response at the public /health path", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toMatch(/\/health$/);
      return Response.json({ status: "ok" });
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("returns a service error when the engine cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("unavailable"))));

    const response = await GET();

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "AI engine unavailable" });
  });
});
