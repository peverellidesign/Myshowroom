-- morethere: notifications on the phone with the app closed (Web Push).
-- The database tells our server as soon as something happens; the server sends it, encrypted, to the phones of the
-- person. They say who and what kind of thing («Marco», «Ti ha scritto»): never the words of a message.
-- Needs two secrets in Vault, push_url and push_secret; without them nothing is sent and everything else works as before.
create extension if not exists pg_net with schema extensions;

create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  mute text[] not null default '{}',
  created_at timestamptz not null default now(),
  -- Only the real push services: our server must never be sent to call any other address.
  constraint push_endpoint_known check (char_length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  constraint push_keys_len check (char_length(p256dh) between 80 and 100 and char_length(auth) between 20 and 32),
  constraint push_mute_known check (mute <@ array['chat', 'friends', 'spaces'])
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id, created_at desc);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select on public.push_subscriptions to authenticated;
drop policy if exists push_own_select on public.push_subscriptions;
create policy push_own_select on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));

-- This phone, for whoever is signed in on it now. At most ten phones each.
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_mute text[] default '{}')
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  perform private.enforce_rate_limit('push_save', 60, interval '1 day');
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, mute) values (p_endpoint, v_me, p_p256dh, p_auth, coalesce(p_mute, '{}'))
    on conflict (endpoint) do update set user_id = v_me, p256dh = excluded.p256dh, auth = excluded.auth, mute = excluded.mute;
  delete from public.push_subscriptions s where s.user_id = v_me and s.endpoint not in
    (select k.endpoint from public.push_subscriptions k where k.user_id = v_me order by k.created_at desc limit 10) and s.endpoint <> p_endpoint;
  return true;
end;
$$;
create or replace function public.drop_push(p_endpoint text)
returns boolean
language sql
security definer
set search_path = ''
as $$ delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid(); select true; $$;

create or replace function private.push_setting(p_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$ select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1 $$;

-- Phones that no longer answer: our server says which, and proves who it is.
create or replace function public.push_gone(p_secret text, p_endpoints text[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_n integer;
begin
  if p_secret is null or p_secret is distinct from private.push_setting('push_secret') then raise exception 'not_allowed'; end if;
  delete from public.push_subscriptions where endpoint = any (p_endpoints);
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- Never stops what caused it: if anything goes wrong the message is saved all the same.
create or replace function private.push(p_user uuid, p_kind text, p_title text, p_body text, p_go text, p_tag text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_to jsonb; v_url text; v_secret text;
begin
  select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)) into v_to
    from public.push_subscriptions s where s.user_id = p_user and not (p_kind = any (s.mute));
  if v_to is null then return; end if;
  v_url := private.push_setting('push_url'); v_secret := private.push_setting('push_secret');
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(url := v_url,
    body := jsonb_build_object('to', v_to, 'title', left(p_title, 80), 'body', left(p_body, 160), 'go', p_go, 'tag', p_tag),
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret), timeout_milliseconds := 10000);
exception when others then raise warning 'push: %', sqlerrm;
end;
$$;

create or replace function private.short_name(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$ select coalesce(nullif(p.first_name, ''), nullif(split_part(p.display_name, ' ', 1), ''), 'Un amico') from public.profiles p where p.id = p_user $$;

create or replace function private.push_on_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.push(new.recipient_id, 'chat', private.short_name(new.sender_id),
    case new.media_kind when 'photo' then 'Ti ha mandato ' || case when new.video_path is null then 'una foto' else 'un video' end when 'audio' then 'Ti ha mandato un vocale' else 'Ti ha scritto' end,
    'chat:' || new.sender_id, 'chat:' || new.sender_id);
  return null;
exception when others then return null;
end $$;

-- Several discoveries sent together are one notification, with how many they are (the app sends them one at a time).
create or replace function private.push_on_thoughts() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select a.recipient_id, a.sender_id, bool_or(a.ask_id is not null) as answer,
      (select count(*) from public.thoughts t where t.recipient_id = a.recipient_id and t.sender_id = a.sender_id and t.read_at is null and t.created_at > now() - interval '2 minutes') as n
    from added a group by a.recipient_id, a.sender_id loop
    perform private.push(r.recipient_id, 'chat', private.short_name(r.sender_id),
      case when r.answer then 'Ha risposto al tuo consiglio' when r.n > 1 then 'Ti ha mandato ' || r.n || ' scoperte' else 'Ti ha mandato una scoperta' end,
      'chat:' || r.sender_id, 'sent:' || r.sender_id);
  end loop;
  return null;
exception when others then return null;
end $$;

create or replace function private.push_on_ask() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.push(new.user_id, 'chat', private.short_name(new.owner_id), 'Ti chiede un consiglio', 'chat:' || new.owner_id, 'chat:' || new.owner_id);
  return null;
exception when others then return null;
end $$;

create or replace function private.push_on_connection() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending') then
    perform private.push(new.addressee_id, 'friends', private.short_name(new.requester_id), 'Ti chiede l’amicizia', 'notifiche', 'friend:' || new.requester_id);
  elsif new.status = 'accepted' and tg_op = 'UPDATE' and old.status = 'pending' then
    perform private.push(new.requester_id, 'friends', private.short_name(new.addressee_id), 'Ora siete amici', 'amico:' || new.addressee_id, 'friend:' || new.addressee_id);
  end if;
  return null;
exception when others then return null;
end $$;

-- Said once: going to the same place again, or only changing the day, is not news.
create or replace function private.push_on_where() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; v_name text; v_city text := btrim(split_part(new.place, ',', 1));
begin
  if tg_op = 'UPDATE' and lower(old.place) = lower(new.place) and old.mode = new.mode then return null; end if;
  v_name := private.short_name(new.user_id);
  for r in select case when c.requester_id = new.user_id then c.addressee_id else c.requester_id end as friend from public.connections c
    where c.status = 'accepted' and new.user_id in (c.requester_id, c.addressee_id) limit 500 loop
    if not private.is_blocked(new.user_id, r.friend) then
      perform private.push(r.friend, 'friends', v_name || case when new.mode = 'going' then ' va a ' else ' è a ' end || v_city, 'Hai un posto da consigliare?', 'mappa:' || v_city, 'where:' || new.user_id);
    end if;
  end loop;
  return null;
exception when others then return null;
end $$;

create or replace function private.push_on_invite() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if new.status <> 'invited' or (tg_op = 'UPDATE' and old.status = 'invited') then return null; end if;
  select w.name into v_name from public.worlds w where w.id = new.world_id;
  perform private.push(new.user_id, 'spaces', coalesce(private.short_name(new.invited_by), 'Un invito'), 'Ti invita in «' || v_name || '»', 'notifiche', 'space:' || new.world_id);
  return null;
exception when others then return null;
end $$;

create or replace function private.push_on_space_message() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record; v_name text; v_who text := private.short_name(new.sender_id);
begin
  select w.name into v_name from public.worlds w where w.id = new.world_id;
  for r in select m.user_id from public.world_members m where m.world_id = new.world_id and m.status = 'active' and m.user_id <> new.sender_id limit 200 loop
    if not private.is_blocked(new.sender_id, r.user_id) then
      perform private.push(r.user_id, 'spaces', v_name, v_who || ' ha scritto', 'spazio:' || new.world_id, 'space:' || new.world_id);
    end if;
  end loop;
  return null;
exception when others then return null;
end $$;

drop trigger if exists push_message on public.direct_messages;
create trigger push_message after insert on public.direct_messages for each row execute function private.push_on_message();
drop trigger if exists push_thoughts on public.thoughts;
create trigger push_thoughts after insert on public.thoughts referencing new table as added for each statement execute function private.push_on_thoughts();
drop trigger if exists push_ask on public.ask_recipients;
create trigger push_ask after insert on public.ask_recipients for each row execute function private.push_on_ask();
drop trigger if exists push_connection on public.connections;
create trigger push_connection after insert or update on public.connections for each row execute function private.push_on_connection();
drop trigger if exists push_where on public.whereabouts;
create trigger push_where after insert or update on public.whereabouts for each row execute function private.push_on_where();
drop trigger if exists push_invite on public.world_members;
create trigger push_invite after insert or update on public.world_members for each row execute function private.push_on_invite();
drop trigger if exists push_space_message on public.world_messages;
create trigger push_space_message after insert on public.world_messages for each row execute function private.push_on_space_message();

revoke all on function public.save_push(text, text, text, text[]), public.drop_push(text), public.push_gone(text, text[]) from public, anon, authenticated;
grant execute on function public.save_push(text, text, text, text[]), public.drop_push(text) to authenticated;
grant execute on function public.push_gone(text, text[]) to anon;
revoke all on function private.push(uuid, text, text, text, text, text), private.push_setting(text), private.short_name(uuid) from public, anon, authenticated;
notify pgrst, 'reload schema';
