import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  signInEmail: vi.fn(),
  signUpEmail: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/lib/auth-client", () => ({
  authClient: {
    signIn: { email: mocks.signInEmail },
    signUp: { email: mocks.signUpEmail },
  },
}));

import { LoginForm } from "@/components/auth/login-form";

describe("staff login form", () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.refresh.mockReset();
    mocks.signInEmail.mockReset().mockResolvedValue({ data: { token: "session-token" }, error: null });
    mocks.signUpEmail.mockReset().mockResolvedValue({ data: { token: "session-token" }, error: null });
  });

  it("signs in with email and password then opens the dashboard", async () => {
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "coordinator@medsupply.demo" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "medsupply-demo" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/dashboard"));
    expect(mocks.signInEmail).toHaveBeenCalledWith({
      email: "coordinator@medsupply.demo",
      password: "medsupply-demo",
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("signs in as a seeded demo pharmacist in one click", async () => {
    render(<LoginForm />);

    fireEvent.click(
      screen.getByRole("button", { name: /sign in as facility a pharmacist/i }),
    );

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/dashboard"));
    expect(mocks.signInEmail).toHaveBeenCalledWith({
      email: "pharmacist.a@medsupply.demo",
      password: "medsupply-demo",
    });
  });

  it("shows the auth error when the credentials are rejected", async () => {
    mocks.signInEmail.mockResolvedValue({
      data: null,
      error: { message: "Invalid email or password" },
    });

    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "coordinator@medsupply.demo" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /invalid email or password/i,
    );
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("creates an account from the sign-up form", async () => {
    render(<LoginForm />);

    fireEvent.click(screen.getByRole("button", { name: /need an account/i }));
    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "new.pharmacist@medsupply.demo" },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: "medsupply-demo" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^create account$/i }));

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/dashboard"));
    expect(mocks.signUpEmail).toHaveBeenCalledWith({
      email: "new.pharmacist@medsupply.demo",
      password: "medsupply-demo",
      name: "new.pharmacist",
    });
  });
});
