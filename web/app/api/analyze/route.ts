import { engineUnavailable, fetchEngine } from "@/lib/engine";
import { requireStaffSession } from "@/lib/session";

const MAX_REQUEST_BYTES = 1_048_576;

async function readJsonBody(request: Request): Promise<unknown | Response> {
  const contentType = request.headers
    .get("content-type")
    ?.split(";", 1)[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    return Response.json({ error: "Content-Type must be application/json" }, { status: 415 });
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    if (!/^\d+$/.test(contentLength)) {
      return Response.json({ error: "Invalid Content-Length" }, { status: 400 });
    }
    if (Number(contentLength) > MAX_REQUEST_BYTES) {
      return Response.json({ error: "Request body too large" }, { status: 413 });
    }
  }

  if (!request.body) return Response.json({ error: "JSON body required" }, { status: 400 });

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > MAX_REQUEST_BYTES) {
        await reader.cancel().catch(() => undefined);
        return Response.json({ error: "Request body too large" }, { status: 413 });
      }
      chunks.push(value);
    }
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}

export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  try {
    if (!(await requireStaffSession(request.headers))) {
      return Response.json({ error: "Authentication required" }, { status: 401 });
    }
  } catch {
    return Response.json({ error: "Authentication unavailable" }, { status: 503 });
  }

  const body = await readJsonBody(request);
  if (body instanceof Response) return body;

  try {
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
