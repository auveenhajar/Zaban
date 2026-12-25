-- Initial schema. Apply only to a new dedicated Zaban project after review.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null, role text not null default 'learner' check(role in ('learner','admin')),
 status text not null default 'active' check(status in ('active','suspended')),
 monthly_limit_cents integer not null default 500 check(monthly_limit_cents>=0),
 created_at timestamptz not null default now()
);
create table public.invitations (
 id uuid primary key default gen_random_uuid(), email text not null, token_hash text unique not null,
 name text not null, expires_at timestamptz not null, redeemed_at timestamptz, revoked_at timestamptz,
 created_by uuid not null references public.profiles(id), created_at timestamptz default now()
);
create table public.levels(id text primary key, title text not null, ordinal int unique not null);
create table public.units(id text primary key, level_id text references public.levels, title text not null, ordinal int not null);
create table public.skills(id text primary key, modality text not null, title text not null);
create table public.lessons(id text primary key, unit_id text references public.units, title text not null, version int not null default 1, published boolean not null default false);
create table public.prerequisites(lesson_id text references public.lessons, required_lesson_id text references public.lessons, primary key(lesson_id,required_lesson_id),check(lesson_id<>required_lesson_id));
create table public.exercises(id text primary key, lesson_id text not null references public.lessons, skill_id text references public.skills, content jsonb not null, published boolean not null default false);
create table public.attempts(id uuid primary key, user_id uuid not null references public.profiles on delete cascade, exercise_id text not null references public.exercises, outcome jsonb not null, created_at timestamptz not null default now());
create table public.review_cards(user_id uuid references public.profiles on delete cascade, concept text, modality text, card jsonb not null, due_at timestamptz not null, primary key(user_id,concept,modality));
create table public.lesson_progress(user_id uuid references public.profiles on delete cascade, lesson_id text references public.lessons, completed_at timestamptz not null, primary key(user_id,lesson_id));
create table public.daily_activity(user_id uuid references public.profiles on delete cascade, civil_day date, minutes int not null check(minutes>=0), qualified boolean not null default false, primary key(user_id,civil_day));
create table public.learner_preferences(user_id uuid primary key references public.profiles on delete cascade, goal_minutes int not null default 20 check(goal_minutes between 5 and 60), timezone text not null default 'America/Los_Angeles', reminders boolean not null default false, reminder_time time not null default '17:00', follow1 int not null default 120, follow2 int not null default 240, quiet_start time not null default '22:00', quiet_end time not null default '07:00', check(follow1>0 and follow2>follow1));
create table public.saved_vocabulary(user_id uuid references public.profiles on delete cascade, persian text, meaning text not null, primary key(user_id,persian));
create table public.push_subscriptions(id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles on delete cascade,endpoint text unique not null,subscription jsonb not null,created_at timestamptz default now());
create table public.notification_history(user_id uuid references public.profiles on delete cascade, subscription_id uuid references public.push_subscriptions on delete cascade,civil_day date, slot smallint check(slot between 0 and 2), status text not null, created_at timestamptz default now(), primary key(subscription_id,civil_day,slot));
create table public.ai_limits(id boolean primary key default true check(id), monthly_limit_cents integer not null check(monthly_limit_cents>=0));
insert into public.ai_limits(id,monthly_limit_cents) values(true,0);
create table public.ai_usage(id uuid primary key default gen_random_uuid(),user_id uuid references public.profiles on delete cascade,month date not null,reserved_cents int not null check(reserved_cents>0),actual_cents int check(actual_cents>=0),created_at timestamptz default now());
create table public.content_flags(id uuid primary key default gen_random_uuid(),user_id uuid references public.profiles on delete cascade,exercise_id text references public.exercises,reason text,created_at timestamptz default now());
create table public.audit_logs(id uuid primary key default gen_random_uuid(), actor uuid references public.profiles on delete set null, action text not null, details jsonb not null default '{}', created_at timestamptz default now());
create schema if not exists zaban_private;
revoke all on schema zaban_private from public, anon, authenticated;
grant usage on schema zaban_private to authenticated;
create or replace function zaban_private.is_active() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles where id=(select auth.uid()) and status='active') $$;
create or replace function zaban_private.is_admin() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.profiles where id=(select auth.uid()) and status='active' and role='admin') $$;
revoke all on function zaban_private.is_active(),zaban_private.is_admin() from public, anon, authenticated;
grant execute on function zaban_private.is_active(),zaban_private.is_admin() to authenticated;
do $$ declare t text;begin
 foreach t in array array['profiles','invitations','levels','units','skills','lessons','prerequisites','exercises','attempts','review_cards','lesson_progress','daily_activity','learner_preferences','saved_vocabulary','push_subscriptions','notification_history','ai_limits','ai_usage','content_flags','audit_logs'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select, insert, update, delete on public.%I to service_role',t);
 end loop;
end $$;
grant select on public.profiles to authenticated;
create policy profile_self on public.profiles for select to authenticated using((select zaban_private.is_active()) and (id=(select auth.uid()) or (select zaban_private.is_admin())));
do $$ declare t text; begin
 foreach t in array array['levels','units','skills','prerequisites'] loop
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy shared_read on public.%I for select to authenticated using((select zaban_private.is_active()))',t);
 end loop;
 foreach t in array array['lessons','exercises'] loop
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy content_read on public.%I for select to authenticated using((select zaban_private.is_active()) and (published or (select zaban_private.is_admin())))',t);
 end loop;
 foreach t in array array['attempts','review_cards','lesson_progress','daily_activity','learner_preferences','saved_vocabulary','push_subscriptions','notification_history','ai_usage','content_flags'] loop
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy own_read on public.%I for select to authenticated using((select zaban_private.is_active()) and user_id=(select auth.uid()))',t);
 end loop;
end $$;
grant insert,update,delete on public.saved_vocabulary to authenticated;
create policy own_vocab_write on public.saved_vocabulary for all to authenticated using((select zaban_private.is_active()) and user_id=(select auth.uid())) with check((select zaban_private.is_active()) and user_id=(select auth.uid()));
grant insert,update on public.learner_preferences to authenticated;
create policy own_prefs_write on public.learner_preferences for all to authenticated using((select zaban_private.is_active()) and user_id=(select auth.uid())) with check((select zaban_private.is_active()) and user_id=(select auth.uid()));
-- Server-owned progress, roles, limits, logs, and subscriptions intentionally have no browser write grants.
-- Atomically reserve against account and global limits; service role only; default global budget zero.
create or replace function public.reserve_ai(p_user uuid,p_cents int) returns uuid language plpgsql security invoker set search_path='' as $$
declare result uuid; global_limit int; user_limit int; month_start date:=date_trunc('month', now() at time zone 'UTC')::date; global_used int; user_used int;
begin
 if p_cents<=0 then raise exception 'invalid reservation'; end if;
 perform pg_advisory_xact_lock(842053);
 select monthly_limit_cents into global_limit from public.ai_limits where id=true;
 select monthly_limit_cents into user_limit from public.profiles where id=p_user and status='active';
 if user_limit is null or global_limit is null then raise exception 'inactive or unconfigured'; end if;
 select coalesce(sum(coalesce(actual_cents,reserved_cents)),0) into global_used from public.ai_usage where month=month_start;
 select coalesce(sum(coalesce(actual_cents,reserved_cents)),0) into user_used from public.ai_usage where month=month_start and user_id=p_user;
 if global_used+p_cents>global_limit or user_used+p_cents>user_limit then raise exception 'budget exhausted'; end if;
 insert into public.ai_usage(user_id,month,reserved_cents) values(p_user,month_start,p_cents) returning id into result;
 return result;
end $$;
revoke all on function public.reserve_ai(uuid,int) from public,anon,authenticated;
grant execute on function public.reserve_ai(uuid,int) to service_role;

-- RLS lookup and FK indexes.
create index invitations_created_by_idx on public.invitations(created_by);
create index units_level_idx on public.units(level_id);
create index lessons_unit_idx on public.lessons(unit_id);
create index prerequisites_required_idx on public.prerequisites(required_lesson_id);
create index exercises_lesson_idx on public.exercises(lesson_id);
create index exercises_skill_idx on public.exercises(skill_id);
create index attempts_user_idx on public.attempts(user_id,created_at);
create index attempts_exercise_idx on public.attempts(exercise_id);
create index review_cards_user_due_idx on public.review_cards(user_id,due_at);
create index lesson_progress_lesson_idx on public.lesson_progress(lesson_id);
create index push_subscriptions_user_idx on public.push_subscriptions(user_id);
create index notification_history_user_idx on public.notification_history(user_id,civil_day);
create index ai_usage_user_month_idx on public.ai_usage(user_id,month);
create index ai_usage_month_idx on public.ai_usage(month);
create index content_flags_user_idx on public.content_flags(user_id);
create index content_flags_exercise_idx on public.content_flags(exercise_id);
create index audit_logs_actor_idx on public.audit_logs(actor);
