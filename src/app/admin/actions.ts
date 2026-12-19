"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireOwner } from "@/lib/guard";
import { clientContext } from "@/lib/session";
import { randomToken, sha256Hex } from "@/lib/crypto";
import { appUrl } from "@/lib/email";
import type { FormState } from "@/app/actions";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function audit(actorUserId: string, action: string, targetType: string, targetId: string, metadata: Record<string, unknown>) {
  const ctx = await clientContext();
  await getDb().insert(schema.auditLogs).values({
    actorUserId, action, targetType, targetId, ip: ctx.ip ?? null, metadata,
  });
}

export async function updateFeedbackAdminAction(_: FormState, f: FormData): Promise<FormState> {
  const owner = await requireOwner();
  const id = str(f, "feedbackId");
  const status = str(f, "status");
  const response = str(f, "adminResponse");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Invalid feedback reference." };
  if (!["pending", "in_progress", "resolved"].includes(status)) return { error: "Choose a valid feedback status." };
  if (response.length > 5000) return { error: "Response must be 5,000 characters or fewer." };

  const db = getDb();
  const [existing] = await db.select({ id: schema.feedback.id, userId: schema.feedback.userId }).from(schema.feedback).where(eq(schema.feedback.id, id)).limit(1);
  if (!existing) return { error: "Feedback item was not found." };
  await db.update(schema.feedback).set({
    status: status as "pending" | "in_progress" | "resolved",
    adminResponse: response || null,
    respondedAt: response ? new Date() : null,
  }).where(eq(schema.feedback.id, id));
  if (response) {
    await db.insert(schema.notifications).values({ userId: existing.userId, type: "feedback_response", body: `An administrator responded to your feedback: ${response}` });
  }
  await audit(owner.id, "admin.feedback.updated", "feedback", id, { status, responseAdded: Boolean(response) });
  revalidatePath("/admin");
  return { ok: "Feedback record updated." };
}

export async function publishAnnouncementAdminAction(_: FormState, f: FormData): Promise<FormState> {
  const owner = await requireOwner();
  const title = str(f, "title");
  const body = str(f, "body");
  if (title.length < 3 || title.length > 160) return { error: "Title must be between 3 and 160 characters.", values: { title, body } };
  if (body.length < 5 || body.length > 10000) return { error: "Announcement must be between 5 and 10,000 characters.", values: { title, body } };
  const [created] = await getDb().insert(schema.announcements).values({
    title, body, publishedByUserId: owner.id,
  }).returning({ id: schema.announcements.id });
  await audit(owner.id, "admin.announcement.published", "announcement", created.id, { title });
  revalidatePath("/admin");
  revalidatePath("/dashboard");
  return { ok: "Announcement published." };
}

const SETTING_KEYS = new Set(["support_email", "whatsapp_group_url", "telegram_group_url"]);
export async function updatePlatformSettingAdminAction(_: FormState, f: FormData): Promise<FormState> {
  const owner = await requireOwner();
  const key = str(f, "key");
  const value = str(f, "value");
  if (!SETTING_KEYS.has(key)) return { error: "That platform setting is not editable here." };
  if (value.length > 320) return { error: "Value is too long." };
  if (key === "support_email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { error: "Enter a valid support email address." };
  if (key !== "support_email" && value) {
    try {
      const url = new URL(value);
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
    } catch { return { error: "Enter a valid http or https URL." }; }
  }
  const db = getDb();
  await db.insert(schema.platformSettings).values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.platformSettings.key, set: { value, updatedAt: new Date() } });
  await audit(owner.id, "admin.platform_setting.updated", "platform_setting", key, { valueChanged: true });
  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: "Platform setting saved." };
}


/** Creates or rotates a single slot-bound invitation. The raw token is shown once only. */
export async function createDeveloperInviteAdminAction(_: FormState, f: FormData): Promise<FormState> {
  const owner = await requireOwner();
  const slot = Number(str(f, "slot"));
  const invitedEmail = str(f, "invitedEmail").toLowerCase();
  if (!Number.isInteger(slot) || slot < 1 || slot > 5) return { error: "Choose a valid developer slot." };
  if (invitedEmail && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(invitedEmail)) return { error: "Enter a valid email address." };
  const db = getDb();
  const [current] = await db.select({ slot: schema.developerSlots.slot, claimedByUserId: schema.developerSlots.claimedByUserId })
    .from(schema.developerSlots).where(eq(schema.developerSlots.slot, slot)).limit(1);
  if (!current) return { error: "Developer slot not found." };
  if (current.claimedByUserId) return { error: "This slot is already claimed. Revoke its developer account first if it should be reused." };
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.update(schema.developerSlots).set({
    invitedEmail: invitedEmail || null,
    inviteTokenHash: sha256Hex(token),
    inviteExpiresAt: expiresAt,
  }).where(eq(schema.developerSlots.slot, slot));
  await audit(owner.id, "admin.developer_invite.created", "developer_slot", String(slot), { emailBound: Boolean(invitedEmail), expiresAt: expiresAt.toISOString() });
  revalidatePath("/admin");
  const link = `${appUrl()}/register/developer?invite=${token}`;
  return { ok: `Developer ${slot} invitation (expires in 7 days): ${link}` };
}
