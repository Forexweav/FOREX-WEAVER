import { getDb } from "@/db";
import { buildControlState } from "@/lib/trading/worker-api";
import { workerRoute } from "@/lib/trading/worker-route";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return workerRoute(req, ({ hostId }) => buildControlState(getDb(), hostId));
}
