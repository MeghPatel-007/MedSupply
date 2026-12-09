export type StaffRole = "regional_coordinator" | "facility_pharmacist";
export type FacilityId = "A" | "B" | "C";

/** Authenticated staff identity plus the scope used for approval policy. */
export type StaffProfile = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  facility: FacilityId | null;
};

export type DemoStaff = {
  id: string;
  name: string;
  email: string;
  /** Demo-only credential. Real deployments still sign in through Better Auth. */
  password: string;
  role: StaffRole;
  facility: FacilityId | null;
  label: string;
};

export const DEMO_STAFF: readonly DemoStaff[] = [
  {
    id: "coordinator",
    name: "Regional Supply Coordinator",
    email: "coordinator@medsupply.demo",
    password: "medsupply-demo",
    role: "regional_coordinator",
    facility: null,
    label: "Regional Supply Coordinator",
  },
  {
    id: "pharmacist-a",
    name: "Facility A Pharmacist",
    email: "pharmacist.a@medsupply.demo",
    password: "medsupply-demo",
    role: "facility_pharmacist",
    facility: "A",
    label: "Facility A Pharmacist",
  },
  {
    id: "pharmacist-b",
    name: "Facility B Pharmacist",
    email: "pharmacist.b@medsupply.demo",
    password: "medsupply-demo",
    role: "facility_pharmacist",
    facility: "B",
    label: "Facility B Pharmacist",
  },
  {
    id: "pharmacist-c",
    name: "Facility C Pharmacist",
    email: "pharmacist.c@medsupply.demo",
    password: "medsupply-demo",
    role: "facility_pharmacist",
    facility: "C",
    label: "Facility C Pharmacist",
  },
] as const;

export function staffRoleLabel(role: StaffRole | null | undefined): string {
  return role === "regional_coordinator"
    ? "Regional Supply Coordinator"
    : "Facility Pharmacist";
}

export function staffFacilityLabel(facility: FacilityId | null | undefined): string {
  return facility ? `Facility ${facility}` : "All facilities";
}
