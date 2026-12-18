-- Decisioni: the questions a work team still has to settle, and what it decided (who, when).
create table if not exists public.world_decisions (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds(id) on delete cascade,
  question text not null,
  outcome text,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint world_decisions_question check (char_length(btrim(question)) between 1 and 200),
  constraint world_decisions_outcome check (outcome is null or char_length(outcome) <= 600)
);
create index if not exists world_decisions_world on public.world_decisions (world_id, created_at);
alter table public.world_decisions enable row level security;
drop policy if exists world_decisions_select on public.world_decisions;
create policy world_decisions_select on public.world_decisions for select to authenticated
  using (private.is_world_member(world_id));
revoke all on public.world_decisions from anon, authenticated;
grant select on public.world_decisions to authenticated;

-- p_decided: true records the outcome (and who decided), false reopens the question.
create or replace function public.save_world_decision(p_world uuid, p_id uuid, p_question text, p_outcome text, p_decided boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_out text := nullif(btrim(coalesce(p_outcome, '')), '');
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if p_question is null or char_length(btrim(p_question)) not between 1 and 200 then raise exception 'bad_question'; end if;
  if v_out is not null and char_length(v_out) > 600 then raise exception 'bad_outcome'; end if;
  perform private.enforce_rate_limit('world_decisions', 600, interval '1 hour');
  if p_id is null then
    insert into public.world_decisions (world_id, question, outcome, decided_by, decided_at)
      values (p_world, btrim(p_question), v_out, case when p_decided then auth.uid() end, case when p_decided then now() end)
      returning id into v_id;
  else
    update public.world_decisions d set question = btrim(p_question), outcome = v_out,
      decided_by = case when p_decided then coalesce(case when d.decided_at is not null then d.decided_by end, auth.uid()) end,
      decided_at = case when p_decided then coalesce(d.decided_at, now()) end
      where d.id = p_id and d.world_id = p_world returning d.id into v_id;
    if v_id is null then raise exception 'not_found'; end if;
  end if;
  return v_id;
end; $$;
revoke execute on function public.save_world_decision(uuid, uuid, text, text, boolean) from public, anon;
grant execute on function public.save_world_decision(uuid, uuid, text, text, boolean) to authenticated;

create or replace function public.delete_world_decision(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_world uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select d.world_id into v_world from public.world_decisions d where d.id = p_id;
  if v_world is null or not private.is_world_member(v_world) then raise exception 'not_found'; end if;
  delete from public.world_decisions d where d.id = p_id;
end; $$;
revoke execute on function public.delete_world_decision(uuid) from public, anon;
grant execute on function public.delete_world_decision(uuid) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_decisions') then
      alter publication supabase_realtime add table public.world_decisions; end if;
  end if;
end $$;
notify pgrst, 'reload schema';
