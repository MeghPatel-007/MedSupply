/**
 * Approval policy for a staff member's facility scope.
 *
 * A Facility Pharmacist may only approve actions involving their own Facility.
 * A Regional Supply Coordinator may approve any action. The same rule owns the
 * reason shown on a blocked action and the copy shown in Settings, so the two
 * cannot drift.
 */

import type { FacilityId, StaffRole } from "@/lib/demo-staff";

export type ApprovalStaff = {
  role: StaffRole;
  facility: FacilityId | null;
};

/** Returns why an action is blocked, or null when the staff member may approve it. */
export function approvalRestriction(
  staff: ApprovalStaff,
  facilityIds: string[],
): string | null {
  if (staff.role === "regional_coordinator") return null;
  if (!staff.facility) return "No facility assigned; approval is unavailable.";
  return facilityIds.includes(staff.facility)
    ? null
    : `Only actions involving Facility ${staff.facility} can be approved by your Facility Pharmacist role.`;
}

/** Settings copy for the same rule: what the staff member may and may not approve. */
export function authorizationScopeCopy(staff: ApprovalStaff): {
  permitted: string;
  restricted: string;
} {
  if (staff.role === "regional_coordinator") {
    return {
      permitted:
        "Approve any Lateral Transfer or Procurement Order across Facilities A, B and C.",
      restricted: "None.",
    };
  }
  if (!staff.facility) {
    return {
      permitted: "No approvals until a facility is assigned.",
      restricted: "All Lateral Transfer and Procurement Order approvals.",
    };
  }
  return {
    permitted: `Approve transfers and procurement involving Facility ${staff.facility}.`,
    restricted: `Cannot approve actions that do not involve Facility ${staff.facility}.`,
  };
}
