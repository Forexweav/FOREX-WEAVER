import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { authenticateWorker } from "./worker-auth";

/** Shared wrapper for worker endpoints: reads the raw body, verifies the signature, then runs the handler. */
export async function workerRoute(
  req: Request,
  handler: (ctx: { hostId: string; body: string }) => Promise<unknown>,
) {
  const body = req.method === "GET" ? "" : await req.text();
  if (body.length > 100_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  const url = new URL(req.url);
  const auth = await authenticateWorker(getDb(), {
    hostId: req.headers.get("x-fw-host") ?? "",
    timestamp: Number(req.headers.get("x-fw-timestamp")),
    nonce: req.headers.get("x-fw-nonce") ?? "",
    signature: req.headers.get("x-fw-signature") ?? "",
    method: req.method,
    path: url.pathname,
    body,
  });
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const result = await handler({ hostId: auth.hostId, body });
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
