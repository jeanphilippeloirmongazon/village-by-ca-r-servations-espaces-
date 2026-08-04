export type Role = "admin" | "manager" | "reader";

const ROLE_RANK: Record<Role, number> = { reader: 0, manager: 1, admin: 2 };

export function hasRole(role: Role, minimum: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum];
}
