import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const isSupabaseAdminConfigured = Boolean(supabaseUrl && serviceRoleKey);

/**
 * Service-role Supabase client — bypasses RLS entirely. Only for operations
 * the anon/session client structurally cannot do (creating auth users).
 * Never import this from a Client Component; `server-only` enforces that at
 * build time. Requires SUPABASE_SERVICE_ROLE_KEY (Project Settings → API —
 * the "service_role" secret, not the anon key).
 */
export function createSupabaseAdminClient() {
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY n'est pas configurée — impossible de créer un utilisateur.");
  }
  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
