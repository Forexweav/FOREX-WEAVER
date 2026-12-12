import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { readImage } from "@/lib/uploads";

export const dynamic = "force-dynamic";

/** Public avatar by account id. Only the image is served; nothing else about the user is exposed. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^FW-[A-Z2-9]{8}$/.test(id)) return new NextResponse(null, { status: 404 });
  const [row] = await getDb()
    .select({ p: schema.profiles.avatarPath })
    .from(schema.users)
    .innerJoin(schema.profiles, eq(schema.profiles.userId, schema.users.id))
    .where(eq(schema.users.accountId, id));
  const img = row?.p ? await readImage(row.p) : null;
  if (!img) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(img.data), {
    headers: { "Content-Type": img.mime, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=300", "Content-Security-Policy": "default-src 'none'" },
  });
}
