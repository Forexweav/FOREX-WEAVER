import { appUrl } from "@/lib/email";

export function webAuthnConfig() {
  const rpId = process.env.WEBAUTHN_RP_ID?.trim() || new URL(appUrl()).hostname;
  const origin = process.env.WEBAUTHN_ORIGIN?.trim() || new URL(appUrl()).origin;
  const rpName = process.env.WEBAUTHN_RP_NAME?.trim() || "Forex Weaver";
  if (!rpId || !origin || origin.endsWith("/")) throw new Error("WebAuthn RP configuration is invalid");
  const parsed = new URL(origin);
  if (parsed.origin !== origin) throw new Error("WEBAUTHN_ORIGIN must be an exact origin without a path, query, or fragment");
  if (parsed.hostname === "localhost" ? rpId !== "localhost" : parsed.hostname !== rpId) {
    throw new Error("WEBAUTHN_ORIGIN host must match WEBAUTHN_RP_ID");
  }
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
    throw new Error("WebAuthn requires HTTPS outside localhost");
  }
  return { rpId, origin, rpName };
}
