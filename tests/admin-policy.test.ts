import { describe, expect, it } from "vitest";
import { canChangeAccountAccess, normalizeDeveloperPermissions } from "@/lib/admin-policy";

describe("admin account policy", () => {
  it("never allows changing the owner or the acting account", () => {
    expect(canChangeAccountAccess({ actorId: "owner-id", targetId: "owner-id", targetRole: "owner", targetStatus: "active" })).toBe(false);
    expect(canChangeAccountAccess({ actorId: "owner-id", targetId: "other-owner", targetRole: "owner", targetStatus: "active" })).toBe(false);
  });

  it("does not change accounts already pending deletion", () => {
    expect(canChangeAccountAccess({ actorId: "owner-id", targetId: "user-id", targetRole: "subscriber", targetStatus: "pending_deletion" })).toBe(false);
  });

  it("allows eligible non-owner accounts", () => {
    expect(canChangeAccountAccess({ actorId: "owner-id", targetId: "user-id", targetRole: "subscriber", targetStatus: "active" })).toBe(true);
    expect(canChangeAccountAccess({ actorId: "owner-id", targetId: "dev-id", targetRole: "developer", targetStatus: "suspended" })).toBe(true);
  });

  it("deduplicates supported developer permissions", () => {
    expect(normalizeDeveloperPermissions(["view_users", "view_users", "manage_feedback"])).toEqual(["view_users", "manage_feedback"]);
  });

  it("rejects unknown or owner-level permissions", () => {
    expect(normalizeDeveloperPermissions(["owner"])).toBeNull();
    expect(normalizeDeveloperPermissions(["admin_access"])).toBeNull();
  });
});
