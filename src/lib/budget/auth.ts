import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { hasRole, type Role } from "@/lib/budget/roles";

export type { Role } from "@/lib/budget/roles";
export { hasRole } from "@/lib/budget/roles";

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
};

export class ForbiddenError extends Error {}

export function assertRole(role: Role, minimum: Role): void {
  if (!hasRole(role, minimum)) {
    throw new ForbiddenError(`Action réservée au rôle "${minimum}" ou supérieur (rôle actuel : "${role}").`);
  }
}

/**
 * Resolves the signed-in user and their role. Without Supabase configured,
 * every /budget/* route is a full-access demo (see docs/budget-tracking) —
 * this returns a virtual admin user so the whole app stays testable without
 * setting up a real Supabase project.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (!isSupabaseConfigured) {
    return { id: "demo-user", email: "demo@village-by-ca.fr", fullName: "Utilisateur démo", role: "admin" };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  return {
    id: user.id,
    email: user.email ?? "",
    fullName: profile?.full_name ?? user.email ?? "Utilisateur",
    // No profile row yet → least privilege, never assume write access.
    role: profile?.role ?? "reader",
  };
}

export async function getCurrentRole(): Promise<Role> {
  const user = await getCurrentUser();
  return user?.role ?? "reader";
}

/** Fetches the current role and throws ForbiddenError if it's below `minimum` — call at the top of any mutating Server Action. */
export async function requireRole(minimum: Role): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new ForbiddenError("Connexion requise.");
  assertRole(user.role, minimum);
  return user;
}
