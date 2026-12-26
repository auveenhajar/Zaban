-- One server-owned passage set per learner-local calendar date.
-- A null passage set claims the date before a provider request.
create table public.daily_readings (
  civil_day date primary key,
  passages jsonb check (jsonb_typeof(passages) = 'object')
);
alter table public.daily_readings enable row level security;
revoke all on public.daily_readings from public, anon, authenticated;
grant select, insert, update, delete on public.daily_readings to service_role;
