"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";

export function SignOutButton({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <button
      type="button"
      disabled={busy}
      className={`mt-3 rounded-button border px-3 py-1 label-mono transition-colors disabled:opacity-60 ${
        variant === "dark"
          ? "border-graphite text-lichen hover:border-lichen hover:text-paper"
          : "border-lichen text-abyssal-ink hover:border-graphite"
      }`}
      onClick={async () => {
        setBusy(true);
        await authClient.signOut();
        router.push("/login");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
