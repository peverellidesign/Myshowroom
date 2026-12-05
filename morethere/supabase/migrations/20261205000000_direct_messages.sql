-- morethere — one chat per friend.
--
-- Like any chat you write freely to a friend; unlike any other chat, the same
-- conversation holds your world: the discoveries you open to each other and the
-- requests for advice between you. A message is only text, it never becomes a
-- discovery. Only the two people can read it, and only friends can write.

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint direct_messages_len check (char_length(btrim(body)) between 1 and 2000),
  constraint direct_messages_not_self check (sender_id <> recipient_id)
);
create index if not exists direct_messages_pair on public.direct_messages (sender_id, recipient_id, created_at);
create index if not exists direct_messages_to on public.direct_messages (recipient_id, created_at);

create table if not exists public.chat_reads (
  user_id uuid not null references public.profiles (id) on delete cascade,
  other_id uuid not null references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, other_id)
);

alter table public.direct_messages enable row level security;
alter table public.chat_reads enable row level security;

-- Reads: the two people. Writes only through the functions below; you may delete your own messages.
drop policy if exists direct_messages_select on public.direct_messages;
create policy direct_messages_select on public.direct_messages for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));
drop policy if exists direct_messages_delete on public.direct_messages;
create policy direct_messages_delete on public.direct_messages for delete to authenticated
  using (sender_id = (select auth.uid()));
drop policy if exists chat_reads_select on public.chat_reads;
create policy chat_reads_select on public.chat_reads for select to authenticated
  using (user_id = (select auth.uid()));
grant select, delete on public.direct_messages to authenticated;
grant select on public.chat_reads to authenticated;

create or replace function public.send_direct_message(p_to uuid, p_body text)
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
  if char_length(v_body) = 0 then raise exception 'empty_message'; end if;
  perform private.enforce_rate_limit('direct_message', 1000, interval '1 day');
  insert into public.direct_messages (sender_id, recipient_id, body) values (v_me, p_to, left(v_body, 2000)) returning id into v_id;
  insert into public.chat_reads (user_id, other_id, read_at) values (v_me, p_to, now())
    on conflict (user_id, other_id) do update set read_at = excluded.read_at;
  return v_id;
end;
$$;
revoke execute on function public.send_direct_message(uuid, text) from public, anon;
grant execute on function public.send_direct_message(uuid, text) to authenticated;

create or replace function public.mark_chat_read(p_other uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_other is null or p_other = auth.uid() then raise exception 'not_connected'; end if;
  insert into public.chat_reads (user_id, other_id, read_at) values (auth.uid(), p_other, now())
    on conflict (user_id, other_id) do update set read_at = excluded.read_at;
end;
$$;
revoke execute on function public.mark_chat_read(uuid) from public, anon;
grant execute on function public.mark_chat_read(uuid) to authenticated;

-- Messages written in a request's chat become messages between the two friends.
insert into public.direct_messages (sender_id, recipient_id, body, created_at)
select m.sender_id, case when m.sender_id = a.owner_id then r.user_id else a.owner_id end, m.body, m.created_at
from public.ask_messages m
join public.asks a on a.id = m.ask_id
join public.ask_recipients r on r.ask_id = a.id and (m.sender_id = a.owner_id or r.user_id = m.sender_id)
where not exists (select 1 from public.direct_messages d where d.sender_id = m.sender_id and d.created_at = m.created_at and d.body = m.body);

-- Your messages are part of your data export.
create or replace function public.export_my_data()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'collections', coalesce((select jsonb_agg(to_jsonb(c) order by c.position) from public.collections c where c.owner_id = auth.uid()), '[]'),
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at) from public.items i where i.owner_id = auth.uid()), '[]'),
    'thoughts_sent', coalesce((select jsonb_agg(to_jsonb(t)) from public.thoughts t where t.sender_id = auth.uid()), '[]'),
    'thoughts_received', coalesce((select jsonb_agg(to_jsonb(t)) from public.thoughts t where t.recipient_id = auth.uid()), '[]'),
    'asks', coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at) from public.asks a where a.owner_id = auth.uid()), '[]'),
    'ask_messages', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at) from public.ask_messages m where m.sender_id = auth.uid()), '[]'),
    'direct_messages', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at) from public.direct_messages m where m.sender_id = auth.uid()), '[]'),
    'worlds_owned', coalesce((select jsonb_agg(jsonb_build_object('world', to_jsonb(w),
        'items', (select coalesce(jsonb_agg(to_jsonb(wi)), '[]') from public.world_items wi where wi.world_id = w.id)))
        from public.worlds w where w.owner_id = auth.uid()), '[]'),
    'world_contributions', coalesce((select jsonb_agg(to_jsonb(wi)) from public.world_items wi where wi.added_by = auth.uid()), '[]')
  );
$$;

do $$ begin
  alter publication supabase_realtime add table public.direct_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

notify pgrst, 'reload schema';
