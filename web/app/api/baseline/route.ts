import { engineUnavailable, fetchEngine } from "@/lib/engine";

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
