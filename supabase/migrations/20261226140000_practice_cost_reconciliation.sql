-- Keep owner-facing limits in cents, but meter practice to the nearest microdollar.
alter table public.ai_usage
  alter column reserved_cents type numeric(14,4),
  alter column actual_cents type numeric(14,4);

create function public.zaban_ai_budget_available(p_user uuid, p_cents numeric) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare
  month_start date := date_trunc('month', now() at time zone 'UTC')::date;
  app_limit int;
  user_limit int;
  app_used numeric;
  user_used numeric;
begin
  perform pg_advisory_xact_lock(842053);
  select monthly_limit_cents into app_limit from public.ai_limits where id = true;
  select coalesce(sum(coalesce(actual_cents, reserved_cents)), 0),
    coalesce(sum(coalesce(actual_cents, reserved_cents)) filter (
      where user_id = p_user and purpose <> 'persian_name'), 0)
  into app_used, user_used from public.ai_usage where month = month_start;
  if app_limit is null or app_used + p_cents > app_limit then return false; end if;
  -- A profile name is an app-wide expense. Its caller checks the profile separately.
  if p_user is null then return true; end if;
  select monthly_limit_cents into user_limit from public.profiles where id = p_user and status = 'active';
  return user_limit is not null and user_used + p_cents <= user_limit;
end
$$;
revoke all on function public.zaban_ai_budget_available(uuid, numeric) from public, anon, authenticated;
grant execute on function public.zaban_ai_budget_available(uuid, numeric) to service_role;

create or replace function public.reserve_ai(p_user uuid, p_cents int) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare reservation uuid;
begin
  if p_user is null or p_cents is null or p_cents <= 0 then raise exception 'invalid reservation'; end if;
  if not public.zaban_ai_budget_available(p_user, p_cents) then raise exception 'budget exhausted'; end if;
  insert into public.ai_usage (user_id, month, reserved_cents)
    values (p_user, date_trunc('month', now() at time zone 'UTC')::date, p_cents) returning id into reservation;
  return reservation;
end
$$;

create or replace function public.zaban_reserve_persian_name(p_user uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare reservation uuid;
begin
  if not public.zaban_ai_budget_available(null, 1) then return null; end if;
  if not exists (
    select 1 from public.learner_state s join public.profiles p on p.id = s.user_id
    where s.user_id = p_user and p.status = 'active' and s.state #>> '{prefs,faName}' is null
  ) then return null; end if;
  insert into public.ai_usage (user_id, month, reserved_cents, purpose)
    values (p_user, date_trunc('month', now() at time zone 'UTC')::date, 1, 'persian_name')
    on conflict (user_id) where purpose = 'persian_name' do nothing returning id into reservation;
  return reservation;
end
$$;

-- Both speaking calls are reserved together. The request cannot use the provider if only one fits.
create function public.zaban_reserve_practice(p_user uuid, p_kind text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  costs jsonb;
  total numeric;
  reservations jsonb;
begin
  costs := case p_kind
    when 'speaking' then '{"practice_grade":0.2,"practice_transcription":0.12}'::jsonb
    when 'writing' then '{"practice_grade":0.2}'::jsonb
    when 'listening' then '{"practice_audio":1.2}'::jsonb
  end;
  if costs is null or p_user is null then raise exception 'invalid practice reservation'; end if;
  select sum(value::numeric) into total from jsonb_each_text(costs);
  if not public.zaban_ai_budget_available(p_user, total) then return null; end if;
  with inserted as (
    insert into public.ai_usage (user_id, month, purpose, reserved_cents, model)
    select p_user, date_trunc('month', now() at time zone 'UTC')::date, key, value::numeric,
      case key when 'practice_grade' then 'gpt-4o-mini'
        when 'practice_transcription' then 'gpt-transcribe'
        when 'practice_audio' then 'gpt-realtime-2.1-mini' end
    from jsonb_each_text(costs)
    returning purpose, id
  )
  select jsonb_object_agg(purpose, id) into reservations from inserted;
  return reservations;
end
$$;
revoke all on function public.zaban_reserve_practice(uuid, text) from public, anon, authenticated;
grant execute on function public.zaban_reserve_practice(uuid, text) to service_role;

create or replace function public.zaban_learner_report(p_owner uuid, p_month date)
returns table (id uuid, name text, status text, monthly_limit_cents int, streak_state jsonb, usage jsonb)
language sql stable security invoker set search_path = '' as $$
  with totals as (
    select user_id, purpose, model, count(*) as requests, count(input_tokens) as metered_requests,
      sum(input_tokens) as input_tokens, sum(cached_input_tokens) as cached_input_tokens,
      sum(output_tokens) as output_tokens, sum(reserved_cents) as reserved_cents,
      sum(actual_cents) as actual_cents,
      coalesce(sum(reserved_cents) filter (where actual_cents is null), 0) as held_cents
    from public.ai_usage where month = p_month group by user_id, purpose, model
  ), by_learner as (
    select user_id, jsonb_agg(to_jsonb(totals) - 'user_id' order by purpose, model) as usage
    from totals group by user_id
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
  where public.zaban_is_owner(p_owner)
$$;
