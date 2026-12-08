"use client";

import { useEffect, useState } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { staffFacilityLabel, staffRoleLabel } from "@/lib/demo-staff";
import type { FacilityId, StaffRole } from "@/lib/demo-staff";

type WorkspaceSettingsProps = {
  staff: {
    id: string;
    name: string;
    email: string;
    role: StaffRole;
    facility: FacilityId | null;
  };
  session: { id: string; expiresAt: string };
  onResetSimulation: () => void;
  resetting: boolean;
};

type Theme = "light" | "dark";

export function WorkspaceSettings({
  staff,
  session,
  onResetSimulation,
  resetting,
}: WorkspaceSettingsProps) {
  const [theme, setTheme] = useState<Theme>("light");
  const isCoordinator = staff.role === "regional_coordinator";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section
        aria-labelledby="staff-profile-title"
        className="rounded-card border border-lichen bg-paper p-6"
      >
        <h2 id="staff-profile-title" className="label-mono text-abyssal-ink">Staff Profile</h2>
        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><dt className="label-mono text-graphite">Name</dt><dd className="mt-1 text-body">{staff.name}</dd></div>
          <div><dt className="label-mono text-graphite">Email</dt><dd className="mt-1 text-body">{staff.email}</dd></div>
          <div><dt className="label-mono text-graphite">Staff ID</dt><dd className="mt-1 break-all font-mono text-caption">{staff.id}</dd></div>
          <div><dt className="label-mono text-graphite">Role</dt><dd className="mt-1 text-body">{staffRoleLabel(staff.role)}</dd></div>
          <div><dt className="label-mono text-graphite">Assigned Facility</dt><dd className="mt-1 text-body">{staffFacilityLabel(staff.facility)}</dd></div>
        </dl>
      </section>

      <section
        aria-labelledby="authorization-scope-title"
        className="rounded-card border border-lichen bg-tissue p-6"
      >
        <h2 id="authorization-scope-title" className="label-mono text-abyssal-ink">Authorization Scope</h2>
        <dl className="mt-5 space-y-4">
          <div>
            <dt className="label-mono text-graphite">Permitted</dt>
            <dd className="mt-1 text-body text-abyssal-ink">
              {isCoordinator
                ? "Approve any Lateral Transfer or Procurement Order across Facilities A, B and C."
                : staff.facility
                  ? `Approve transfers and procurement involving Facility ${staff.facility}.`
                  : "No approvals until a facility is assigned."}
            </dd>
          </div>
          <div>
            <dt className="label-mono text-graphite">Restricted</dt>
            <dd className="mt-1 text-body text-abyssal-ink">
              {isCoordinator
                ? "None."
                : staff.facility
                  ? `Cannot approve actions that do not involve Facility ${staff.facility}.`
                  : "All Lateral Transfer and Procurement Order approvals."}
            </dd>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="active-session-title"
        className="rounded-card border border-lichen bg-paper p-6"
      >
        <h2 id="active-session-title" className="label-mono text-abyssal-ink">Active Better Auth Session</h2>
        <dl className="mt-5 space-y-4">
          <div><dt className="label-mono text-graphite">Session ID</dt><dd className="mt-1 break-all font-mono text-caption">{session.id}</dd></div>
          <div><dt className="label-mono text-graphite">Expires</dt><dd className="mt-1 text-body">{new Date(session.expiresAt).toLocaleString()}</dd></div>
        </dl>
        <SignOutButton variant="light" />
      </section>

      <section
        aria-labelledby="workspace-preferences-title"
        className="rounded-card border border-lichen bg-paper p-6"
      >
        <h2 id="workspace-preferences-title" className="label-mono text-abyssal-ink">Workspace Preferences</h2>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="button"
            aria-pressed={theme === "dark"}
            onClick={toggleTheme}
            className="rounded-button border border-lichen bg-paper px-3 py-2 label-mono text-abyssal-ink transition-colors hover:border-graphite focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-abyssal-ink"
          >
            {theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          </button>
          <button
            type="button"
            onClick={onResetSimulation}
            disabled={resetting}
            className="rounded-button border border-graphite bg-paper px-3 py-2 label-mono text-abyssal-ink transition-colors hover:bg-abyssal-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-abyssal-ink disabled:opacity-60"
          >
            {resetting ? "Resetting…" : "Reset Simulation"}
          </button>
        </div>
      </section>
    </div>
  );
}
