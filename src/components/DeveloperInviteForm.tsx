"use client";

import { useActionState } from "react";
import { createDeveloperInviteAdminAction } from "@/app/admin/actions";

export function DeveloperInviteForm({ slot, defaultEmail }: { slot: number; defaultEmail?: string | null }) {
  const [state, action, pending] = useActionState(createDeveloperInviteAdminAction, null);
  const linkStart = state?.ok?.indexOf("https://") ?? -1;
  const link = linkStart >= 0 ? state?.ok?.slice(linkStart).split(" ")[0] : undefined;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="slot" value={slot} />
      <div>
        <label className="label" htmlFor={`developer-invite-email-${slot}`}>Invite email (optional)</label>
        <input id={`developer-invite-email-${slot}`} name="invitedEmail" type="email" defaultValue={defaultEmail ?? ""} className="input" placeholder="developer@example.com" />
        <p className="mt-1 text-xs text-slate-500">If entered, only this email can claim the slot.</p>
      </div>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{state.error}</p>}
      {link && <div className="rounded-lg border border-emerald-500/40 bg-emerald-50 p-3 text-sm dark:bg-emerald-950/30">
        <p className="font-semibold text-emerald-800 dark:text-emerald-200">One-time invitation created</p>
        <a href={link} className="mt-2 block break-all underline" target="_blank" rel="noreferrer">{link}</a>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Copy and send this link securely. It expires in 7 days and can be claimed once.</p>
      </div>}
      <button className="btn w-full" disabled={pending}>{pending ? "Generating…" : state?.ok ? "Generate a replacement link" : "Generate invitation link"}</button>
    </form>
  );
}
