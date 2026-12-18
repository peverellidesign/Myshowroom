-- Cronoprogramma: the activities of a shared space, each with its dates and who takes care of it.
create table if not exists public.world_tasks (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds(id) on delete cascade,
  title text not null,
  starts_on date not null,
  ends_on date not null,
  owner_id uuid references auth.users(id) on delete set null,
  done boolean not null default false,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint world_tasks_title check (char_length(btrim(title)) between 1 and 120),
  constraint world_tasks_dates check (ends_on >= starts_on and ends_on - starts_on <= 1100)
);
create index if not exists world_tasks_world on public.world_tasks (world_id, starts_on);
alter table public.world_tasks enable row level security;
drop policy if exists world_tasks_select on public.world_tasks;
create policy world_tasks_select on public.world_tasks for select to authenticated
  using (private.is_world_member(world_id));
revoke all on public.world_tasks from anon, authenticated;
grant select on public.world_tasks to authenticated;

create or replace function public.save_world_task(p_world uuid, p_id uuid, p_title text, p_starts date, p_ends date, p_owner uuid, p_done boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120 then raise exception 'bad_title'; end if;
  if p_starts is null or p_ends is null or p_ends < p_starts or p_ends - p_starts > 1100 then raise exception 'bad_dates'; end if;
  if p_owner is not null and not exists (select 1 from public.world_members m where m.world_id = p_world and m.user_id = p_owner and m.status = 'active') then
    raise exception 'owner_not_member';
  end if;
  perform private.enforce_rate_limit('world_tasks', 600, interval '1 hour');
  if p_id is null then
    insert into public.world_tasks (world_id, title, starts_on, ends_on, owner_id, done)
      values (p_world, btrim(p_title), p_starts, p_ends, p_owner, coalesce(p_done, false)) returning id into v_id;
  else
    update public.world_tasks t set title = btrim(p_title), starts_on = p_starts, ends_on = p_ends, owner_id = p_owner,
      done = coalesce(p_done, t.done), updated_at = now()
      where t.id = p_id and t.world_id = p_world returning t.id into v_id;
    if v_id is null then raise exception 'not_found'; end if;
  end if;
  return v_id;
end; $$;
revoke execute on function public.save_world_task(uuid, uuid, text, date, date, uuid, boolean) from public, anon;
grant execute on function public.save_world_task(uuid, uuid, text, date, date, uuid, boolean) to authenticated;

create or replace function public.delete_world_task(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_world uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select t.world_id into v_world from public.world_tasks t where t.id = p_id;
  if v_world is null or not private.is_world_member(v_world) then raise exception 'not_found'; end if;
  delete from public.world_tasks t where t.id = p_id;
end; $$;
revoke execute on function public.delete_world_task(uuid) from public, anon;
grant execute on function public.delete_world_task(uuid) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_tasks') then
      alter publication supabase_realtime add table public.world_tasks; end if;
  end if;
end $$;
notify pgrst, 'reload schema';
