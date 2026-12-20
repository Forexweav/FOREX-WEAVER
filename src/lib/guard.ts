import { redirect } from "next/navigation";
import { getCurrentUser } from "./session";
import { hasOwnerAccess } from "./owner-access";

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Server-side owner gate; never trusts client-provided role data. */
export async function requireOwner() {
  const user = await requireUser();
  if (!hasOwnerAccess(user.role)) redirect("/dashboard");
  return user;
}

/** Server-side gate for owner-assigned developer capabilities. */
export async function requireDeveloperPermission(permission: string) {
  const user = await requireUser();
  if (user.role !== "developer" || !Array.isArray(user.permissions) || !user.permissions.includes(permission)) {
    redirect("/developer");
  }
  return user;
}
