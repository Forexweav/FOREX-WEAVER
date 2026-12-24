"use client";
import { useState } from "react";
import { startAuthentication } from "@simplewebauthn/browser";

export function PasskeyLogin() {
  const [identifier, setIdentifier] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function loginWithPasskey() {
    setBusy(true); setMessage("");
    try {
      const optionsResponse = await fetch("/api/auth/passkey/login/options", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identifier }),
      });
      const options = await optionsResponse.json();
      if (!optionsResponse.ok) throw new Error(options.error ?? "Could not start passkey login");
      const assertion = await startAuthentication({ optionsJSON: options });
      const verifyResponse = await fetch("/api/auth/passkey/login/verify", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(assertion),
      });
      const result = await verifyResponse.json();
      if (!verifyResponse.ok || !result.verified) throw new Error(result.error ?? "Passkey login failed");
      window.location.assign(result.redirectTo ?? "/dashboard");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Passkey login failed");
    } finally { setBusy(false); }
  }
  return <div className="mb-4 space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
    <label htmlFor="passkey-identifier" className="label">Username or email for passkey login</label>
    <input id="passkey-identifier" value={identifier} onChange={(event) => setIdentifier(event.target.value)} autoComplete="username webauthn" className="input" />
    <button type="button" className="btn-secondary w-full" disabled={busy || !identifier.trim()} onClick={() => void loginWithPasskey()}>{busy ? "Waiting for your device…" : "Sign in with fingerprint / passkey"}</button>
    {message && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{message}</p>}
  </div>;
}
