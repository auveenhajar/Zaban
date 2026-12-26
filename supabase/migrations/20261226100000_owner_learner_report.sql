-- The claimed account is the only owner, even if another profile has the admin role.
create unique index owner_bootstrap_one_claim
  on public.owner_bootstrap ((true)) where claimed_user_id is not null;

create function public.zaban_is_owner(p_user uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.owner_bootstrap o
    join public.profiles p on p.id = o.claimed_user_id
    where p.id = p_user and p.role = 'admin' and p.status = 'active'
  )
$$;
revoke all on function public.zaban_is_owner(uuid) from public, anon, authenticated;
grant execute on function public.zaban_is_owner(uuid) to service_role;

create or replace function zaban_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.zaban_is_owner((select auth.uid()))
$$;

alter table public.ai_usage
  add column purpose text not null default 'legacy'
    check (purpose in ('legacy', 'word_lookup', 'daily_readings')),
  add column model text,
  add column input_tokens int check (input_tokens >= 0),
  add column cached_input_tokens int check (cached_input_tokens between 0 and input_tokens),
  add column output_tokens int check (output_tokens >= 0);

create function public.reserve_ai_usage(p_user uuid, p_cents int, p_purpose text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare reservation uuid;
begin
  if p_purpose is null or p_purpose not in ('word_lookup', 'daily_readings') then
    raise exception 'Invalid usage purpose';
  end if;
  reservation := public.reserve_ai(p_user, p_cents);
  update public.ai_usage set purpose = p_purpose where id = reservation;
  return reservation;
end
$$;
revoke all on function public.reserve_ai_usage(uuid, int, text) from public, anon, authenticated;
grant execute on function public.reserve_ai_usage(uuid, int, text) to service_role;

create function public.zaban_learner_report(p_owner uuid, p_month date)
returns table (
  id uuid, name text, status text, monthly_limit_cents int,
  streak_state jsonb, usage jsonb
)
language sql stable security invoker set search_path = '' as $$
  with totals as (
    select user_id, purpose, model, count(*) as requests, count(input_tokens) as metered_requests,
      sum(input_tokens) as input_tokens, sum(cached_input_tokens) as cached_input_tokens,
      sum(output_tokens) as output_tokens, sum(reserved_cents) as reserved_cents,
      sum(actual_cents) as actual_cents
    from public.ai_usage
    where month = p_month
    group by user_id, purpose, model
  ), by_learner as (
    select user_id,
      jsonb_agg(to_jsonb(totals) - 'user_id' order by purpose, model) as usage
    from totals
    group by user_id
  )
  select p.id, p.name, p.status, p.monthly_limit_cents,
    case when s.user_id is not null then jsonb_build_object(
      'activity', coalesce(s.state->'activity', '{}'::jsonb),
      'frozen', coalesce(s.state->'frozen', '[]'::jsonb),
      'prefs', jsonb_build_object(
        'goal', coalesce(nullif(s.state #> '{prefs,goal}', 'null'::jsonb), '20'::jsonb),
        'timezone', coalesce(nullif(s.state #>> '{prefs,timezone}', ''), 'UTC')
      )
    ) end,
    coalesce(u.usage, '[]'::jsonb)
  from public.profiles p
  left join public.learner_state s on s.user_id = p.id
  left join by_learner u on u.user_id = p.id
  where public.zaban_is_owner(p_owner) and p.id <> p_owner
$$;
revoke all on function public.zaban_learner_report(uuid, date) from public, anon, authenticated;
grant execute on function public.zaban_learner_report(uuid, date) to service_role;
