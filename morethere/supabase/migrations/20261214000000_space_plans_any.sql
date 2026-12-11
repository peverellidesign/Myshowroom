-- morethere — the plan of a space is not only for trips.
--
-- A space can organise a trip, a dinner out, a concert, an event or anything
-- else: the plan says what it is, when (one day or several), at what time and
-- where. Next to it, the dates to remember (tickets on sale, the concert, a
-- booking) that every member sees and that show up in the notifications.

alter table public.world_plans add column if not exists kind text not null default 'trip';
alter table public.world_plans add column if not exists at_time time;
alter table public.world_plans add column if not exists place text;
do $$ begin
  alter table public.world_plans add constraint world_plans_kind check (kind in ('trip', 'dinner', 'concert', 'event', 'other'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.world_plans add constraint world_plans_place check (place is null or char_length(btrim(place)) between 1 and 120);
exception when duplicate_object then null; end $$;

create table if not exists public.world_dates (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  day date not null,
  at_time time,
  created_at timestamptz not null default now(),
  constraint world_dates_title check (char_length(btrim(title)) between 1 and 120)
);
create index if not exists world_dates_world on public.world_dates (world_id, day);
alter table public.world_dates enable row level security;
drop policy if exists world_dates_select on public.world_dates;
create policy world_dates_select on public.world_dates for select to authenticated
  using (private.is_world_member(world_id));
revoke all on public.world_dates from anon, authenticated;
grant select on public.world_dates to authenticated;

-- The whole plan in one call: what, when, at what time, where, budget.
create or replace function public.save_world_plan(p_world uuid, p_kind text, p_budget_cents bigint, p_starts_on date, p_ends_on date, p_at_time time, p_place text)
returns public.world_plans language plpgsql security definer set search_path = '' as $$
declare v public.world_plans; v_place text := nullif(btrim(coalesce(p_place, '')), '');
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if coalesce(p_kind, 'trip') not in ('trip', 'dinner', 'concert', 'event', 'other') then raise exception 'bad_kind'; end if;
  if p_budget_cents is not null and (p_budget_cents < 0 or p_budget_cents > 100000000) then raise exception 'bad_budget'; end if;
  if p_starts_on is not null and p_ends_on is not null and (p_ends_on < p_starts_on or p_ends_on > p_starts_on + 366) then raise exception 'bad_dates'; end if;
  perform private.enforce_rate_limit('world_plan', 300, interval '1 hour');
  insert into public.world_plans (world_id, kind, budget_cents, starts_on, ends_on, at_time, place, updated_by, updated_at)
    values (p_world, coalesce(p_kind, 'trip'), p_budget_cents, p_starts_on, coalesce(p_ends_on, p_starts_on), p_at_time, left(v_place, 120), auth.uid(), now())
    on conflict (world_id) do update set kind = excluded.kind, budget_cents = excluded.budget_cents, starts_on = excluded.starts_on, ends_on = excluded.ends_on,
      at_time = excluded.at_time, place = excluded.place, updated_by = excluded.updated_by, updated_at = now()
    returning * into v;
  return v;
end; $$;

create or replace function public.add_world_date(p_world uuid, p_title text, p_day date, p_at_time time default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if char_length(btrim(coalesce(p_title, ''))) = 0 or p_day is null then raise exception 'bad_date'; end if;
  if p_day < current_date - 31 or p_day > current_date + 1100 then raise exception 'bad_date'; end if;
  perform private.enforce_rate_limit('world_date', 300, interval '1 day');
  insert into public.world_dates (world_id, created_by, title, day, at_time)
    values (p_world, auth.uid(), left(btrim(p_title), 120), p_day, p_at_time) returning id into v_id;
  return v_id;
end; $$;

create or replace function public.delete_world_date(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.world_dates d where d.id = p_id and private.is_world_member(d.world_id)
    and (d.created_by = auth.uid() or exists (select 1 from public.worlds w where w.id = d.world_id and w.owner_id = auth.uid()));
  if not found then raise exception 'not_allowed'; end if;
end; $$;

revoke execute on function public.save_world_plan(uuid, text, bigint, date, date, time, text) from public, anon;
revoke execute on function public.add_world_date(uuid, text, date, time) from public, anon;
revoke execute on function public.delete_world_date(uuid) from public, anon;
grant execute on function public.save_world_plan(uuid, text, bigint, date, date, time, text) to authenticated;
grant execute on function public.add_world_date(uuid, text, date, time) to authenticated;
grant execute on function public.delete_world_date(uuid) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_dates') then
    alter publication supabase_realtime add table public.world_dates;
  end if;
end $$;

comment on column public.world_plans.budget_cents is 'Budget per person, in cents.';

notify pgrst, 'reload schema';
