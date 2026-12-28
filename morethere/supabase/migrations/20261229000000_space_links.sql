-- morethere: one link per shared space, to show it to someone outside (a client, a friend without an account).
-- Only the person who made the space creates it or turns it off. Whoever has it sees the space's name, photos,
-- links and notes: never the chat, plans, budget, files or the list of people. To add things they sign in and join.

create table if not exists public.world_links (
  world_id uuid primary key references public.worlds (id) on delete cascade,
  token text not null unique,
  created_at timestamptz not null default now(),
  constraint world_links_token_len check (char_length(token) >= 40)
);
alter table public.world_links enable row level security;
-- No policies and no grants: reached only through the functions below.
revoke all on public.world_links from public, anon, authenticated;

create or replace function public.create_world_link(p_world uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if private.world_role(p_world) is distinct from 'owner' then raise exception 'not_owner'; end if;
  perform private.enforce_rate_limit('world_link', 50, interval '1 day');
  insert into public.world_links (world_id, token)
    values (p_world, translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/=', '-_'))
    on conflict (world_id) do nothing;
  select l.token into v_token from public.world_links l where l.world_id = p_world;
  return v_token;
end;
$$;

create or replace function public.revoke_world_link(p_world uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.world_role(p_world) is distinct from 'owner' then raise exception 'not_owner'; end if;
  delete from public.world_links where world_id = p_world;
end;
$$;

-- Every member knows whether the space has a link; only its owner reads it.
create or replace function public.world_link(p_world uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('active', l.token is not null, 'token', case when r.role = 'owner' then l.token end)
  from (select private.world_role(p_world) as role) r
  left join public.world_links l on l.world_id = p_world
  where r.role is not null;
$$;

create or replace function public.view_world_link(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', w.name, 'purpose', w.purpose, 'cover_path', w.cover_path, 'owner', p.display_name,
    'member_of', case when private.is_world_member(w.id) then w.id end,
    'total', (select count(*) from public.world_items i where i.world_id = w.id),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'url', x.url, 'note', x.note, 'category', x.category,
        'image_path', x.image_path, 'file_kind', x.file_kind) order by x.created_at desc)
      from (select * from public.world_items i where i.world_id = w.id order by i.created_at desc limit 200) x), '[]'::jsonb))
  from public.world_links l
  join public.worlds w on w.id = l.world_id
  join public.profiles p on p.id = w.owner_id
  where l.token = p_token
    and (auth.uid() is null or not private.is_blocked(auth.uid(), w.owner_id));
$$;

create or replace function public.join_world_link(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_world uuid;
  v_owner uuid;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  perform private.enforce_rate_limit('world_link_join', 30, interval '1 hour');
  select w.id, w.owner_id into v_world, v_owner
    from public.world_links l join public.worlds w on w.id = l.world_id where l.token = p_token;
  if v_world is null or private.is_blocked(v_me, v_owner) then raise exception 'link_invalid'; end if;
  insert into public.world_members (world_id, user_id, role, status, invited_by, joined_at)
    values (v_world, v_me, 'editor', 'active', v_owner, now())
  on conflict (world_id, user_id) do update set status = 'active', joined_at = coalesce(public.world_members.joined_at, now());
  return v_world;
end;
$$;

-- The photos of a space, for someone without an account who sends its link in the x-space-link header.
create or replace function public.space_link_shows(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.world_links l
    where l.token = nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-space-link'
      and (exists (select 1 from public.world_items i where i.world_id = l.world_id and i.image_path = p_path)
        or exists (select 1 from public.worlds w where w.id = l.world_id and w.cover_path = p_path)));
$$;
drop policy if exists media_select_space_link on storage.objects;
create policy media_select_space_link on storage.objects for select to anon
  using (bucket_id = 'media' and public.space_link_shows(name));

revoke execute on function public.create_world_link(uuid), public.revoke_world_link(uuid), public.world_link(uuid),
  public.join_world_link(text), public.view_world_link(text), public.space_link_shows(text) from public, anon;
grant execute on function public.create_world_link(uuid), public.revoke_world_link(uuid), public.world_link(uuid),
  public.join_world_link(text), public.view_world_link(text) to authenticated;
grant execute on function public.view_world_link(text), public.space_link_shows(text) to anon;

notify pgrst, 'reload schema';
