import { afterEach, describe, expect, it, vi } from "vitest";
import { webAuthnConfig } from "@/lib/webauthn-config";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("WebAuthn relying-party configuration", () => {
  it("accepts an exact HTTPS origin whose host matches the RP ID", () => {
    vi.stubEnv("APP_URL", "https://trade.example.com");
    vi.stubEnv("WEBAUTHN_ORIGIN", "https://trade.example.com");
    vi.stubEnv("WEBAUTHN_RP_ID", "trade.example.com");
    vi.stubEnv("WEBAUTHN_RP_NAME", "Forex Weaver");

    expect(webAuthnConfig()).toEqual({
      origin: "https://trade.example.com",
      rpId: "trade.example.com",
      rpName: "Forex Weaver",
    });
  });

  it("accepts localhost HTTP only with the exact localhost RP ID", () => {
    vi.stubEnv("APP_URL", "http://localhost:3000");
    vi.stubEnv("WEBAUTHN_ORIGIN", "http://localhost:3000");
    vi.stubEnv("WEBAUTHN_RP_ID", "localhost");

    expect(webAuthnConfig().rpId).toBe("localhost");
  });

  it("rejects an RP ID that differs from the origin host", () => {
    vi.stubEnv("APP_URL", "https://trade.example.com");
    vi.stubEnv("WEBAUTHN_ORIGIN", "https://trade.example.com");
    vi.stubEnv("WEBAUTHN_RP_ID", "example.com");

    expect(() => webAuthnConfig()).toThrow(/host must match/i);
  });

  it("rejects non-HTTPS origins outside localhost", () => {
    vi.stubEnv("APP_URL", "http://trade.example.com");
    vi.stubEnv("WEBAUTHN_ORIGIN", "http://trade.example.com");
    vi.stubEnv("WEBAUTHN_RP_ID", "trade.example.com");

    expect(() => webAuthnConfig()).toThrow(/requires HTTPS/i);
  });

  it("rejects an origin containing a path or query", () => {
    vi.stubEnv("APP_URL", "https://trade.example.com");
    vi.stubEnv("WEBAUTHN_ORIGIN", "https://trade.example.com/login");
    vi.stubEnv("WEBAUTHN_RP_ID", "trade.example.com");

    expect(() => webAuthnConfig()).toThrow(/exact origin/i);
  });

  it("does not allow localhost RP ID for a different local hostname", () => {
    vi.stubEnv("APP_URL", "http://127.0.0.1:3000");
    vi.stubEnv("WEBAUTHN_ORIGIN", "http://127.0.0.1:3000");
    vi.stubEnv("WEBAUTHN_RP_ID", "localhost");

    expect(() => webAuthnConfig()).toThrow(/host must match/i);
  });
});
