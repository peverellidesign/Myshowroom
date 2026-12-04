-- morethere — Consigli is a chat: plain messages next to the discoveries.
--
-- A request is a conversation between its owner and the friends asked. Besides
-- the discoveries they open to each other (thoughts linked to the request), any
-- of them can write a plain message ("Ciao!", "Quando parti?"): it stays a
-- message, it never becomes a discovery. Only the people in the conversation
-- can read it. Each person's "read up to" marks what is new for them.

create table if not exists public.ask_messages (
  id uuid primary key default gen_random_uuid(),
  ask_id uuid not null references public.asks (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint ask_messages_len check (char_length(btrim(body)) between 1 and 1000)
);
create index if not exists ask_messages_ask on public.ask_messages (ask_id, created_at);

create table if not exists public.ask_reads (
  ask_id uuid not null references public.asks (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (ask_id, user_id)
);

alter table public.ask_messages enable row level security;
alter table public.ask_reads enable row level security;

create or replace function private.in_ask(p_ask uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.asks a where a.id = p_ask and a.owner_id = (select auth.uid()))
      or exists (select 1 from public.ask_recipients r where r.ask_id = p_ask and r.user_id = (select auth.uid()));
$$;
revoke execute on function private.in_ask(uuid) from public, anon;
grant execute on function private.in_ask(uuid) to authenticated;

-- Reads: the people in the conversation. Writes only through the functions below;
-- you may delete your own messages.
drop policy if exists ask_messages_select on public.ask_messages;
create policy ask_messages_select on public.ask_messages for select to authenticated
  using (private.in_ask(ask_id));
drop policy if exists ask_messages_delete on public.ask_messages;
create policy ask_messages_delete on public.ask_messages for delete to authenticated
  using (sender_id = (select auth.uid()));
drop policy if exists ask_reads_select on public.ask_reads;
create policy ask_reads_select on public.ask_reads for select to authenticated
  using (user_id = (select auth.uid()));
grant select, delete on public.ask_messages to authenticated;
grant select on public.ask_reads to authenticated;

create or replace function public.send_ask_message(p_ask uuid, p_body text)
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
  if not private.in_ask(p_ask) then raise exception 'ask_not_found'; end if;
  if char_length(v_body) = 0 then raise exception 'empty_message'; end if;
  perform private.enforce_rate_limit('ask_message', 500, interval '1 day');
  insert into public.ask_messages (ask_id, sender_id, body) values (p_ask, v_me, left(v_body, 1000)) returning id into v_id;
  insert into public.ask_reads (ask_id, user_id, read_at) values (p_ask, v_me, now())
    on conflict (ask_id, user_id) do update set read_at = excluded.read_at;
  return v_id;
end;
$$;
revoke execute on function public.send_ask_message(uuid, text) from public, anon;
grant execute on function public.send_ask_message(uuid, text) to authenticated;

create or replace function public.mark_ask_read(p_ask uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.in_ask(p_ask) then raise exception 'ask_not_found'; end if;
  insert into public.ask_reads (ask_id, user_id, read_at) values (p_ask, auth.uid(), now())
    on conflict (ask_id, user_id) do update set read_at = excluded.read_at;
end;
$$;
revoke execute on function public.mark_ask_read(uuid) from public, anon;
grant execute on function public.mark_ask_read(uuid) to authenticated;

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
    'worlds_owned', coalesce((select jsonb_agg(jsonb_build_object('world', to_jsonb(w),
        'items', (select coalesce(jsonb_agg(to_jsonb(wi)), '[]') from public.world_items wi where wi.world_id = w.id)))
        from public.worlds w where w.owner_id = auth.uid()), '[]'),
    'world_contributions', coalesce((select jsonb_agg(to_jsonb(wi)) from public.world_items wi where wi.added_by = auth.uid()), '[]')
  );
$$;

do $$ begin
  alter publication supabase_realtime add table public.ask_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;

notify pgrst, 'reload schema';
