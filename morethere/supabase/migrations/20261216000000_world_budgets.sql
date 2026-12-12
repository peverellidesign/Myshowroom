-- Each person in a shared space says how much they can spend on the plan.
create table if not exists public.world_budgets (
  world_id uuid not null references public.worlds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_cents bigint not null,
  updated_at timestamptz not null default now(),
  primary key (world_id, user_id),
  constraint world_budgets_amount check (amount_cents > 0 and amount_cents <= 100000000)
);
alter table public.world_budgets enable row level security;
drop policy if exists world_budgets_select on public.world_budgets;
create policy world_budgets_select on public.world_budgets for select to authenticated
  using (private.is_world_member(world_id));
revoke all on public.world_budgets from anon, authenticated;
grant select on public.world_budgets to authenticated;

create or replace function public.set_my_world_budget(p_world uuid, p_cents bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if p_cents is not null and (p_cents <= 0 or p_cents > 100000000) then raise exception 'bad_amount'; end if;
  perform private.enforce_rate_limit('world_budgets', 300, interval '1 hour');
  if p_cents is null then
    delete from public.world_budgets b where b.world_id = p_world and b.user_id = auth.uid();
  else
    insert into public.world_budgets (world_id, user_id, amount_cents, updated_at) values (p_world, auth.uid(), p_cents, now())
      on conflict (world_id, user_id) do update set amount_cents = excluded.amount_cents, updated_at = now();
  end if;
end; $$;
revoke execute on function public.set_my_world_budget(uuid, bigint) from public, anon;
grant execute on function public.set_my_world_budget(uuid, bigint) to authenticated;

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_budgets') then
      alter publication supabase_realtime add table public.world_budgets; end if;
  end if;
end $$;
notify pgrst, 'reload schema';
