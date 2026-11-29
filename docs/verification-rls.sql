-- Run as a database owner in a disposable Zyphrate Postgres instance.
-- This exercises the policy against an emulated Supabase identity GUC.
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create role anon nologin;
create role authenticated nologin;
grant usage on schema public, auth to anon, authenticated;
\i /verification/policies.sql
-- The referenced policy file includes its own transaction.
begin;
insert into speed_tests(owner,id,measured_at,payload) values
  ('00000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001',now(),'{}'),
  ('00000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002',now(),'{}');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
begin
  if (select count(*) from speed_tests) <> 1 then
    raise exception 'Account did not see exactly one result';
  end if;
  if exists (select 1 from speed_tests where id='10000000-0000-4000-8000-000000000002') then
    raise exception 'A foreign private result is visible';
  end if;
  begin
    insert into speed_tests(owner,id,measured_at,payload) values
      ('00000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003',now(),'{}');
    raise exception 'A foreign owner could be inserted';
  exception when insufficient_privilege then
    null;
  end;
end $$;
rollback;
