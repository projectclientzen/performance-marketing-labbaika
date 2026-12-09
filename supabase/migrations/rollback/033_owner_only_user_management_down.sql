-- Rollback 033 — kembalikan policy tunggal app_users_owner_all (FOR ALL,
-- owner-level termasuk advertiser dan hrd, seperti migrasi 024/030).
-- PERINGATAN: ini membuka lagi celah advertiser/hrd menulis app_users.
begin;
drop policy if exists app_users_owner_level_select on app_users;
drop policy if exists app_users_owner_insert on app_users;
drop policy if exists app_users_owner_update on app_users;
drop policy if exists app_users_owner_delete on app_users;
drop policy if exists app_users_owner_all on app_users;
create policy app_users_owner_all on app_users for all
  using (brand_id = current_brand_id() and current_has_owner_access())
  with check (brand_id = current_brand_id() and current_has_owner_access());
commit;
