import { ensureAuthReady } from "./auth";
import type { FacilityId, StaffRole } from "./demo-staff";

export type StaffSession = {
  user: {
    id: string;
    name: string;
    email: string;
    role: StaffRole;
    facility: FacilityId | null;
  };
  session: {
    id: string;
    expiresAt: Date;
  };
};

/**
 * Session plus the staff scope stored on the user row. Authorization in the
 * next ticket reads `role` and `facility` from here.
 */
export async function requireStaffSession(headers: Headers): Promise<StaffSession | null> {
  const { auth } = await ensureAuthReady();
  const current = await auth.api.getSession({ headers });
  if (!current) return null;

  const extra = current.user as typeof current.user & {
    role?: string | null;
    facility?: string | null;
  };

  return {
    user: {
      id: current.user.id,
      name: current.user.name,
      email: current.user.email,
      role: extra.role === "regional_coordinator" ? "regional_coordinator" : "facility_pharmacist",
      facility:
        extra.facility === "A" || extra.facility === "B" || extra.facility === "C"
          ? extra.facility
          : null,
    },
    session: {
      id: current.session.id,
      expiresAt: current.session.expiresAt,
    },
  };
}
