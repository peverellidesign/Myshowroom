-- morethere: your places in one town, sent with a link to anyone, even without an account.
-- The person who saved them picks which ones, and can turn the link off. Whoever has it sees the town, the first name
-- of the sender, and for each place its name, address, point and whether it was tried: never notes, photos or links.
-- The places are read live: one you delete, or rename, is gone or renamed in the link too.

create table if not exists public.place_links (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  city text not null,
  item_ids uuid[] not null,
  token text not null unique,
  created_at timestamptz not null default now(),
  primary key (owner_id, city),
  constraint place_links_city_len check (char_length(city) between 1 and 80),
  constraint place_links_items_len check (cardinality(item_ids) between 1 and 40),
  constraint place_links_token_len check (char_length(token) >= 24)
);
alter table public.place_links enable row level security;
revoke all on public.place_links from public, anon, authenticated;
-- Yours: you see which towns you have sent, and turn them off. Written only through the function below.
grant select, delete on public.place_links to authenticated;
drop policy if exists place_links_own_select on public.place_links;
create policy place_links_own_select on public.place_links for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists place_links_own_delete on public.place_links;
create policy place_links_own_delete on public.place_links for delete to authenticated using (owner_id = (select auth.uid()));

-- One link per town: sending it again changes what is in it, not its address.
create or replace function public.share_places(p_city text, p_items uuid[])
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_city text := btrim(regexp_replace(coalesce(p_city, ''), '\s+', ' ', 'g'));
  v_ids uuid[];
  v_token text;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if char_length(v_city) not between 1 and 80 then raise exception 'invalid_place'; end if;
  select array_agg(distinct x) into v_ids from unnest(p_items) x;
  if v_ids is null or cardinality(v_ids) > 40 then raise exception 'invalid_items'; end if;
  if (select count(*) from public.items i where i.id = any (v_ids) and i.owner_id = v_me) <> cardinality(v_ids) then raise exception 'not_owner'; end if;
  perform private.enforce_rate_limit('place_link', 60, interval '1 day');
  insert into public.place_links (owner_id, city, item_ids, token)
    values (v_me, v_city, v_ids, translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/=', '-_'))
    on conflict (owner_id, city) do update set item_ids = excluded.item_ids
    returning token into v_token;
  return v_token;
end;
$$;

create or replace function public.view_place_link(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('city', l.city, 'owner', coalesce(nullif(p.first_name, ''), split_part(p.display_name, ' ', 1)),
    'mine', coalesce(l.owner_id = auth.uid(), false),
    'friends', exists (select 1 from public.connections c where c.status = 'accepted' and auth.uid() is not null
      and least(c.requester_id, c.addressee_id) = least(auth.uid(), l.owner_id)
      and greatest(c.requester_id, c.addressee_id) = greatest(auth.uid(), l.owner_id)),
    'places', coalesce((
      select jsonb_agg(jsonb_build_object('title', i.title, 'address', i.spot_address, 'lat', i.spot_lat, 'lng', i.spot_lng,
        'town', i.spot_town, 'tried', i.done_at is not null) order by i.created_at desc)
      from public.items i where i.id = any (l.item_ids) and i.owner_id = l.owner_id), '[]'::jsonb))
  from public.place_links l
  join public.profiles p on p.id = l.owner_id
  where l.token = p_token
    and (auth.uid() is null or not private.is_blocked(auth.uid(), l.owner_id));
$$;

-- Whoever keeps the places asks the sender to be friends: a request, that the sender accepts or not.
create or replace function public.meet_from_place_link(p_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_owner uuid;
  v_handle text;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  select p.id, p.handle into v_owner, v_handle from public.place_links l join public.profiles p on p.id = l.owner_id where l.token = p_token;
  if v_owner is null or private.is_blocked(v_me, v_owner) then raise exception 'link_invalid'; end if;
  if v_owner = v_me then return 'self'; end if;
  return public.request_connection(v_handle);
end;
$$;

revoke all on function public.share_places(text, uuid[]), public.view_place_link(text), public.meet_from_place_link(text) from public, anon, authenticated;
grant execute on function public.share_places(text, uuid[]), public.meet_from_place_link(text) to authenticated;
grant execute on function public.view_place_link(text) to anon, authenticated;
notify pgrst, 'reload schema';
