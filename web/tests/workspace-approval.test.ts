import { describe, expect, it } from "vitest";

import { approvalRestriction, authorizationScopeCopy } from "@/lib/workspace/approval";

const coordinator = { role: "regional_coordinator" as const, facility: null };
const pharmacistA = { role: "facility_pharmacist" as const, facility: "A" as const };
const unassigned = { role: "facility_pharmacist" as const, facility: null };

describe("approval policy", () => {
  it("lets the Regional Supply Coordinator approve any action", () => {
    expect(approvalRestriction(coordinator, ["B", "C"])).toBeNull();
  });

  it("lets a Facility Pharmacist approve actions involving their own Facility", () => {
    expect(approvalRestriction(pharmacistA, ["B", "A"])).toBeNull();
  });

  it("blocks a Facility Pharmacist with the role reason", () => {
    expect(approvalRestriction(pharmacistA, ["B", "C"])).toBe(
      "Only actions involving Facility A can be approved by your Facility Pharmacist role.",
    );
  });

  it("blocks an unassigned Facility Pharmacist", () => {
    expect(approvalRestriction(unassigned, ["A"])).toBe(
      "No facility assigned; approval is unavailable.",
    );
  });

  it("describes the same rule in Settings copy", () => {
    expect(authorizationScopeCopy(coordinator)).toEqual({
      permitted:
        "Approve any Lateral Transfer or Procurement Order across Facilities A, B and C.",
      restricted: "None.",
    });
    expect(authorizationScopeCopy(pharmacistA)).toEqual({
      permitted: "Approve transfers and procurement involving Facility A.",
      restricted: "Cannot approve actions that do not involve Facility A.",
    });
    expect(authorizationScopeCopy(unassigned)).toEqual({
      permitted: "No approvals until a facility is assigned.",
      restricted: "All Lateral Transfer and Procurement Order approvals.",
    });
  });
});
