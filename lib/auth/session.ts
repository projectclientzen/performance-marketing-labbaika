import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/auth/roles";
import { getClaimsUser } from "@/lib/auth/claims";

export interface AppUser {
  id: string;
  brand_id: string;
  full_name: string;
  role: AppRole;
  is_active: boolean;
}

/**
 * Shared by every API route that needs the caller's identity. Row-level
 * security is still the real gate (CC-B13) — this just gives route handlers
 * a typed, single place to read "who is this and what's their role" instead
 * of each one re-deriving it.
 */
export async function getAuthedAppUser() {
  const supabase = await createClient();
  // getClaims (verifikasi JWT lokal bila memungkinkan) menggantikan getUser —
  // satu round trip Paris-Seoul lebih sedikit per request. user cukup {id, email}.
  const user = await getClaimsUser(supabase);

  if (!user) {
    return { supabase, user: null, appUser: null as AppUser | null };
  }

  // Profil dari token (migrasi 034) menghemat satu query lagi. Role/status yang
  // baru diubah owner baru terbawa saat token di-refresh (≤ 1 jam); data tetap
  // dijaga RLS, yang membaca app_users langsung.
  if (user.profile) {
    return { supabase, user, appUser: user.profile as AppUser | null };
  }

  const { data: appUser } = await supabase
    .from("app_users")
    .select("id, brand_id, full_name, role, is_active")
    .eq("id", user.id)
    .single();

  return { supabase, user, appUser: appUser as AppUser | null };
}
