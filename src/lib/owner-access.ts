/** Owner privileges must be based on the authenticated user's database role. */
export function hasOwnerAccess(role: string | null | undefined): boolean {
  return role === "owner";
}
