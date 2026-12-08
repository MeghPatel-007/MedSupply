import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { ForecastWorkspace } from "@/components/dashboard/forecast-workspace";
import { staffFacilityLabel, staffRoleLabel } from "@/lib/demo-staff";
import { requireStaffSession } from "@/lib/session";

export default async function DashboardPage() {
  const session = await requireStaffSession(await headers());
  if (!session) redirect("/login");

  return (
    <main className="flex-1">
      <header className="band-dark bg-abyssal-ink text-paper">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-6 pt-12 pb-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="label-mono text-paper/70">Project MedSupply</p>
            <h1 className="mt-4 text-[42px] leading-[1.2] tracking-[-0.006em]">
              Network forecast.
            </h1>
            <p className="mt-3 max-w-[560px] text-body text-paper/70">
              Stockout and expiry intelligence for Facilities A, B and C across Medicines X, Y
              and Z.
            </p>
          </div>

          <div className="shrink-0 sm:text-right">
            <p className="label-mono text-paper">{session.user.name}</p>
            <p className="mt-1 text-caption text-paper/70">
              {staffRoleLabel(session.user.role)} ·{" "}
              {staffFacilityLabel(session.user.facility)}
            </p>
            <SignOutButton />
          </div>
        </div>
      </header>

      <ForecastWorkspace
        staff={session.user}
        session={{ id: session.session.id, expiresAt: session.session.expiresAt.toISOString() }}
      />
    </main>
  );
}
