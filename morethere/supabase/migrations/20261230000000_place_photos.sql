-- morethere — photos from where you are: the story on the map, told by who is there. Additive only.
--
-- Whoever said «Sono qui» can add photos of that city. Friends see them only while the person is on the map
-- in that very city, for seven days at most; nobody else, ever. The file is private, in the person's own folder.

-- Since when you are in the same city: saying «Sono qui» again does not start the stay over.
alter table public.whereabouts add column if not exists since timestamptz;
create or replace function private.whereabouts_since() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.mode = 'here' and new.mode = 'here' and lower(old.place) = lower(new.place) and old.expires_at > now() - interval '3 days'
    then new.since := coalesce(old.since, old.updated_at);
    else new.since := now();
  end if;
  return new;
end; $$;
create or replace trigger whereabouts_since before insert or update on public.whereabouts for each row execute function private.whereabouts_since();

create table if not exists public.place_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  place text not null check (char_length(btrim(place)) between 1 and 80),
  image_path text not null unique check (image_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and split_part(image_path, '/', 1) = user_id::text),
  caption text check (caption is null or char_length(caption) <= 140),
  created_at timestamptz not null default now()
);
create index if not exists place_photos_user on public.place_photos (user_id, created_at desc);
alter table public.place_photos enable row level security;

create or replace function private.can_view_place_photo(p_owner uuid, p_place text, p_at timestamptz)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_owner = auth.uid() or (
    p_at > now() - interval '7 days'
    and private.are_connected(auth.uid(), p_owner)
    and exists (select 1 from public.whereabouts w where w.user_id = p_owner and w.mode = 'here' and w.expires_at > now() and lower(w.place) = lower(p_place)));
$$;
create or replace function private.can_view_place_file(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.place_photos p where p.image_path = p_path and private.can_view_place_photo(p.user_id, p.place, p.created_at));
$$;
revoke execute on function private.can_view_place_photo(uuid, text, timestamptz) from public, anon;
revoke execute on function private.can_view_place_file(text) from public, anon;
grant execute on function private.can_view_place_photo(uuid, text, timestamptz) to authenticated;
grant execute on function private.can_view_place_file(text) to authenticated;

create policy place_photos_select on public.place_photos for select to authenticated using (private.can_view_place_photo(user_id, place, created_at));
create policy place_photos_delete on public.place_photos for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.place_photos from anon, authenticated;
grant select, delete on public.place_photos to authenticated;
create policy media_select_place on storage.objects for select to authenticated using (bucket_id = 'media' and private.can_view_place_file(name));

-- Only where you say you are now; the stay on the map lasts one more day.
create or replace function public.add_place_photo(p_path text, p_caption text default null)
returns public.place_photos language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_place text; v_row public.place_photos;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  select place into v_place from public.whereabouts where user_id = v_me and mode = 'here' and expires_at > now();
  if v_place is null then raise exception 'not_here'; end if;
  if split_part(coalesce(p_path, ''), '/', 1) <> v_me::text or not exists (select 1 from storage.objects o where o.bucket_id = 'media' and o.name = p_path) then raise exception 'media_missing'; end if;
  perform private.enforce_rate_limit('place_photo', 40, interval '1 day');
  insert into public.place_photos (user_id, place, image_path, caption)
    values (v_me, v_place, p_path, nullif(left(btrim(coalesce(p_caption, '')), 140), '')) returning * into v_row;
  update public.whereabouts set expires_at = greatest(expires_at, now() + interval '1 day') where user_id = v_me;
  return v_row;
end; $$;
revoke all on function public.add_place_photo(text, text) from public, anon;
grant execute on function public.add_place_photo(text, text) to authenticated;
notify pgrst, 'reload schema';
