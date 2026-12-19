import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { getCurrentUser } from "@/lib/session";
import { readImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** Private user-owned screenshot; never serve a profit upload without an authenticated owner match. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 401, headers: { "Cache-Control": "no-store" } });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const [row] = await getDb().select({ filePath: schema.profitUploads.filePath })
    .from(schema.profitUploads)
    .where(eq(schema.profitUploads.id, id))
    .limit(1);
  if (!row) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const owned = await getDb().select({ id: schema.profitUploads.id })
    .from(schema.profitUploads)
    .where(eq(schema.profitUploads.userId, user.id))
    .limit(50);
  if (!owned.some((item) => item.id === id)) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const img = await readImage(row.filePath);
  if (!img) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return new NextResponse(new Uint8Array(img.data), {
    headers: {
      "Content-Type": img.mime,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
