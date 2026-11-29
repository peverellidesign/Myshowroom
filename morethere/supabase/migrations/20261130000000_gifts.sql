-- Regali: birthdays and "Lo regalo io".
--  * birthday: optional, set by the person in their profile; friends see it (day and month
--    for the countdown; the year is used only for "compie 30 anni" if the person adds it).
--  * gift_claims: a friend books a wish so others do not buy the same thing. The person who
--    made the wish never sees who booked it, nor that it is booked: the surprise stays.
alter table public.profiles add column if not exists birthday date;
grant update (birthday) on public.profiles to authenticated;

create table if not exists public.gift_claims (
  item_id uuid primary key references public.items (id) on delete cascade,
  claimer_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists gift_claims_claimer on public.gift_claims (claimer_id);
alter table public.gift_claims enable row level security;

-- The owner of a wish, from its id (for the policies).
create or replace function private.wish_owner(p_item uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$ select owner_id from public.items where id = p_item and wish $$;
revoke execute on function private.wish_owner(uuid) from public, anon;
grant execute on function private.wish_owner(uuid) to authenticated;

-- Friends who can see the wish see that it is booked; the owner does not (wishes_visible
-- is false for oneself).
drop policy if exists gift_claims_select on public.gift_claims;
create policy gift_claims_select on public.gift_claims for select to authenticated
  using (claimer_id = (select auth.uid()) or private.wishes_visible(private.wish_owner(item_id)));
drop policy if exists gift_claims_insert on public.gift_claims;
create policy gift_claims_insert on public.gift_claims for insert to authenticated
  with check (claimer_id = (select auth.uid()) and private.wishes_visible(private.wish_owner(item_id)));
drop policy if exists gift_claims_delete on public.gift_claims;
create policy gift_claims_delete on public.gift_claims for delete to authenticated
  using (claimer_id = (select auth.uid()));
grant select, insert, delete on public.gift_claims to authenticated;
