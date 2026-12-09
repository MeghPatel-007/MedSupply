import { engineUnavailable, fetchEngine } from "@/lib/engine";
import { requireStaffSession } from "@/lib/session";

// Render free instances spin down; give the first request time to wake the engine.
export const maxDuration = 60;

export async function GET(request: Request): Promise<Response> {
  try {
    if (!(await requireStaffSession(request.headers))) {
      return Response.json({ error: "Authentication required" }, { status: 401 });
    }
  } catch {
    return Response.json({ error: "Authentication unavailable" }, { status: 503 });
  }

  try {
    const response = await fetchEngine("/baseline");
    if (!response.ok) {
      return engineUnavailable();
    }
    return Response.json(await response.json());
  } catch {
    return engineUnavailable();
  }
}
