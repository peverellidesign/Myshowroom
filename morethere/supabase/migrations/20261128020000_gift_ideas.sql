-- Idee regalo: mark your own discoveries as wishes ("Lo vorrei in regalo") and, if you
-- choose to, let your friends see that list. Off by default; only accepted friends; only
-- the discoveries marked as wishes (and their photos), nothing else of the archive.
alter table public.items add column if not exists wish boolean not null default false;
alter table public.profiles add column if not exists share_wishes boolean not null default false;
grant update (share_wishes) on public.profiles to authenticated;

create index if not exists items_owner_wish on public.items (owner_id) where wish;

-- Can the signed-in user see this person's wishes?
create or replace function private.wishes_visible(p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_owner <> (select auth.uid())
     and exists (select 1 from public.profiles p where p.id = p_owner and p.share_wishes)
     and private.are_connected(p_owner, (select auth.uid()));
$$;
revoke execute on function private.wishes_visible(uuid) from public, anon;
grant execute on function private.wishes_visible(uuid) to authenticated;

-- A friend's wishes, only when they chose to show them to friends.
create or replace function public.friend_wishes(p_friend uuid)
returns table (id uuid, title text, url text, note text, category text, image_path text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.title, i.url, i.note, i.category, i.image_path, i.created_at
  from public.items i
  where i.owner_id = p_friend and i.wish and private.wishes_visible(p_friend)
  order by i.created_at desc
  limit 60;
$$;
revoke all on function public.friend_wishes(uuid) from public, anon;
grant execute on function public.friend_wishes(uuid) to authenticated;

-- Their photos too.
create or replace function private.can_view_media(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1 from public.items i
      where i.image_path = p_path
        and (private.can_view_item(i.owner_id, i.collection_id) or private.has_item_grant(i.id)
             or (i.wish and private.wishes_visible(i.owner_id)))
    )
    or exists (
      select 1 from public.thoughts t
      where t.item_image_path = p_path and t.recipient_id = auth.uid()
        and private.are_connected(t.sender_id, t.recipient_id)
    )
    or exists (
      select 1 from public.world_items wi
      where wi.image_path = p_path and private.is_world_member(wi.world_id)
    )
    or exists (
      select 1 from public.worlds w
      where w.cover_path = p_path and private.is_world_invitee(w.id)
    )
    or exists (
      select 1 from public.profiles p
      where p.avatar_path = p_path and private.can_see_profile(p.id)
    );
$$;

notify pgrst, 'reload schema';
