"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { getCurrentUser } from "@/lib/session";

export async function markNotificationReadAction(form: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const id = String(form.get("notificationId") ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) return;
  await getDb().update(schema.notifications)
    .set({ readAt: new Date() })
    .where(and(
      eq(schema.notifications.id, id),
      eq(schema.notifications.userId, user.id),
      isNull(schema.notifications.readAt),
    ));
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}

export async function markAllNotificationsReadAction() {
  const user = await getCurrentUser();
  if (!user) return;
  await getDb().update(schema.notifications)
    .set({ readAt: new Date() })
    .where(and(
      eq(schema.notifications.userId, user.id),
      isNull(schema.notifications.readAt),
    ));
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
}
