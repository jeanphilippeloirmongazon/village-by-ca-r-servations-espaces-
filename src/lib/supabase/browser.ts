import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Browser Supabase client for auth calls (sign in/out). Cookie-based
 * (via @supabase/ssr), unlike lib/supabase/client.ts's plain localStorage
 * client used by the reservation app — the proxy/server session refresh
 * only sees cookie-stored sessions.
 */
export const supabaseBrowser = createBrowserClient<Database>(
  supabaseUrl ?? "https://placeholder.supabase.co",
  supabaseAnonKey ?? "placeholder-anon-key"
);
