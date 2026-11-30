-- Regalo di gruppo: friends join the friend who booked a wish ("Partecipo anch'io").
-- Like gift_claims, invisible to the person the gift is for.
create table if not exists public.gift_joins (
  item_id uuid not null references public.gift_claims (item_id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);
alter table public.gift_joins enable row level security;
drop policy if exists gift_joins_select on public.gift_joins;
create policy gift_joins_select on public.gift_joins for select to authenticated
  using (user_id = (select auth.uid()) or private.wishes_visible(private.wish_owner(item_id)));
drop policy if exists gift_joins_insert on public.gift_joins;
create policy gift_joins_insert on public.gift_joins for insert to authenticated
  with check (user_id = (select auth.uid()) and private.wishes_visible(private.wish_owner(item_id)));
drop policy if exists gift_joins_delete on public.gift_joins;
create policy gift_joins_delete on public.gift_joins for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, delete on public.gift_joins to authenticated;
