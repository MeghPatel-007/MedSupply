import { engineUnavailable, fetchEngine } from "@/lib/engine";

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    const response = await fetchEngine("/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      // Surface the engine's validation detail so the UI can explain a bad request.
      return Response.json(await response.json(), { status: response.status });
    }
    return Response.json(await response.json());
  } catch {
    return engineUnavailable();
  }
}
