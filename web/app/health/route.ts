import { engineUnavailable, fetchEngine } from "@/lib/engine";

export async function GET(): Promise<Response> {
  try {
    const response = await fetchEngine("/health");
    return Response.json(await response.json(), { status: response.status });
  } catch {
    return engineUnavailable();
  }
}
