-- Reactions as stickers on a discovery: how you feel about it, so the friends who can see
-- it understand your tastes (and know what to propose, or what to give you).
--   adoro 😍 · mah 🤔 · no 👎 · andare ✈️ · fame 🤤 · provare 📌
-- (🎁 "Lo vorrei in regalo" stays the wish flag on your own discoveries.)
-- Who sees them: whoever can see the discovery (its owner, friends with access to its
-- collection, people it was opened to), and of course who reacted.
create table if not exists public.reactions (
  item_id uuid not null references public.items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  kind text not null,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id, kind),
  constraint reactions_kind check (kind in ('adoro', 'mah', 'no', 'andare', 'fame', 'provare'))
);
create index if not exists reactions_user on public.reactions (user_id);
alter table public.reactions enable row level security;

-- Can the signed-in user see this discovery?
create or replace function private.can_see_item(p_item uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.items i
    where i.id = p_item
      and (i.owner_id = (select auth.uid()) or private.can_view_item(i.owner_id, i.collection_id) or private.has_item_grant(i.id))
  );
$$;
revoke execute on function private.can_see_item(uuid) from public, anon;
grant execute on function private.can_see_item(uuid) to authenticated;

drop policy if exists reactions_select on public.reactions;
create policy reactions_select on public.reactions for select to authenticated
  using (user_id = (select auth.uid()) or private.can_see_item(item_id));
drop policy if exists reactions_insert on public.reactions;
create policy reactions_insert on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_see_item(item_id));
drop policy if exists reactions_delete on public.reactions;
create policy reactions_delete on public.reactions for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, delete on public.reactions to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.reactions;
exception when duplicate_object then null; when undefined_object then null; end $$;
