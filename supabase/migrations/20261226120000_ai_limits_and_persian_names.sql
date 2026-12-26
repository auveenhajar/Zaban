create function public.zaban_set_ai_limit(p_owner uuid, p_user uuid, p_cents int)
returns int language plpgsql security invoker set search_path = '' as $$
declare previous int;
begin
  if not public.zaban_is_owner(p_owner) then
    raise exception 'Owner access required' using errcode = '42501';
  end if;
  if p_cents is null or p_cents not between 0 and 10000 then
    raise exception 'Invalid monthly AI limit' using errcode = '22023';
  end if;
  -- Use the same lock as the budget ledger so limit edits and reservations are ordered.
  perform pg_advisory_xact_lock(842053);
  select monthly_limit_cents into previous from public.profiles where id = p_user for update;
  if not found then return null; end if;
  if previous <> p_cents then
    update public.profiles set monthly_limit_cents = p_cents where id = p_user;
    insert into public.audit_logs (actor, action, details)
    values (p_owner, 'ai_limit_changed',
      jsonb_build_object('target', p_user, 'previous_cents', previous, 'monthly_limit_cents', p_cents));
  end if;
  return p_cents;
end
$$;
revoke all on function public.zaban_set_ai_limit(uuid, uuid, int) from public, anon, authenticated;
grant execute on function public.zaban_set_ai_limit(uuid, uuid, int) to service_role;

alter table public.ai_usage
  drop constraint ai_usage_purpose_check,
  add constraint ai_usage_purpose_check
    check (purpose in ('legacy', 'word_lookup', 'daily_readings', 'persian_name'));

create unique index ai_usage_persian_name_once
  on public.ai_usage (user_id) where purpose = 'persian_name';

create or replace function public.reserve_ai(p_user uuid, p_cents int) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  result uuid;
  global_limit int;
  user_limit int;
  month_start date := date_trunc('month', now() at time zone 'UTC')::date;
  global_used bigint;
  user_used bigint;
begin
  if p_cents <= 0 then raise exception 'invalid reservation'; end if;
  perform pg_advisory_xact_lock(842053);
  select monthly_limit_cents into global_limit from public.ai_limits where id = true;
  select monthly_limit_cents into user_limit from public.profiles where id = p_user and status = 'active';
  if user_limit is null or global_limit is null then raise exception 'inactive or unconfigured'; end if;
  select coalesce(sum(coalesce(actual_cents, reserved_cents)), 0) into global_used
    from public.ai_usage where month = month_start;
  select coalesce(sum(coalesce(actual_cents, reserved_cents)), 0) into user_used
    from public.ai_usage where month = month_start and user_id = p_user and purpose <> 'persian_name';
  if global_used + p_cents > global_limit or user_used + p_cents > user_limit then
    raise exception 'budget exhausted';
  end if;
  insert into public.ai_usage (user_id, month, reserved_cents)
    values (p_user, month_start, p_cents) returning id into result;
  return result;
end
$$;

-- An automatic profile spelling is a one-time app expense, including for accounts with a zero limit.
create function public.zaban_reserve_persian_name(p_user uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  month_start date := date_trunc('month', now() at time zone 'UTC')::date;
  app_limit int;
  app_used bigint;
  reservation uuid;
begin
  perform pg_advisory_xact_lock(842053);
  if not exists (
    select 1 from public.learner_state s join public.profiles p on p.id = s.user_id
    where s.user_id = p_user and p.status = 'active' and s.state #>> '{prefs,faName}' is null
  ) then return null; end if;
  select monthly_limit_cents into app_limit from public.ai_limits where id = true;
  select coalesce(sum(coalesce(actual_cents, reserved_cents)), 0) into app_used
    from public.ai_usage where month = month_start;
  if app_limit is null or app_used + 1 > app_limit then return null; end if;
  insert into public.ai_usage (user_id, month, reserved_cents, purpose)
    values (p_user, month_start, 1, 'persian_name')
    on conflict (user_id) where purpose = 'persian_name' do nothing
    returning id into reservation;
  return reservation;
end
$$;
revoke all on function public.zaban_reserve_persian_name(uuid) from public, anon, authenticated;
grant execute on function public.zaban_reserve_persian_name(uuid) to service_role;

-- Apply just the generated name, without overwriting a concurrent manual edit or other progress.
create function public.zaban_save_persian_name(p_user uuid, p_name text) returns text
language sql security invoker set search_path = '' as $$
  update public.learner_state as s
  set state = jsonb_set(s.state, '{prefs,faName}', to_jsonb(p_name)),
      revision = s.revision + 1,
      updated_at = now()
  from public.profiles p
  where s.user_id = p_user and p.id = s.user_id and p.status = 'active'
    and s.state #>> '{prefs,faName}' is null and char_length(p_name) between 1 and 40
  returning s.state #>> '{prefs,faName}'
$$;
revoke all on function public.zaban_save_persian_name(uuid, text) from public, anon, authenticated;
grant execute on function public.zaban_save_persian_name(uuid, text) to service_role;
