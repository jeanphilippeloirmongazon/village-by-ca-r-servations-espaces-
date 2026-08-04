import { isSupabaseConfigured, createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { ORG_ID } from "./fallback-data";
import type { Role } from "./auth";

export type ManagedUser = {
  id: string;
  fullName: string;
  email: string | null;
  role: Role;
};

export async function listUsers(): Promise<ManagedUser[]> {
  if (!isSupabaseConfigured) {
    return [{ id: "demo-user", fullName: "Utilisateur démo", email: "demo@village-by-ca.fr", role: "admin" }];
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("profiles").select("*").order("full_name");
  return (data ?? []).map((p) => ({ id: p.id, fullName: p.full_name, email: null, role: p.role }));
}

export async function createUser(input: { email: string; password: string; fullName: string; role: Role }): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error("La création d'utilisateurs nécessite un projet Supabase configuré.");
  }
  if (!isSupabaseAdminConfigured) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY n'est pas définie — requise pour créer un compte (voir .env.local.example)."
    );
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
  });
  if (error) throw error;
  if (!data.user) throw new Error("Échec de la création du compte.");

  const { error: profileError } = await admin.from("profiles").insert({
    id: data.user.id,
    organization_id: ORG_ID,
    full_name: input.fullName,
    role: input.role,
  });
  if (profileError) throw profileError;
}

export async function updateUserRole(userId: string, role: Role): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new Error("La gestion des rôles nécessite un projet Supabase configuré.");
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
  if (error) throw error;
}
