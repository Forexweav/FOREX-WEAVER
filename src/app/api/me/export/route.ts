import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { exportUserData } from "@/lib/account-service";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await exportUserData(getDb(), user.id);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="forex-weaver-${user.accountId}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
