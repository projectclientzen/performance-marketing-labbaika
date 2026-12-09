-- 034_custom_access_token_hook.sql
-- Taruh profil app_users (brand, role, status, nama) ke dalam access token supaya
-- setiap request API dan navigasi halaman tidak perlu query app_users lagi —
-- satu round trip VPS→Supabase lebih sedikit (lihat audit kecepatan Des 2026).
--
-- Migrasi ini TIDAK mengaktifkan apa pun: hook baru dipakai setelah diaktifkan
-- di dashboard Supabase (Authentication → Hooks → Custom Access Token →
-- public.custom_access_token_hook). Sebelum itu, dan untuk token lama yang
-- belum di-refresh, app tetap jatuh balik ke query app_users seperti sekarang.
--
-- Claim memakai prefiks app_ agar tidak bertabrakan dengan claim standar
-- Supabase (role, aud, sub, ...). Klaim hanya dipakai untuk keputusan di route
-- dan middleware; batas keamanan data tetap RLS, yang membaca app_users langsung
-- lewat current_app_role()/current_brand_id(), jadi perubahan role/status
-- langsung berlaku di database walau token lama masih membawa nilai lama
-- (paling lama sampai token kedaluwarsa, default 1 jam).

begin;

create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_claims jsonb := event -> 'claims';
  v_user app_users%rowtype;
begin
  select * into v_user from app_users where id = (event ->> 'user_id')::uuid;

  if found then
    v_claims := v_claims
      || jsonb_build_object(
        'app_role', v_user.role,
        'app_brand_id', v_user.brand_id,
        'app_active', v_user.is_active,
        'app_full_name', v_user.full_name
      );
  else
    -- User auth tanpa profil app_users: buang sisa claim lama, jangan menebak.
    v_claims := v_claims - 'app_role' - 'app_brand_id' - 'app_active' - 'app_full_name';
  end if;

  return jsonb_set(event, '{claims}', v_claims);
end;
$$;

-- Hanya Supabase Auth yang boleh memanggil hook; pengguna tidak.
grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;

-- app_users memakai force row level security, jadi supabase_auth_admin butuh
-- grant SELECT dan policy sendiri untuk membaca profil saat menerbitkan token.
grant select on app_users to supabase_auth_admin;
drop policy if exists app_users_auth_admin_read on app_users;
create policy app_users_auth_admin_read on app_users
  as permissive for select to supabase_auth_admin using (true);

commit;
