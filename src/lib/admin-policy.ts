export const DEVELOPER_PERMISSION_KEYS = [
  "view_users",
  "manage_feedback",
  "publish_announcements",
  "view_platform_status",
] as const;

export type DeveloperPermission = (typeof DEVELOPER_PERMISSION_KEYS)[number];

export function canChangeAccountAccess(input: {
  actorId: string;
  targetId: string;
  targetRole: string;
  targetStatus: string;
}): boolean {
  return input.actorId !== input.targetId
    && input.targetRole !== "owner"
    && input.targetStatus !== "pending_deletion";
}

export function normalizeDeveloperPermissions(values: string[]): DeveloperPermission[] | null {
  if (values.some((value) => !DEVELOPER_PERMISSION_KEYS.includes(value as DeveloperPermission))) return null;
  return [...new Set(values)] as DeveloperPermission[];
}
