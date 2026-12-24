import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { passkeys } from "@/db/schema";
import { getCurrentUser, hasPasskeyReauth } from "@/lib/session";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const rows = await getDb().select({
    id: passkeys.id,
    name: passkeys.name,
    createdAt: passkeys.createdAt,
    lastUsedAt: passkeys.lastUsedAt,
    deviceType: passkeys.deviceType,
    backedUp: passkeys.backedUp,
  }).from(passkeys).where(eq(passkeys.userId, user.id));
  return NextResponse.json({ passkeys: rows }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!(await hasPasskeyReauth(user.id))) return NextResponse.json({ error: "Verify your password first" }, { status: 403 });
  try {
    const body = await request.json() as { id?: unknown };
    if (typeof body.id !== "string" || body.id.length > 64) return NextResponse.json({ error: "Invalid passkey" }, { status: 400 });
    const deleted = await getDb().delete(passkeys).where(and(eq(passkeys.id, body.id), eq(passkeys.userId, user.id))).returning({ id: passkeys.id });
    if (!deleted.length) return NextResponse.json({ error: "Passkey not found" }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Could not remove passkey" }, { status: 400 });
  }
}
