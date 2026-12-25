-- «Trova i tuoi amici»: friends from your address book and friends of your friends.
--
-- Privacy:
-- - The address book never leaves the phone in clear: the app sends SHA-256 fingerprints of normalized
--   emails and phone numbers (src/lib/contacts.js). They are compared and forgotten: never stored.
-- - Your own phone number is optional and stored only as its fingerprint, so that friends who have you
--   in their address book can find you. Nobody can read it back.
-- - Results show only what search_people already shows: name, username and how you relate.
-- Additive only.

create table if not exists private.phone_keys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  key_hash text not null,
  updated_at timestamptz not null default now(),
  constraint phone_keys_hash_format check (key_hash ~ '^[0-9a-f]{64}$')
);
create index if not exists phone_keys_hash_idx on private.phone_keys (key_hash);
alter table private.phone_keys enable row level security;

-- Your phone's fingerprint: set it, replace it, or remove it (empty).
create or replace function public.set_phone_key(p_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if coalesce(p_hash, '') = '' then
    delete from private.phone_keys where user_id = auth.uid();
    return;
  end if;
  if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'bad_hash'; end if;
  insert into private.phone_keys (user_id, key_hash) values (auth.uid(), p_hash)
  on conflict (user_id) do update set key_hash = excluded.key_hash, updated_at = now();
end;
$$;

create or replace function public.has_phone_key()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.phone_keys where user_id = auth.uid());
$$;

-- People whose email or phone fingerprint is among the ones you send (at most 3000), without you.
create or replace function public.match_contacts(p_hashes text[])
returns table (id uuid, handle text, display_name text, relation text, matched text, key_hash text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if coalesce(array_length(p_hashes, 1), 0) = 0 then return; end if;
  if array_length(p_hashes, 1) > 3000 then raise exception 'too_many'; end if;
  return query
    with h as (
      select distinct x from unnest(p_hashes) as x where x ~ '^[0-9a-f]{64}$'
    ), hits as (
      select u.id as uid, 'email'::text as how, h.x as hx
        from auth.users u
        join h on h.x = encode(sha256(convert_to(lower(btrim(u.email)), 'UTF8')), 'hex')
      union
      select k.user_id, 'phone'::text, h.x from private.phone_keys k join h on h.x = k.key_hash
    ), one as (
      select distinct on (uid) uid, how, hx from hits order by uid, how
    )
    select p.id, p.handle, p.display_name,
      case
        when c.status = 'accepted' then 'friend'
        when c.status = 'pending' and c.requester_id = v_me then 'sent'
        when c.status = 'pending' then 'received'
        else 'none'
      end,
      one.how, one.hx
    from one
    join public.profiles p on p.id = one.uid
    left join public.connections c
      on least(c.requester_id, c.addressee_id) = least(v_me, p.id)
     and greatest(c.requester_id, c.addressee_id) = greatest(v_me, p.id)
     and c.status in ('pending', 'accepted')
    where p.id <> v_me
    order by p.display_name, p.handle
    limit 200;
end;
$$;

-- Friends of your friends you are not connected with yet, most friends in common first (at most 12).
create or replace function public.suggest_people()
returns table (id uuid, handle text, display_name text, relation text, mutual int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  return query
    with mine as (
      select case when c.requester_id = v_me then c.addressee_id else c.requester_id end as fid
        from public.connections c
       where c.status = 'accepted' and v_me in (c.requester_id, c.addressee_id)
    ), theirs as (
      select case when c.requester_id = m.fid then c.addressee_id else c.requester_id end as pid
        from mine m
        join public.connections c on c.status = 'accepted' and m.fid in (c.requester_id, c.addressee_id)
    ), counted as (
      select t.pid, count(*)::int as n from theirs t
       where t.pid <> v_me and t.pid not in (select fid from mine)
       group by t.pid
    )
    select p.id, p.handle, p.display_name,
      case
        when c.status = 'pending' and c.requester_id = v_me then 'sent'
        when c.status = 'pending' then 'received'
        else 'none'
      end,
      counted.n
    from counted
    join public.profiles p on p.id = counted.pid
    left join public.connections c
      on least(c.requester_id, c.addressee_id) = least(v_me, p.id)
     and greatest(c.requester_id, c.addressee_id) = greatest(v_me, p.id)
     and c.status = 'pending'
    order by counted.n desc, p.display_name
    limit 12;
end;
$$;

revoke all on function public.set_phone_key(text) from public, anon;
revoke all on function public.has_phone_key() from public, anon;
revoke all on function public.match_contacts(text[]) from public, anon;
revoke all on function public.suggest_people() from public, anon;
grant execute on function public.set_phone_key(text) to authenticated;
grant execute on function public.has_phone_key() to authenticated;
grant execute on function public.match_contacts(text[]) to authenticated;
grant execute on function public.suggest_people() to authenticated;
