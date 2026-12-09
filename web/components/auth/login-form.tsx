"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { DEMO_STAFF, type DemoStaff } from "@/lib/demo-staff";

type Mode = "sign-in" | "sign-up";

/** Better Auth's default minimum password length. */
const MIN_PASSWORD_LENGTH = 8;

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Authentication failed. Check your email and password.";
}

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function finish(action: () => Promise<{ error: { message?: string } | null }>) {
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (result.error) {
        setError(result.error.message ?? "Authentication failed.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setBusy(false);
    }
  }

  function submitCredentials(email: string, password: string) {
    return finish(() =>
      mode === "sign-in"
        ? authClient.signIn.email({ email, password })
        : authClient.signUp.email({
            email,
            password,
            name: email.split("@")[0] || email,
          }),
    );
  }

  function signInAsDemo(staff: DemoStaff) {
    return finish(() =>
      authClient.signIn.email({ email: staff.email, password: staff.password }),
    );
  }

  return (
    <div>
      <p className="label-mono text-graphite">Authorized staff</p>
      <h1 className="mt-4 text-[42px] leading-[1.2] tracking-[-0.006em]">
        {mode === "sign-in" ? "Sign in." : "Create account."}
      </h1>
      <p className="mt-3 text-body text-graphite">
        Network forecasting and approvals for Facilities A, B and C.
      </p>

      <form
        className="mt-10 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          void submitCredentials(
            String(data.get("email") ?? ""),
            String(data.get("password") ?? ""),
          );
        }}
      >
        <div>
          <label htmlFor="email" className="label-mono text-graphite">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="mt-2 w-full rounded-button border border-lichen bg-paper px-3 py-2 text-body text-abyssal-ink"
          />
        </div>

        <div>
          <label htmlFor="password" className="label-mono text-graphite">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
            required
            minLength={MIN_PASSWORD_LENGTH}
            className="mt-2 w-full rounded-button border border-lichen bg-paper px-3 py-2 text-body text-abyssal-ink"
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-button border border-graphite bg-tissue px-3 py-2 text-caption text-abyssal-ink"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-button bg-abyssal-ink px-4 py-3 label-mono text-paper disabled:opacity-60"
        >
          {mode === "sign-in" ? "Sign in" : "Create account"}
        </button>
      </form>

      <button
        type="button"
        className="mt-4 label-mono text-graphite underline underline-offset-4"
        onClick={() => {
          setError(null);
          setMode(mode === "sign-in" ? "sign-up" : "sign-in");
        }}
      >
        {mode === "sign-in" ? "Need an account? Sign up" : "Already have an account? Sign in"}
      </button>

      <div className="mt-10 border-t border-lichen pt-6">
        <p className="label-mono text-graphite">Demo staff sign-in</p>
        <ul className="mt-4 grid grid-cols-1 gap-2">
          {DEMO_STAFF.map((staff) => (
            <li key={staff.id}>
              <button
                type="button"
                disabled={busy}
                aria-label={`Sign in as ${staff.label}`}
                onClick={() => void signInAsDemo(staff)}
                className="flex w-full items-center justify-between rounded-button border border-lichen px-3 py-2 text-left label-mono text-abyssal-ink transition-colors hover:border-graphite disabled:opacity-60"
              >
                <span>{staff.label}</span>
                <span aria-hidden="true">→</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
