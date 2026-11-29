-- Apply after the Alembic migration when using a Supabase-hosted database.
begin;
alter table public.speed_tests enable row level security;
alter table public.registered_agents enable row level security;
alter table public.monitoring_samples enable row level security;
alter table public.report_shares enable row level security;
revoke all on public.speed_tests, public.registered_agents, public.monitoring_samples, public.report_shares from anon, authenticated;
grant select, insert, delete on public.speed_tests to authenticated;
create policy read_own_tests on public.speed_tests for select to authenticated
  using (owner = (select auth.uid()));
create policy insert_own_tests on public.speed_tests for insert to authenticated
  with check (owner = (select auth.uid()));
create policy delete_own_tests on public.speed_tests for delete to authenticated
  using (owner = (select auth.uid()));
commit;
