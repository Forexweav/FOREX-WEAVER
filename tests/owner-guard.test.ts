import { describe, expect, it } from "vitest";
import { hasOwnerAccess } from "@/lib/owner-access";

describe("owner access policy", () => {
  it("allows only the owner role", () => {
    expect(hasOwnerAccess("owner")).toBe(true);
    expect(hasOwnerAccess("developer")).toBe(false);
    expect(hasOwnerAccess("subscriber")).toBe(false);
    expect(hasOwnerAccess(undefined)).toBe(false);
    expect(hasOwnerAccess(null)).toBe(false);
  });
});
