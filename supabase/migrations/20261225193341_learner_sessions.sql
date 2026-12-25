-- Server-managed adaptive learning state; browser can read own state but may not write it.
create table public.learner_state (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 revision bigint not null default 0 check(revision>=0),
 state jsonb not null,
 updated_at timestamptz not null default now(),
 check(jsonb_typeof(state)='object')
);
alter table public.learner_state enable row level security;
revoke all on public.learner_state from public, anon, authenticated;
grant select on public.learner_state to authenticated;
grant select, insert, update, delete on public.learner_state to service_role;
create policy learner_state_own_read on public.learner_state for select to authenticated using ((select zaban_private.is_active()) and user_id=(select auth.uid()));
-- Bootstrap identities are deliberately absent from the public Git repository.
create table public.owner_bootstrap (
 email text primary key,
 claimed_user_id uuid unique references auth.users(id) on delete set null,
 claimed_at timestamptz
);
alter table public.owner_bootstrap enable row level security;
revoke all on public.owner_bootstrap from public, anon, authenticated;
grant select, insert, update, delete on public.owner_bootstrap to service_role;
-- Only the authenticated backend can execute this; the backend gets the email from Auth,
-- not from client JSON. Explicit auth confirmation is validated by the backend.
create function public.claim_zaban_owner(p_user uuid,p_email text) returns boolean language plpgsql security invoker set search_path='' as $$
declare target text;
begin
 select email into target from public.owner_bootstrap where email=lower(p_email) and (claimed_user_id is null or claimed_user_id=p_user) for update;
 if target is null then return false; end if;
 insert into public.profiles(id,name,role,status,monthly_limit_cents) values(p_user,'Auveen','admin','active',0)
 on conflict(id) do nothing;
 if not exists(select 1 from public.profiles where id=p_user and role='admin' and status='active') then return false; end if;
 update public.owner_bootstrap set claimed_user_id=p_user,claimed_at=coalesce(claimed_at,now()) where email=target;
 return true;
end $$;
revoke all on function public.claim_zaban_owner(uuid,text) from public,anon,authenticated;
grant execute on function public.claim_zaban_owner(uuid,text) to service_role;
