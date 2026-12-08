import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireStaffSession: vi.fn(),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT:/login");
  }),
}));

vi.mock("@/lib/session", () => ({ requireStaffSession: mocks.requireStaffSession }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

import DashboardPage from "@/app/dashboard/page";

describe("protected dashboard route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects a visitor with no staff session to the login page", async () => {
    mocks.requireStaffSession.mockResolvedValue(null);

    await expect(DashboardPage()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
  });

  it("renders the dashboard for an authenticated staff member", async () => {
    mocks.requireStaffSession.mockResolvedValue({
      user: { id: "1", name: "Coordinator", role: "regional_coordinator", facility: null },
      session: { id: "session-1", expiresAt: new Date("2027-01-01T00:00:00.000Z") },
    });

    const page = await DashboardPage();

    expect(page).toBeTruthy();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
