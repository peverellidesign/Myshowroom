-- morethere — block a person, report a person or a message.
--
-- Blocking ends the friendship (and with it the chat, the shared collections and
-- any pending space invitation between you) and stops the person from asking to
-- connect again or using one of your invitation links. They are not told.
-- A report keeps a copy of what was reported, so it can be reviewed even if the
-- message is later deleted; only the person who reported it can read it back.

create table if not exists public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);
create index if not exists blocks_blocked on public.blocks (blocked_id);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid references public.profiles (id) on delete set null,
  message_id uuid,
  reason text not null,
  details text,
  snapshot text,
  status text not null default 'open',
  created_at timestamptz not null default now(),
  constraint reports_reason check (reason in ('spam', 'abuse', 'inappropriate', 'impersonation', 'other')),
  constraint reports_details_len check (details is null or char_length(details) <= 1000)
);
create index if not exists reports_open on public.reports (status, created_at);

alter table public.blocks enable row level security;
alter table public.reports enable row level security;

drop policy if exists blocks_select on public.blocks;
create policy blocks_select on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()));
grant select on public.blocks to authenticated;
grant select on public.reports to authenticated;

create or replace function private.is_blocked(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create or replace function public.block_user(p_other uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if p_other is null or p_other = v_me then raise exception 'cannot_block_self'; end if;
  if not exists (select 1 from public.profiles where id = p_other) then raise exception 'profile_not_found'; end if;
  perform private.enforce_rate_limit('block_user', 100, interval '1 day');
  insert into public.blocks (blocker_id, blocked_id) values (v_me, p_other) on conflict do nothing;
  delete from public.connections
    where least(requester_id, addressee_id) = least(v_me, p_other)
      and greatest(requester_id, addressee_id) = greatest(v_me, p_other);
  delete from public.world_shares
    where (owner_id = v_me and grantee_id = p_other) or (owner_id = p_other and grantee_id = v_me);
  delete from public.world_members
    where status = 'invited'
      and ((user_id = v_me and invited_by = p_other) or (user_id = p_other and invited_by = v_me));
end;
$$;
revoke execute on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;

create or replace function public.unblock_user(p_other uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.blocks where blocker_id = auth.uid() and blocked_id = p_other;
end;
$$;
revoke execute on function public.unblock_user(uuid) from public, anon;
grant execute on function public.unblock_user(uuid) to authenticated;

-- Report a person, or one message they sent you. Optionally block them at the same time.
create or replace function public.report_content(p_user uuid, p_message uuid, p_reason text, p_details text, p_block boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_snapshot text;
  v_id uuid;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if p_user is null or p_user = v_me then raise exception 'cannot_report_self'; end if;
  if p_reason is null or p_reason not in ('spam', 'abuse', 'inappropriate', 'impersonation', 'other') then raise exception 'invalid_reason'; end if;
  perform private.enforce_rate_limit('report_content', 30, interval '1 day');
  if p_message is not null then
    -- Only a message that person sent to you.
    select body into v_snapshot from public.direct_messages
      where id = p_message and sender_id = p_user and recipient_id = v_me;
    if not found then raise exception 'message_not_found'; end if;
  else
    select concat_ws(' · ', display_name, '@' || handle) into v_snapshot from public.profiles where id = p_user;
    if not found then raise exception 'profile_not_found'; end if;
  end if;
  insert into public.reports (reporter_id, reported_id, message_id, reason, details, snapshot)
    values (v_me, p_user, p_message, p_reason, nullif(left(btrim(coalesce(p_details, '')), 1000), ''), v_snapshot)
    returning id into v_id;
  if coalesce(p_block, false) then perform public.block_user(p_user); end if;
  return v_id;
end;
$$;
revoke execute on function public.report_content(uuid, uuid, text, text, boolean) from public, anon;
grant execute on function public.report_content(uuid, uuid, text, text, boolean) to authenticated;

-- A blocked pair cannot connect again: a request looks sent but goes nowhere,
-- and an invitation link from someone who blocked you (or whom you blocked) is not valid.
create or replace function public.request_connection(p_handle text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_other uuid;
  v_row public.connections;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  select id into v_other from public.profiles where handle = lower(btrim(ltrim(p_handle, '@')));
  if v_other is null then raise exception 'profile_not_found'; end if;
  if v_other = v_me then raise exception 'cannot_connect_to_self'; end if;
  if private.is_blocked(v_me, v_other) then return 'pending'; end if;

  select * into v_row from public.connections
  where least(requester_id, addressee_id) = least(v_me, v_other)
    and greatest(requester_id, addressee_id) = greatest(v_me, v_other)
  for update;

  if found then
    if v_row.status = 'accepted' then
      return 'accepted';
    elsif v_row.status = 'pending' and v_row.addressee_id = v_me then
      update public.connections set status = 'accepted', responded_at = now() where id = v_row.id;
      return 'accepted';
    elsif v_row.status = 'pending' then
      return 'pending';
    elsif v_row.requester_id = v_me and v_row.responded_at > now() - interval '30 days' then
      -- They declined recently. Do not reveal that or re-notify.
      return 'pending';
    else
      perform private.enforce_rate_limit('connection_request', 30, interval '1 day');
      update public.connections
        set requester_id = v_me, addressee_id = v_other, status = 'pending',
            created_at = now(), responded_at = null
        where id = v_row.id;
      return 'pending';
    end if;
  end if;

  perform private.enforce_rate_limit('connection_request', 30, interval '1 day');
  insert into public.connections (requester_id, addressee_id) values (v_me, v_other);
  return 'pending';
end;
$$;

create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_inv public.invitations;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  perform private.enforce_rate_limit('invitation_accept', 30, interval '1 hour');
  select * into v_inv from public.invitations
    where token_hash = sha256(convert_to(p_token, 'UTF8'))
    for update;
  if not found or v_inv.revoked_at is not null or v_inv.accepted_at is not null or v_inv.expires_at <= now() then
    raise exception 'invitation_invalid';
  end if;
  if v_inv.inviter_id = v_me then raise exception 'cannot_accept_own_invitation'; end if;
  if private.is_blocked(v_me, v_inv.inviter_id) then raise exception 'invitation_invalid'; end if;

  update public.invitations set accepted_by = v_me, accepted_at = now() where id = v_inv.id;

  insert into public.connections (requester_id, addressee_id, status, responded_at)
    values (v_inv.inviter_id, v_me, 'accepted', now())
  on conflict ((least(requester_id, addressee_id)), (greatest(requester_id, addressee_id)))
    do update set status = 'accepted', responded_at = now();
  return v_inv.inviter_id;
end;
$$;

-- The people you blocked, with their names (their profile is otherwise no longer visible to you).
create or replace function public.my_blocks()
returns table (id uuid, handle text, display_name text, blocked_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.handle, p.display_name, b.created_at
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;
revoke execute on function public.my_blocks() from public, anon;
grant execute on function public.my_blocks() to authenticated;

notify pgrst, 'reload schema';
