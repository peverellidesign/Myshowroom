-- morethere — the plan of a space is the group's own: a free name, and the
-- decisions taken together.
--
-- No fixed categories: the group names what it is organising ("Cena da Gigi",
-- "Weekend a Lisbona") and says whether it is one day or several. Next to the
-- dates and the budget, proposals that everyone can vote on and that the group
-- can mark as chosen: where to go, what to book, what to do.

alter table public.world_plans add column if not exists title text;
do $$ begin
  alter table public.world_plans add constraint world_plans_title check (title is null or char_length(btrim(title)) between 1 and 80);
exception when duplicate_object then null; end $$;

-- The whole plan in one call. p_multi: several days (a trip) or one day.
create or replace function public.save_group_plan(p_world uuid, p_title text, p_multi boolean, p_budget_cents bigint, p_starts_on date, p_ends_on date, p_at_time time, p_place text)
returns public.world_plans language plpgsql security definer set search_path = '' as $$
declare v public.world_plans;
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_place text := nullif(btrim(coalesce(p_place, '')), '');
  v_end date := case when coalesce(p_multi, false) then coalesce(p_ends_on, p_starts_on) else p_starts_on end;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if p_budget_cents is not null and (p_budget_cents < 0 or p_budget_cents > 100000000) then raise exception 'bad_budget'; end if;
  if p_starts_on is not null and v_end is not null and (v_end < p_starts_on or v_end > p_starts_on + 366) then raise exception 'bad_dates'; end if;
  perform private.enforce_rate_limit('world_plan', 300, interval '1 hour');
  insert into public.world_plans (world_id, kind, title, budget_cents, starts_on, ends_on, at_time, place, updated_by, updated_at)
    values (p_world, case when coalesce(p_multi, false) then 'trip' else 'other' end, left(v_title, 80), p_budget_cents, p_starts_on, v_end,
            case when coalesce(p_multi, false) then null else p_at_time end, left(v_place, 120), auth.uid(), now())
    on conflict (world_id) do update set kind = excluded.kind, title = excluded.title, budget_cents = excluded.budget_cents, starts_on = excluded.starts_on,
      ends_on = excluded.ends_on, at_time = excluded.at_time, place = excluded.place, updated_by = excluded.updated_by, updated_at = now()
    returning * into v;
  return v;
end; $$;

-- Proposals to decide together, and the votes on them.
create table if not exists public.world_proposals (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  chosen_at timestamptz,
  chosen_by uuid references public.profiles (id) on delete set null,
  constraint world_proposals_body check (char_length(btrim(body)) between 1 and 120)
);
create index if not exists world_proposals_world on public.world_proposals (world_id, created_at);
create table if not exists public.world_votes (
  proposal_id uuid not null references public.world_proposals (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  world_id uuid not null references public.worlds (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (proposal_id, user_id)
);
create index if not exists world_votes_world on public.world_votes (world_id);

alter table public.world_proposals enable row level security;
alter table public.world_votes enable row level security;
drop policy if exists world_proposals_select on public.world_proposals;
create policy world_proposals_select on public.world_proposals for select to authenticated using (private.is_world_member(world_id));
drop policy if exists world_votes_select on public.world_votes;
create policy world_votes_select on public.world_votes for select to authenticated using (private.is_world_member(world_id));
revoke all on public.world_proposals from anon, authenticated;
revoke all on public.world_votes from anon, authenticated;
grant select on public.world_proposals to authenticated;
grant select on public.world_votes to authenticated;

create or replace function public.add_world_proposal(p_world uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if char_length(btrim(coalesce(p_body, ''))) = 0 then raise exception 'empty'; end if;
  perform private.enforce_rate_limit('world_proposal', 200, interval '1 day');
  insert into public.world_proposals (world_id, created_by, body) values (p_world, auth.uid(), left(btrim(p_body), 120)) returning id into v_id;
  -- Whoever proposes it, likes it.
  insert into public.world_votes (proposal_id, user_id, world_id) values (v_id, auth.uid(), p_world);
  return v_id;
end; $$;

create or replace function public.vote_world_proposal(p_id uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_world uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select world_id into v_world from public.world_proposals where id = p_id;
  if v_world is null or not private.is_world_member(v_world) then raise exception 'not_allowed'; end if;
  if coalesce(p_on, false) then
    insert into public.world_votes (proposal_id, user_id, world_id) values (p_id, auth.uid(), v_world) on conflict do nothing;
  else
    delete from public.world_votes where proposal_id = p_id and user_id = auth.uid();
  end if;
end; $$;

-- The group decides: any member marks a proposal as chosen (or takes it back).
create or replace function public.choose_world_proposal(p_id uuid, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_world uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select world_id into v_world from public.world_proposals where id = p_id;
  if v_world is null or not private.is_world_member(v_world) then raise exception 'not_allowed'; end if;
  update public.world_proposals set chosen_at = case when coalesce(p_on, false) then now() else null end,
    chosen_by = case when coalesce(p_on, false) then auth.uid() else null end where id = p_id;
end; $$;

create or replace function public.delete_world_proposal(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.world_proposals p where p.id = p_id and private.is_world_member(p.world_id)
    and (p.created_by = auth.uid() or exists (select 1 from public.worlds w where w.id = p.world_id and w.owner_id = auth.uid()));
  if not found then raise exception 'not_allowed'; end if;
end; $$;

revoke execute on function public.save_group_plan(uuid, text, boolean, bigint, date, date, time, text) from public, anon;
revoke execute on function public.add_world_proposal(uuid, text) from public, anon;
revoke execute on function public.vote_world_proposal(uuid, boolean) from public, anon;
revoke execute on function public.choose_world_proposal(uuid, boolean) from public, anon;
revoke execute on function public.delete_world_proposal(uuid) from public, anon;
grant execute on function public.save_group_plan(uuid, text, boolean, bigint, date, date, time, text) to authenticated;
grant execute on function public.add_world_proposal(uuid, text) to authenticated;
grant execute on function public.vote_world_proposal(uuid, boolean) to authenticated;
grant execute on function public.choose_world_proposal(uuid, boolean) to authenticated;
grant execute on function public.delete_world_proposal(uuid) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_proposals') then
      alter publication supabase_realtime add table public.world_proposals;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_votes') then
      alter publication supabase_realtime add table public.world_votes;
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';
