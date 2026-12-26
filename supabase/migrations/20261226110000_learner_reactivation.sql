-- Look up an existing roster account by email before asking Auth to create an invitation.
create function public.zaban_invitation_status(p_owner uuid, p_email text) returns text
language sql stable security definer set search_path = '' as $$
  select p.status
  from auth.users u
  join public.profiles p on p.id = u.id
  where public.zaban_is_owner(p_owner) and lower(u.email) = lower(p_email)
  limit 1
$$;
revoke all on function public.zaban_invitation_status(uuid, text) from public, anon, authenticated;
grant execute on function public.zaban_invitation_status(uuid, text) to service_role;

-- Include the owner in the same streak and usage report as other accounts.
create or replace function public.zaban_learner_report(p_owner uuid, p_month date)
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
  where public.zaban_is_owner(p_owner)
$$;
