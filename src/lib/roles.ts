export const ROLES = ["citizen", "moderator", "admin"] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  citizen: "Citizen",
  moderator: "Moderator",
  admin: "Admin",
};

/** Roles are ranked: an admin can do everything a moderator can. */
export function hasRole(role: Role, required: Role): boolean {
  return ROLES.indexOf(role) >= ROLES.indexOf(required);
}
