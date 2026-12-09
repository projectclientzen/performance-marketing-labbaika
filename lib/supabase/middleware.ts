import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getClaimsUser } from "@/lib/auth/claims";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config";

/**
 * Refreshes the Supabase session cookie on every request (required for
 * persistent PWA login — see 02-PRD-v1.3.md §18) and returns the resolved
 * user plus a request-scoped client for role lookups.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims() (not getSession()) verifies the JWT signature — locally with
  // asymmetric signing keys, otherwise via a getUser() call inside the library —
  // and refreshes an expired token through setAll above. Do not run code
  // between createServerClient and this call.
  const user = await getClaimsUser(supabase);

  return { supabaseResponse, user, supabase };
}
