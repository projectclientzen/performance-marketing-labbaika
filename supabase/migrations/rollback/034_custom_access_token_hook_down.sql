-- Nonaktifkan hook di dashboard (Authentication → Hooks) SEBELUM menjalankan
-- ini, kalau tidak setiap login gagal karena fungsi hook hilang.
begin;
drop policy if exists app_users_auth_admin_read on app_users;
revoke select on app_users from supabase_auth_admin;
drop function if exists public.custom_access_token_hook(jsonb);
commit;
