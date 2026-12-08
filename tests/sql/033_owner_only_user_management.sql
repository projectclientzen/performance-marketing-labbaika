-- Disposable LOCAL database only. Entire fixture rolled back.
-- 033: advertiser/hrd boleh MEMBACA app_users brand sendiri, tapi hanya owner yang menulis.
begin;
create temp table t033 (brand uuid, other_brand uuid, owner_id uuid, adv_id uuid, hrd_id uuid, cs_id uuid, foreign_owner uuid, victim uuid, spare uuid);
do $$ declare b uuid; b2 uuid; o uuid := gen_random_uuid(); a uuid := gen_random_uuid(); h uuid := gen_random_uuid(); c uuid := gen_random_uuid(); o2 uuid := gen_random_uuid(); v uuid := gen_random_uuid(); sp uuid := gen_random_uuid();
begin
  insert into brands(name,slug) values ('Own test','own-test-033') returning id into b;
  insert into brands(name,slug) values ('Other test','own-other-033') returning id into b2;
  insert into auth.users(id) values(o),(a),(h),(c),(o2),(v),(sp);
  insert into app_users(id,brand_id,full_name,role) values
    (o,b,'Owner','owner'),(a,b,'Adv','advertiser'),(h,b,'HRD','hrd'),(c,b,'CS','cs'),
    (o2,b2,'Foreign owner','owner'),(v,b,'Victim','cs');
  insert into t033 values(b,b2,o,a,h,c,o2,v,sp);
end $$;
grant select on t033 to authenticated;

-- Advertiser: dapat membaca, tidak dapat menulis (insert/update/delete).
set local role authenticated;
select set_config('request.jwt.claim.sub',adv_id::text,true) from t033;
do $$ declare n int; begin
  if (select count(*) from app_users) <> 5 then raise exception 'advertiser must read all 5 brand users, got %', (select count(*) from app_users); end if;
  if exists(select 1 from app_users where brand_id=(select other_brand from t033)) then raise exception 'advertiser sees other brand'; end if;
  begin insert into app_users(id,brand_id,full_name,role) select gen_random_uuid(),brand,'Evil','owner' from t033; raise exception 'advertiser insert allowed';
  exception when insufficient_privilege then null; when others then if sqlstate <> '42501' then raise; end if; end;
  update app_users set role='owner' where id=(select adv_id from t033);
  get diagnostics n = row_count; if n <> 0 then raise exception 'advertiser self-promote allowed'; end if;
  update app_users set role='cs', is_active=false where id=(select owner_id from t033);
  get diagnostics n = row_count; if n <> 0 then raise exception 'advertiser demoted owner'; end if;
  begin delete from app_users where id=(select victim from t033); get diagnostics n = row_count; if n <> 0 then raise exception 'advertiser delete allowed'; end if;
  exception when insufficient_privilege then null; end;
end $$;

-- HRD: sama.
select set_config('request.jwt.claim.sub',hrd_id::text,true) from t033;
do $$ declare n int; begin
  if (select count(*) from app_users) <> 5 then raise exception 'hrd must read all 5 brand users'; end if;
  begin insert into app_users(id,brand_id,full_name,role) select gen_random_uuid(),brand,'Evil','owner' from t033; raise exception 'hrd insert allowed';
  exception when insufficient_privilege then null; end;
  update app_users set role='owner' where id=(select hrd_id from t033);
  get diagnostics n = row_count; if n <> 0 then raise exception 'hrd self-promote allowed'; end if;
  update app_users set is_active=false where id=(select owner_id from t033);
  get diagnostics n = row_count; if n <> 0 then raise exception 'hrd deactivated owner'; end if;
  begin delete from app_users where id=(select victim from t033); get diagnostics n = row_count; if n <> 0 then raise exception 'hrd delete allowed'; end if;
  exception when insufficient_privilege then null; end;
end $$;

-- CS: hanya barisnya sendiri, tidak menulis.
select set_config('request.jwt.claim.sub',cs_id::text,true) from t033;
do $$ declare n int; begin
  if (select count(*) from app_users) <> 1 then raise exception 'cs must see only self'; end if;
  update app_users set role='owner' where id=(select cs_id from t033);
  get diagnostics n = row_count; if n <> 0 then raise exception 'cs self-promote allowed'; end if;
end $$;

-- Owner: baca, insert, update di brand sendiri; lintas brand diblokir.
select set_config('request.jwt.claim.sub',owner_id::text,true) from t033;
do $$ declare n int; begin
  if (select count(*) from app_users) <> 5 then raise exception 'owner must read 5 brand users'; end if;
  if exists(select 1 from app_users where brand_id=(select other_brand from t033)) then raise exception 'owner sees other brand'; end if;
  insert into app_users(id,brand_id,full_name,role) select spare,brand,'New','cs' from t033;
  update app_users set role='advertiser' where id=(select victim from t033);
  get diagnostics n = row_count; if n <> 1 then raise exception 'owner update failed'; end if;
  update app_users set is_active=false where id=(select foreign_owner from t033);
  get diagnostics n = row_count; if n <> 0 then raise exception 'owner updated other brand'; end if;
  begin insert into app_users(id,brand_id,full_name,role) select gen_random_uuid(),other_brand,'X','cs' from t033; raise exception 'owner cross-brand insert allowed';
  exception when insufficient_privilege then null; when foreign_key_violation then null; end;
end $$;

-- Owner brand lain tidak bisa menyentuh brand ini.
select set_config('request.jwt.claim.sub',foreign_owner::text,true) from t033;
do $$ declare n int; begin
  if exists(select 1 from app_users where brand_id=(select brand from t033)) then raise exception 'foreign owner sees brand'; end if;
  update app_users set is_active=false where id=(select victim from t033);
  get diagnostics n = row_count; if n <> 0 then raise exception 'foreign owner updated brand user'; end if;
end $$;

reset role;
rollback;
