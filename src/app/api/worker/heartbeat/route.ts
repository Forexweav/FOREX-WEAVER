import { getDb } from "@/db";
import { recordHeartbeat } from "@/lib/trading/worker-api";
import { workerRoute } from "@/lib/trading/worker-route";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return workerRoute(req, async ({ hostId, body }) => {
    let json: unknown;
    try { json = JSON.parse(body); } catch { return { ok: false, error: "Invalid JSON" }; }
    return recordHeartbeat(getDb(), hostId, json);
  });
}
