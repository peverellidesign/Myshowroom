-- morethere — photos and voice notes in the chat.
--
-- A photo (taken now or picked from the phone's library) or a voice note is a
-- message like any other: only the two people can see or hear it. The file lives
-- in a private bucket under <sender>/<recipient>/<uuid>.<ext>; the message keeps a
-- short text ("📷 Foto", "🎤 Messaggio vocale") so previews and older apps read it.

alter table public.direct_messages add column if not exists media_path text;
alter table public.direct_messages add column if not exists media_kind text;
alter table public.direct_messages add column if not exists media_ms integer;
do $$ begin
  alter table public.direct_messages add constraint direct_messages_media check (
    media_path is null
    or (media_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webm|m4a|ogg|mp3)$'
        and split_part(media_path, '/', 1) = sender_id::text
        and split_part(media_path, '/', 2) = recipient_id::text
        and media_kind in ('photo', 'audio')
        and (media_kind = 'photo') = (media_path ~ '\.jpg$')
        and (media_ms is null or media_ms between 0 and 600000))
  );
exception when duplicate_object then null; end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', false, 15728640, array['image/jpeg', 'audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/aac', 'audio/x-m4a'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Upload only into your own folder, only to a friend; read if you are one of the two.
drop policy if exists chat_media_insert on storage.objects;
create policy chat_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'chat'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and lower(name) ~ '\.(jpg|webm|m4a|ogg|mp3)$'
              and case when (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                       then private.are_connected((select auth.uid()), ((storage.foldername(name))[2])::uuid)
                       else false end);
drop policy if exists chat_media_select on storage.objects;
create policy chat_media_select on storage.objects for select to authenticated
  using (bucket_id = 'chat'
         and ((storage.foldername(name))[1] = (select auth.uid())::text
              or (storage.foldername(name))[2] = (select auth.uid())::text));
drop policy if exists chat_media_delete on storage.objects;
create policy chat_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'chat' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function public.send_direct_media(p_to uuid, p_path text, p_kind text, p_ms integer default null, p_body text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_id uuid;
  v_body text := btrim(coalesce(p_body, ''));
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if p_to is null or p_to = v_me or not private.are_connected(v_me, p_to) then raise exception 'not_connected'; end if;
  if p_kind not in ('photo', 'audio') then raise exception 'bad_media'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> v_me::text or split_part(p_path, '/', 2) <> p_to::text then raise exception 'bad_media'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'chat' and o.name = p_path) then raise exception 'media_missing'; end if;
  perform private.enforce_rate_limit('direct_message', 1000, interval '1 day');
  if char_length(v_body) = 0 then v_body := case p_kind when 'photo' then '📷 Foto' else '🎤 Messaggio vocale' end; end if;
  insert into public.direct_messages (sender_id, recipient_id, body, media_path, media_kind, media_ms)
    values (v_me, p_to, left(v_body, 2000), p_path, p_kind, case when p_kind = 'audio' then greatest(0, least(coalesce(p_ms, 0), 600000)) end)
    returning id into v_id;
  insert into public.chat_reads (user_id, other_id, read_at) values (v_me, p_to, now())
    on conflict (user_id, other_id) do update set read_at = excluded.read_at;
  return v_id;
end;
$$;
revoke execute on function public.send_direct_media(uuid, text, text, integer, text) from public, anon;
grant execute on function public.send_direct_media(uuid, text, text, integer, text) to authenticated;

notify pgrst, 'reload schema';
