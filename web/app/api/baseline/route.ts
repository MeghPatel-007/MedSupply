import { engineUnavailable, fetchEngine } from "@/lib/engine";

// Render free instances spin down; give the first request time to wake the engine.
export const maxDuration = 60;

export async function GET(): Promise<Response> {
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
