-- morethere — a photo or a video in a chat, with its words, in one message.
--
-- Only additions. A video travels with a still of itself: `media_path` is the still (a photo, as before, so older
-- apps show it) and `video_path` the video, in the same private folder. `place` is the city the sender confirmed
-- before sending: null = not said, '' = kept off the map. Only the people of that chat can read any of this.
alter table public.direct_messages add column if not exists video_path text;
alter table public.direct_messages add column if not exists place text;
alter table public.world_messages add column if not exists video_path text;
alter table public.world_messages add column if not exists place text;
do $$ begin
  alter table public.direct_messages add constraint direct_messages_video check (video_path is null or (media_kind = 'photo'
    and video_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|mov|webm)$'
    and split_part(video_path, '/', 1) = sender_id::text and split_part(video_path, '/', 2) = recipient_id::text));
  alter table public.direct_messages add constraint direct_messages_place check (place is null or char_length(place) <= 80);
  alter table public.world_messages add constraint world_messages_video check (video_path is null or (media_kind = 'photo'
    and video_path ~ '^w/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|mov|webm)$'
    and split_part(video_path, '/', 2) = world_id::text and split_part(video_path, '/', 3) = sender_id::text));
  alter table public.world_messages add constraint world_messages_place check (place is null or char_length(place) <= 80);
exception when duplicate_object then null; end $$;

update storage.buckets set file_size_limit = greatest(file_size_limit, 52428800),
  allowed_mime_types = (select array_agg(distinct t) from unnest(allowed_mime_types || array['video/mp4', 'video/quicktime', 'video/webm']) t)
  where id = 'chat';
-- Beside the policies that are there: the same folders and the same people, for the video files.
do $$ begin
  create policy chat_video_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'chat' and (storage.foldername(name))[1] = (select auth.uid())::text and lower(name) ~ '\.(mp4|mov|webm)$'
      and case when (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then private.are_connected((select auth.uid()), ((storage.foldername(name))[2])::uuid) else false end);
  create policy chat_world_video_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'chat' and (storage.foldername(name))[1] = 'w' and (storage.foldername(name))[3] = (select auth.uid())::text and lower(name) ~ '\.(mp4|mov|webm)$'
      and case when (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        then private.is_world_member(((storage.foldername(name))[2])::uuid) else false end);
exception when duplicate_object then null; end $$;

create or replace function public.send_chat_media(p_to uuid default null, p_world uuid default null, p_path text default null, p_video text default null,
  p_caption text default null, p_place text default null, p_reply uuid default null, p_forwarded boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_dir text := regexp_replace(coalesce(p_path, ''), '/[^/]*$', '');
  v_caption text := left(btrim(coalesce(p_caption, '')), 2000);
begin
  if p_video is not null and (regexp_replace(p_video, '/[^/]*$', '') <> v_dir
      or not exists (select 1 from storage.objects o where o.bucket_id = 'chat' and o.name = p_video)) then raise exception 'bad_media'; end if;
  if p_path is null then raise exception 'bad_media'; end if;
  -- Who may write to whom, the folder, the limits and the reply are checked in one place.
  v_id := public.send_chat(p_to, p_world, null, p_path, 'photo', null, p_reply, p_forwarded);
  if char_length(v_caption) = 0 then v_caption := case when p_video is null then '📷 Foto' else '🎬 Video' end; end if;
  if p_to is not null then
    update public.direct_messages set body = v_caption, video_path = p_video, place = left(btrim(p_place), 80) where id = v_id and sender_id = auth.uid();
  else
    update public.world_messages set body = v_caption, video_path = p_video, place = left(btrim(p_place), 80) where id = v_id and sender_id = auth.uid();
  end if;
  return v_id;
end;
$$;
revoke execute on function public.send_chat_media(uuid, uuid, text, text, text, text, uuid, boolean) from public, anon;
grant execute on function public.send_chat_media(uuid, uuid, text, text, text, text, uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
