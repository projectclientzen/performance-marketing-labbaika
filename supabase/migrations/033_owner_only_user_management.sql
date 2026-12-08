-- 033: manajemen user (INSERT/UPDATE/DELETE app_users) hanya untuk owner.
--
-- Sebelumnya app_users_owner_all (FOR ALL, current_has_owner_access()) memberi
-- advertiser dan hrd hak tulis penuh atas app_users: mereka bisa mengangkat diri
-- jadi owner, mengubah/menghapus owner, dsb. Sekarang:
--   * SELECT  : owner-level (owner/advertiser/hrd), brand yang sama
--   * INSERT / UPDATE / DELETE : current_app_role() = 'owner', brand yang sama
-- Policy app_users_cs_self (user membaca barisnya sendiri) tidak disentuh.
-- Idempotent: aman dijalankan ulang.
begin;

drop policy if exists app_users_owner_all on app_users;
drop policy if exists app_users_owner_level_select on app_users;
drop policy if exists app_users_owner_insert on app_users;
drop policy if exists app_users_owner_update on app_users;
drop policy if exists app_users_owner_delete on app_users;

create policy app_users_owner_level_select on app_users for select
  using (brand_id = current_brand_id() and current_has_owner_access());

create policy app_users_owner_insert on app_users for insert
  with check (brand_id = current_brand_id() and current_app_role() = 'owner');

create policy app_users_owner_update on app_users for update
  using (brand_id = current_brand_id() and current_app_role() = 'owner')
  with check (brand_id = current_brand_id() and current_app_role() = 'owner');

create policy app_users_owner_delete on app_users for delete
  using (brand_id = current_brand_id() and current_app_role() = 'owner');

commit;
