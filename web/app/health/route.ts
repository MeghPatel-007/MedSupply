import { engineUnavailable, fetchEngine } from "@/lib/engine";

// Render free instances spin down; give the first request time to wake the engine.
export const maxDuration = 60;

export async function GET(): Promise<Response> {
  try {
    const response = await fetchEngine("/health");
    return Response.json(await response.json(), { status: response.status });
  } catch {
    return engineUnavailable();
  }
}
