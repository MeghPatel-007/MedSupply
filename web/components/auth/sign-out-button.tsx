"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";

export function SignOutButton({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setError(result.error.message ?? "Sign out failed. Try again.");
        return;
      }
      router.push("/login");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign out failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={busy}
        className={`mt-3 rounded-button border px-3 py-1 label-mono transition-colors disabled:opacity-60 ${
          variant === "dark"
            ? "border-graphite text-lichen hover:border-lichen hover:text-paper"
            : "border-lichen text-abyssal-ink hover:border-graphite"
        }`}
        onClick={() => void signOut()}
      >
        Sign out
      </button>
      {error ? (
        <p
          role="alert"
          className={`mt-2 text-caption ${
            variant === "dark" ? "text-paper" : "text-abyssal-ink"
          }`}
        >
          {error}
        </p>
      ) : null}
    </>
  );
}
