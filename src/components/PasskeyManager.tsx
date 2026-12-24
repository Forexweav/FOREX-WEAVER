"use client";
import { useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";

type PasskeyItem = { id: string; name: string; createdAt: string; lastUsedAt: string | null; deviceType: string | null; backedUp: boolean };

export function PasskeyManager({ enabled }: { enabled: boolean }) {
  const [items, setItems] = useState<PasskeyItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function load() {
    const response = await fetch("/api/auth/passkey/credentials", { cache: "no-store" });
    if (response.ok) {
      const data = await response.json() as { passkeys: PasskeyItem[] };
      setItems(data.passkeys);
    }
  }
  useEffect(() => { void load(); }, []);
  async function addPasskey() {
    setBusy(true); setMessage("");
    try {
      const optionsResponse = await fetch("/api/auth/passkey/register", { cache: "no-store" });
      const options = await optionsResponse.json();
      if (!optionsResponse.ok) throw new Error(options.error ?? "Could not start passkey setup");
      const credential = await startRegistration({ optionsJSON: options });
      const verifyResponse = await fetch("/api/auth/passkey/register", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(credential),
      });
      const result = await verifyResponse.json();
      if (!verifyResponse.ok || !result.verified) throw new Error(result.error ?? "Passkey setup failed");
      setMessage("Passkey added. Your device may use fingerprint, face recognition, or its screen lock to confirm future logins.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Passkey setup failed");
    } finally { setBusy(false); }
  }
  async function removePasskey(id: string) {
    if (!window.confirm("Remove this passkey from your Forex Weaver account?")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/auth/passkey/credentials", {
        method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not remove passkey");
      setMessage("Passkey removed.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not remove passkey"); }
    finally { setBusy(false); }
  }
  return <div className="space-y-3">
    <p className="text-sm">Passkeys let you sign in using your device's secure screen lock. Depending on your phone or computer, that may be fingerprint, face recognition, or PIN. Forex Weaver never receives your biometric data.</p>
    {items.length ? <ul className="space-y-2">{items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
      <span><strong>{item.name}</strong><span className="block text-xs text-slate-500">{item.deviceType === "multiDevice" ? "Synced passkey" : "Device passkey"} · Added {new Date(item.createdAt).toLocaleDateString()}</span></span>
      <button type="button" className="btn-secondary" disabled={busy || !enabled} onClick={() => void removePasskey(item.id)}>Remove</button>
    </li>)}</ul> : <p className="text-sm text-slate-500">No passkeys added yet.</p>}
    <button type="button" className="btn" disabled={busy || !enabled} onClick={() => void addPasskey()}>{busy ? "Please wait…" : "Add a passkey"}</button>
    {!enabled && <p className="text-xs text-slate-500">Verify your password below before adding or removing a passkey.</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </div>;
}
