import type { SupabaseClient } from "@supabase/supabase-js";
import type { AppRole } from "@/lib/auth/roles";
import type { AppUser } from "@/lib/auth/session";

/** Bentuk minimal "user" yang dibaca pemanggil: id dan email dari klaim JWT. */
export interface ClaimsUser {
  id: string;
  email: string | undefined;
  /**
   * Profil app_users dari claim app_* (custom access token hook, migrasi 034).
   * null bila hook belum aktif atau token terbit sebelum hook aktif — pemanggil
   * lalu membaca app_users seperti biasa.
   */
  profile: AppUser | null;
}

const APP_ROLES: readonly AppRole[] = ["owner", "advertiser", "hrd", "cs"];

function profileFromClaims(sub: string, claims: Record<string, unknown>): AppUser | null {
  const { app_role, app_brand_id, app_active, app_full_name } = claims;
  if (
    typeof app_role !== "string" ||
    !APP_ROLES.includes(app_role as AppRole) ||
    typeof app_brand_id !== "string" ||
    !app_brand_id ||
    typeof app_active !== "boolean" ||
    typeof app_full_name !== "string"
  ) {
    return null;
  }
  return {
    id: sub,
    brand_id: app_brand_id,
    full_name: app_full_name,
    role: app_role as AppRole,
    is_active: app_active,
  };
}

/**
 * Pengganti auth.getUser() tanpa round trip ke Supabase Auth di tiap request.
 *
 * getClaims() memverifikasi tanda tangan JWT secara lokal (JWKS di-cache) bila
 * project memakai signing key asimetrik; bila project masih HS256 (secret
 * simetrik) library otomatis jatuh balik ke getUser() lewat jaringan, jadi
 * hasilnya tetap tervalidasi — hanya tidak lebih cepat. Token kedaluwarsa
 * di-refresh oleh getSession() di dalamnya (cookie ditulis lewat setAll).
 *
 * Catatan: dengan verifikasi lokal, token yang sudah dicabut/user yang dihapus
 * baru ditolak saat JWT habis masa berlakunya. Akses data tetap dijaga RLS.
 */
export async function getClaimsUser(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: Pick<SupabaseClient<any, any, any>, "auth">,
): Promise<ClaimsUser | null> {
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  return {
    id: claims.sub,
    email: claims.email,
    profile: profileFromClaims(claims.sub, claims as Record<string, unknown>),
  };
}
