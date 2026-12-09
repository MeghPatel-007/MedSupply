import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: { signOut: mocks.signOut },
}));

import { SignOutButton } from "@/components/auth/sign-out-button";

describe("sign out", () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.refresh.mockReset();
    mocks.signOut.mockReset().mockResolvedValue({ data: { success: true }, error: null });
  });

  it("ends the session and returns to the login page", async () => {
    render(<SignOutButton />);
    fireEvent.click(screen.getByRole("button", { name: /sign out/i }));

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/login"));
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("shows why sign out failed and re-enables the button", async () => {
    mocks.signOut.mockRejectedValueOnce(new Error("network down"));

    render(<SignOutButton />);
    const button = screen.getByRole("button", { name: /sign out/i });
    fireEvent.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent("network down");
    expect(button).not.toBeDisabled();
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
