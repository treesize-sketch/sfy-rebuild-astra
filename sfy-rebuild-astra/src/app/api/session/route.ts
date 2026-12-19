import { checkRateLimit } from "@/server/rateLimit";
import { serveSession } from "@/server/session";

export const maxDuration = 60;

export async function POST(request: Request) {
  const limit = checkRateLimit(request, { key: "session", limit: 60, windowMs: 60000 });
  if (!limit.ok) return Response.json({ error: "Please try again shortly." }, {
    status: 429, headers: { "Retry-After": String(limit.retryAfter) },
  });
  const reader = request.body?.getReader();
  if (!reader) return Response.json({ error: "Missing session request." }, { status: 400 });
  let data: unknown;
  try {
    const bytes = new Uint8Array(4096);
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        void reader.cancel().catch(() => {});
        return Response.json({ error: "Request too large." }, { status: 413 });
      }
      bytes.set(value, size);
      size += value.length;
    }
    data = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
  } catch {
    return Response.json({ error: "Invalid session request." }, { status: 400 });
  }
  return serveSession(data);
}
