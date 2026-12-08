import type { SupabaseClient } from "@supabase/supabase-js";

/** Bentuk minimal "user" yang dibaca pemanggil: id dan email dari klaim JWT. */
export interface ClaimsUser {
  id: string;
  email: string | undefined;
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
  return { id: claims.sub, email: claims.email };
}
