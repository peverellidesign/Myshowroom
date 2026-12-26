-- morethere — what everyone expects from a chat: reply to a message, react, forward, and report
-- a message also in a group. Additive only: the functions already in use stay as they are.
--
-- A forwarded message is a new message written by whoever forwards it, marked «Inoltrato»: it never
-- says who wrote the original. Photos and voice notes are copied by the sender's own app, so the
-- people who receive the copy get no access to the first conversation.

alter table public.direct_messages add column if not exists reply_to uuid references public.direct_messages (id) on delete set null;
alter table public.direct_messages add column if not exists forwarded boolean not null default false;
alter table public.world_messages add column if not exists reply_to uuid references public.world_messages (id) on delete set null;
alter table public.world_messages add column if not exists forwarded boolean not null default false;
create index if not exists direct_messages_reply on public.direct_messages (reply_to) where reply_to is not null;
create index if not exists world_messages_reply on public.world_messages (reply_to) where reply_to is not null;

-- One function for both chats: to a friend (p_to) or to a space (p_world).
create or replace function public.send_chat(p_to uuid default null, p_world uuid default null, p_body text default null,
  p_path text default null, p_kind text default null, p_ms integer default null, p_reply uuid default null, p_forwarded boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_id uuid;
  v_ms integer;
  v_body text := left(btrim(coalesce(p_body, '')), 2000);
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if (p_to is null) = (p_world is null) then raise exception 'bad_recipient'; end if;
  if p_path is not null then
    if p_kind is null or p_kind not in ('photo', 'audio') then raise exception 'bad_media'; end if;
    if p_to is not null and (split_part(p_path, '/', 1) <> v_me::text or split_part(p_path, '/', 2) <> p_to::text) then raise exception 'bad_media'; end if;
    if p_world is not null and (split_part(p_path, '/', 1) <> 'w' or split_part(p_path, '/', 2) <> p_world::text or split_part(p_path, '/', 3) <> v_me::text) then raise exception 'bad_media'; end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'chat' and o.name = p_path) then raise exception 'media_missing'; end if;
    v_body := case p_kind when 'photo' then '📷 Foto' else '🎤 Messaggio vocale' end;
    v_ms := case when p_kind = 'audio' then greatest(0, least(coalesce(p_ms, 0), 600000)) end;
  end if;
  if char_length(v_body) = 0 then raise exception 'empty_message'; end if;

  if p_to is not null then
    if p_to = v_me or not private.are_connected(v_me, p_to) then raise exception 'not_connected'; end if;
    -- Only a message of this same conversation can be quoted.
    if p_reply is not null and not exists (select 1 from public.direct_messages m where m.id = p_reply
        and ((m.sender_id = v_me and m.recipient_id = p_to) or (m.sender_id = p_to and m.recipient_id = v_me))) then raise exception 'message_not_found'; end if;
    perform private.enforce_rate_limit('direct_message', 1000, interval '1 day');
    insert into public.direct_messages (sender_id, recipient_id, body, media_path, media_kind, media_ms, reply_to, forwarded)
      values (v_me, p_to, v_body, p_path, case when p_path is not null then p_kind end, v_ms, p_reply, coalesce(p_forwarded, false)) returning id into v_id;
    insert into public.chat_reads (user_id, other_id, read_at) values (v_me, p_to, now())
      on conflict (user_id, other_id) do update set read_at = excluded.read_at;
  else
    if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
    if p_reply is not null and not exists (select 1 from public.world_messages m where m.id = p_reply and m.world_id = p_world) then raise exception 'message_not_found'; end if;
    perform private.enforce_rate_limit('world_message', 2000, interval '1 day');
    insert into public.world_messages (world_id, sender_id, body, media_path, media_kind, media_ms, reply_to, forwarded)
      values (p_world, v_me, v_body, p_path, case when p_path is not null then p_kind end, v_ms, p_reply, coalesce(p_forwarded, false)) returning id into v_id;
    insert into public.world_chat_reads (user_id, world_id, read_at) values (v_me, p_world, now())
      on conflict (user_id, world_id) do update set read_at = excluded.read_at;
  end if;
  return v_id;
end;
$$;
revoke execute on function public.send_chat(uuid, uuid, text, text, text, integer, uuid, boolean) from public, anon;
grant execute on function public.send_chat(uuid, uuid, text, text, text, integer, uuid, boolean) to authenticated;

-- ---- reactions: one per person per message -------------------------------------
create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  direct_id uuid references public.direct_messages (id) on delete cascade,
  group_id uuid references public.world_messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  constraint message_reactions_one check (num_nonnulls(direct_id, group_id) = 1),
  constraint message_reactions_emoji check (emoji in ('❤️', '👍', '😂', '😮', '😢', '🙏')),
  constraint message_reactions_direct unique (direct_id, user_id),
  constraint message_reactions_group unique (group_id, user_id)
);
create index if not exists message_reactions_user on public.message_reactions (user_id);
alter table public.message_reactions enable row level security;
-- Whoever can read the message sees its reactions (the rules of the two message tables apply).
drop policy if exists message_reactions_select on public.message_reactions;
create policy message_reactions_select on public.message_reactions for select to authenticated
  using ((direct_id is not null and exists (select 1 from public.direct_messages m where m.id = direct_id))
      or (group_id is not null and exists (select 1 from public.world_messages m where m.id = group_id)));
revoke all on public.message_reactions from anon, authenticated;
grant select on public.message_reactions to authenticated;

-- p_emoji null takes your reaction away.
create or replace function public.react_to_message(p_message uuid, p_group boolean, p_emoji text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if coalesce(p_group, false) then
    if not exists (select 1 from public.world_messages m where m.id = p_message and private.is_world_member(m.world_id)) then raise exception 'message_not_found'; end if;
  else
    -- Still friends: after a block or a removal nothing more goes through.
    if not exists (select 1 from public.direct_messages m where m.id = p_message and v_me in (m.sender_id, m.recipient_id)
        and private.are_connected(m.sender_id, m.recipient_id)) then raise exception 'message_not_found'; end if;
  end if;
  if p_emoji is null then
    delete from public.message_reactions where user_id = v_me and p_message = case when coalesce(p_group, false) then group_id else direct_id end;
    return;
  end if;
  perform private.enforce_rate_limit('message_reaction', 2000, interval '1 day');
  if coalesce(p_group, false) then
    insert into public.message_reactions (group_id, user_id, emoji) values (p_message, v_me, p_emoji)
      on conflict (group_id, user_id) do update set emoji = excluded.emoji, created_at = now();
  else
    insert into public.message_reactions (direct_id, user_id, emoji) values (p_message, v_me, p_emoji)
      on conflict (direct_id, user_id) do update set emoji = excluded.emoji, created_at = now();
  end if;
end;
$$;
revoke execute on function public.react_to_message(uuid, boolean, text) from public, anon;
grant execute on function public.react_to_message(uuid, boolean, text) to authenticated;

-- ---- report a message written in a group (App Store 1.2) ------------------------
create or replace function public.report_group_message(p_message uuid, p_reason text, p_details text, p_block boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_user uuid;
  v_snapshot text;
  v_id uuid;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if p_reason is null or p_reason not in ('spam', 'abuse', 'inappropriate', 'impersonation', 'other') then raise exception 'invalid_reason'; end if;
  perform private.enforce_rate_limit('report_content', 30, interval '1 day');
  select m.sender_id, m.body into v_user, v_snapshot from public.world_messages m where m.id = p_message and private.is_world_member(m.world_id);
  if not found then raise exception 'message_not_found'; end if;
  if v_user = v_me then raise exception 'cannot_report_self'; end if;
  insert into public.reports (reporter_id, reported_id, message_id, reason, details, snapshot)
    values (v_me, v_user, p_message, p_reason, nullif(left(btrim(coalesce(p_details, '')), 1000), ''), v_snapshot) returning id into v_id;
  if coalesce(p_block, false) then perform public.block_user(v_user); end if;
  return v_id;
end;
$$;
revoke execute on function public.report_group_message(uuid, text, text, boolean) from public, anon;
grant execute on function public.report_group_message(uuid, text, text, boolean) to authenticated;

-- ---- the rest of your chats in the export (GDPR art. 15 and 20) -------------------
-- Added next to export_my_data: messages in the groups and reactions were not in it.
create or replace function public.export_my_chats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'group_messages', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at) from public.world_messages m where m.sender_id = auth.uid()), '[]'),
    'message_reactions', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at) from public.message_reactions r where r.user_id = auth.uid()), '[]')
  );
$$;
revoke execute on function public.export_my_chats() from public, anon;
grant execute on function public.export_my_chats() to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.message_reactions;
exception when duplicate_object then null; when undefined_object then null; end $$;

notify pgrst, 'reload schema';
