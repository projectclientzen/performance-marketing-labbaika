-- Disposable LOCAL database only. Fixture rolled back.
begin;
create temp table hook_ctx (brand uuid, owner_id uuid, cs_id uuid, orphan uuid);
do $$ declare b uuid; o uuid := gen_random_uuid(); c uuid := gen_random_uuid(); x uuid := gen_random_uuid();
begin
  insert into brands(name, slug) values ('Hook test', 'hook-test-034') returning id into b;
  insert into auth.users(id) values (o), (c), (x);
  insert into app_users(id, brand_id, full_name, role, is_active) values
    (o, b, 'Owner Hook', 'owner', true),
    (c, b, 'CS Hook', 'cs', false);
  insert into hook_ctx values (b, o, c, x);
end $$;
grant select on hook_ctx to supabase_auth_admin, authenticated;

-- Supabase Auth (supabase_auth_admin) gets profile claims; standard claims stay intact.
set local role supabase_auth_admin;
do $$ declare ev jsonb; x hook_ctx%rowtype;
begin
  select * into x from hook_ctx;
  ev := public.custom_access_token_hook(jsonb_build_object('user_id', x.owner_id,
    'claims', jsonb_build_object('sub', x.owner_id, 'role', 'authenticated', 'aud', 'authenticated')));
  if ev #>> '{claims,app_role}' <> 'owner' then raise exception 'app_role missing'; end if;
  if (ev #>> '{claims,app_brand_id}')::uuid <> x.brand then raise exception 'app_brand_id wrong'; end if;
  if ev #>> '{claims,app_active}' <> 'true' then raise exception 'app_active wrong'; end if;
  if ev #>> '{claims,app_full_name}' <> 'Owner Hook' then raise exception 'app_full_name wrong'; end if;
  if ev #>> '{claims,role}' <> 'authenticated' or ev #>> '{claims,aud}' <> 'authenticated' then
    raise exception 'standard claims overwritten';
  end if;

  ev := public.custom_access_token_hook(jsonb_build_object('user_id', x.cs_id, 'claims', '{}'::jsonb));
  if ev #>> '{claims,app_role}' <> 'cs' or ev #>> '{claims,app_active}' <> 'false' then
    raise exception 'inactive cs claims wrong';
  end if;

  -- Auth user without app_users row: no app_* claims, stale ones removed.
  ev := public.custom_access_token_hook(jsonb_build_object('user_id', x.orphan,
    'claims', jsonb_build_object('app_role', 'owner', 'app_brand_id', x.brand)));
  if (ev -> 'claims') ?| array['app_role', 'app_brand_id', 'app_active', 'app_full_name'] then
    raise exception 'orphan user kept app claims';
  end if;
end $$;
reset role;

-- Signed-in users must not be able to call the hook to read other profiles.
set local role authenticated;
select set_config('request.jwt.claim.sub', cs_id::text, true) from hook_ctx;
do $$ begin
  begin
    perform public.custom_access_token_hook(jsonb_build_object('user_id', (select owner_id from hook_ctx), 'claims', '{}'::jsonb));
    raise exception 'authenticated may call hook';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
rollback;
