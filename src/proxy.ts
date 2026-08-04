import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/lib/supabase/types";

// Next.js 16 renamed the `middleware.ts` convention to `proxy.ts` — this
// file is what used to be middleware.ts (see node_modules/next/dist/docs
// /01-app/03-api-reference/03-file-conventions/proxy.md, "Migration to
// Proxy"). Same NextRequest/NextResponse APIs, just a renamed export.

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const PUBLIC_BUDGET_PATHS = ["/login"];

export async function proxy(request: NextRequest) {
  // Without Supabase configured, /budget/* runs in full-access demo mode
  // (see docs/budget-tracking) — no session to refresh, no gate to enforce.
  if (!isSupabaseConfigured) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(supabaseUrl!, supabaseAnonKey!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Required by the Supabase SSR pattern: this refreshes the session token
  // on every request so Server Components/Actions see a valid, current user.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isBudgetRoute = request.nextUrl.pathname.startsWith("/budget");
  const isPublicPath = PUBLIC_BUDGET_PATHS.some((path) => request.nextUrl.pathname.startsWith(path));

  if (isBudgetRoute && !isPublicPath && !user) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: ["/budget/:path*", "/login"],
};
