/** Internal base URL of the stateless Python engine (see ADR-0001). */
export const ENGINE_URL = process.env.AI_ENGINE_URL ?? "http://127.0.0.1:8000";

/**
 * Call the engine from a route handler. Fresh data on every call: simulation
 * state lives in the browser, so nothing here may be cached.
 */
export async function fetchEngine(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${ENGINE_URL}${path}`, { ...init, cache: "no-store" });
}

export function engineUnavailable(): Response {
  return Response.json({ error: "AI engine unavailable" }, { status: 502 });
}
