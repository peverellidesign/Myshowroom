-- morethere — who a discovery came from, when you keep one a friend showed you. A private note of yours: it is not on the
-- discovery itself, so the friends you share it with never learn who told you. Additive.
create table if not exists public.item_origins (
  item_id uuid primary key references public.items (id) on delete cascade,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  from_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists item_origins_owner on public.item_origins (owner_id);
create index if not exists item_origins_from on public.item_origins (from_id);
alter table public.item_origins enable row level security;
drop policy if exists item_origins_own on public.item_origins;
create policy item_origins_own on public.item_origins for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists item_origins_add on public.item_origins;
create policy item_origins_add on public.item_origins for insert to authenticated with check (
  owner_id = (select auth.uid()) and from_id <> owner_id and private.are_connected(owner_id, from_id)
  and exists (select 1 from public.items i where i.id = item_id and i.owner_id = (select auth.uid())));
revoke all on public.item_origins from anon, authenticated;
grant select, insert on public.item_origins to authenticated;
notify pgrst, 'reload schema';
