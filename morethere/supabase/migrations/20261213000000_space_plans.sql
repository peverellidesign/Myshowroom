-- morethere — every shared space has its own group chat and a plan.
--
-- Chat: the members of a space write to each other (text, photos, voice notes).
-- Plan: the dates of the trip, a budget, the expenses (split equally among the
-- members) and everyone's availability day by day. Only active members of the
-- space can read or write any of it; writes go through the functions below.

-- ---- group chat --------------------------------------------------------------
create table if not exists public.world_messages (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  media_path text,
  media_kind text,
  media_ms integer,
  created_at timestamptz not null default now(),
  constraint world_messages_len check (char_length(btrim(body)) between 1 and 2000),
  constraint world_messages_media check (
    media_path is null
    or (media_path ~ '^w/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|webm|m4a|ogg|mp3)$'
        and split_part(media_path, '/', 2) = world_id::text
        and split_part(media_path, '/', 3) = sender_id::text
        and media_kind in ('photo', 'audio')
        and (media_kind = 'photo') = (media_path ~ '\.jpg$')
        and (media_ms is null or media_ms between 0 and 600000)))
);
create index if not exists world_messages_world on public.world_messages (world_id, created_at);

create table if not exists public.world_chat_reads (
  user_id uuid not null references public.profiles (id) on delete cascade,
  world_id uuid not null references public.worlds (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, world_id)
);

-- ---- plan --------------------------------------------------------------------
create table if not exists public.world_plans (
  world_id uuid primary key references public.worlds (id) on delete cascade,
  budget_cents bigint,
  starts_on date,
  ends_on date,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint world_plans_budget check (budget_cents is null or budget_cents between 0 and 100000000),
  constraint world_plans_dates check (starts_on is null or ends_on is null or ends_on between starts_on and starts_on + 366)
);

create table if not exists public.world_expenses (
  id uuid primary key default gen_random_uuid(),
  world_id uuid not null references public.worlds (id) on delete cascade,
  paid_by uuid not null references public.profiles (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  amount_cents bigint not null,
  created_at timestamptz not null default now(),
  constraint world_expenses_title check (char_length(btrim(title)) between 1 and 120),
  constraint world_expenses_amount check (amount_cents between 1 and 100000000)
);
create index if not exists world_expenses_world on public.world_expenses (world_id, created_at);

create table if not exists public.world_availability (
  world_id uuid not null references public.worlds (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  state text not null,
  updated_at timestamptz not null default now(),
  primary key (world_id, user_id, day),
  constraint world_availability_state check (state in ('yes', 'maybe', 'no'))
);

alter table public.world_messages enable row level security;
alter table public.world_chat_reads enable row level security;
alter table public.world_plans enable row level security;
alter table public.world_expenses enable row level security;
alter table public.world_availability enable row level security;

drop policy if exists world_messages_select on public.world_messages;
create policy world_messages_select on public.world_messages for select to authenticated
  using (private.is_world_member(world_id));
drop policy if exists world_messages_delete on public.world_messages;
create policy world_messages_delete on public.world_messages for delete to authenticated
  using (sender_id = (select auth.uid()) and private.is_world_member(world_id));
drop policy if exists world_chat_reads_select on public.world_chat_reads;
create policy world_chat_reads_select on public.world_chat_reads for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists world_plans_select on public.world_plans;
create policy world_plans_select on public.world_plans for select to authenticated
  using (private.is_world_member(world_id));
drop policy if exists world_expenses_select on public.world_expenses;
create policy world_expenses_select on public.world_expenses for select to authenticated
  using (private.is_world_member(world_id));
drop policy if exists world_availability_select on public.world_availability;
create policy world_availability_select on public.world_availability for select to authenticated
  using (private.is_world_member(world_id));

revoke all on public.world_messages, public.world_chat_reads, public.world_plans, public.world_expenses, public.world_availability from anon, authenticated;
grant select, delete on public.world_messages to authenticated;
grant select on public.world_chat_reads, public.world_plans, public.world_expenses, public.world_availability to authenticated;

-- ---- functions -----------------------------------------------------------------
create or replace function public.send_world_message(p_world uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_body text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if char_length(v_body) = 0 then raise exception 'empty_message'; end if;
  perform private.enforce_rate_limit('world_message', 2000, interval '1 day');
  insert into public.world_messages (world_id, sender_id, body) values (p_world, auth.uid(), left(v_body, 2000)) returning id into v_id;
  insert into public.world_chat_reads (user_id, world_id, read_at) values (auth.uid(), p_world, now())
    on conflict (user_id, world_id) do update set read_at = excluded.read_at;
  return v_id;
end; $$;

create or replace function public.send_world_media(p_world uuid, p_path text, p_kind text, p_ms integer default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if p_kind not in ('photo', 'audio') then raise exception 'bad_media'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> 'w' or split_part(p_path, '/', 2) <> p_world::text or split_part(p_path, '/', 3) <> auth.uid()::text then raise exception 'bad_media'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'chat' and o.name = p_path) then raise exception 'media_missing'; end if;
  perform private.enforce_rate_limit('world_message', 2000, interval '1 day');
  insert into public.world_messages (world_id, sender_id, body, media_path, media_kind, media_ms)
    values (p_world, auth.uid(), case p_kind when 'photo' then '📷 Foto' else '🎤 Messaggio vocale' end, p_path, p_kind,
            case when p_kind = 'audio' then greatest(0, least(coalesce(p_ms, 0), 600000)) end)
    returning id into v_id;
  insert into public.world_chat_reads (user_id, world_id, read_at) values (auth.uid(), p_world, now())
    on conflict (user_id, world_id) do update set read_at = excluded.read_at;
  return v_id;
end; $$;

create or replace function public.mark_world_chat_read(p_world uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  insert into public.world_chat_reads (user_id, world_id, read_at) values (auth.uid(), p_world, now())
    on conflict (user_id, world_id) do update set read_at = excluded.read_at;
end; $$;

create or replace function public.set_world_plan(p_world uuid, p_budget_cents bigint, p_starts_on date, p_ends_on date)
returns public.world_plans language plpgsql security definer set search_path = '' as $$
declare v public.world_plans;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if p_budget_cents is not null and (p_budget_cents < 0 or p_budget_cents > 100000000) then raise exception 'bad_budget'; end if;
  if p_starts_on is not null and p_ends_on is not null and (p_ends_on < p_starts_on or p_ends_on > p_starts_on + 366) then raise exception 'bad_dates'; end if;
  perform private.enforce_rate_limit('world_plan', 300, interval '1 hour');
  insert into public.world_plans (world_id, budget_cents, starts_on, ends_on, updated_by, updated_at)
    values (p_world, p_budget_cents, p_starts_on, p_ends_on, auth.uid(), now())
    on conflict (world_id) do update set budget_cents = excluded.budget_cents, starts_on = excluded.starts_on, ends_on = excluded.ends_on, updated_by = excluded.updated_by, updated_at = now()
    returning * into v;
  return v;
end; $$;

create or replace function public.add_world_expense(p_world uuid, p_title text, p_amount_cents bigint, p_paid_by uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_payer uuid := coalesce(p_paid_by, auth.uid());
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if not exists (select 1 from public.world_members m where m.world_id = p_world and m.user_id = v_payer and m.status = 'active') then raise exception 'not_a_member'; end if;
  if char_length(btrim(coalesce(p_title, ''))) = 0 or p_amount_cents is null or p_amount_cents < 1 or p_amount_cents > 100000000 then raise exception 'bad_expense'; end if;
  perform private.enforce_rate_limit('world_expense', 500, interval '1 day');
  insert into public.world_expenses (world_id, paid_by, created_by, title, amount_cents)
    values (p_world, v_payer, auth.uid(), left(btrim(p_title), 120), p_amount_cents) returning id into v_id;
  return v_id;
end; $$;

create or replace function public.delete_world_expense(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.world_expenses e
   where e.id = p_id and private.is_world_member(e.world_id)
     and (e.created_by = auth.uid() or e.paid_by = auth.uid() or private.world_role(e.world_id) = 'owner');
  if not found then raise exception 'not_allowed'; end if;
end; $$;

-- Mark days for yourself: 'yes', 'maybe', 'no', or null to clear them.
create or replace function public.set_world_availability(p_world uuid, p_days date[], p_state text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not private.is_world_member(p_world) then raise exception 'not_a_member'; end if;
  if p_state is not null and p_state not in ('yes', 'maybe', 'no') then raise exception 'bad_state'; end if;
  if p_days is null or cardinality(p_days) = 0 or cardinality(p_days) > 120 then raise exception 'bad_days'; end if;
  if exists (select 1 from unnest(p_days) d where d < current_date - 31 or d > current_date + 730) then raise exception 'bad_days'; end if;
  perform private.enforce_rate_limit('world_availability', 1000, interval '1 hour');
  if p_state is null then
    delete from public.world_availability a where a.world_id = p_world and a.user_id = auth.uid() and a.day = any (p_days);
  else
    insert into public.world_availability (world_id, user_id, day, state, updated_at)
      select p_world, auth.uid(), d, p_state, now() from unnest(p_days) d
      on conflict (world_id, user_id, day) do update set state = excluded.state, updated_at = now();
  end if;
end; $$;

revoke execute on function public.send_world_message(uuid, text) from public, anon;
revoke execute on function public.send_world_media(uuid, text, text, integer) from public, anon;
revoke execute on function public.mark_world_chat_read(uuid) from public, anon;
revoke execute on function public.set_world_plan(uuid, bigint, date, date) from public, anon;
revoke execute on function public.add_world_expense(uuid, text, bigint, uuid) from public, anon;
revoke execute on function public.delete_world_expense(uuid) from public, anon;
revoke execute on function public.set_world_availability(uuid, date[], text) from public, anon;
grant execute on function public.send_world_message(uuid, text) to authenticated;
grant execute on function public.send_world_media(uuid, text, text, integer) to authenticated;
grant execute on function public.mark_world_chat_read(uuid) to authenticated;
grant execute on function public.set_world_plan(uuid, bigint, date, date) to authenticated;
grant execute on function public.add_world_expense(uuid, text, bigint, uuid) to authenticated;
grant execute on function public.delete_world_expense(uuid) to authenticated;
grant execute on function public.set_world_availability(uuid, date[], text) to authenticated;

-- ---- photos and voice notes in a space's chat: chat/w/<world>/<sender>/<uuid>.<ext> ----
drop policy if exists chat_world_insert on storage.objects;
create policy chat_world_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'chat'
              and (storage.foldername(name))[1] = 'w'
              and (storage.foldername(name))[3] = (select auth.uid())::text
              and lower(name) ~ '\.(jpg|webm|m4a|ogg|mp3)$'
              and case when (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                       then private.is_world_member(((storage.foldername(name))[2])::uuid) else false end);
drop policy if exists chat_world_select on storage.objects;
create policy chat_world_select on storage.objects for select to authenticated
  using (bucket_id = 'chat'
         and (storage.foldername(name))[1] = 'w'
         and case when (storage.foldername(name))[2] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  then private.is_world_member(((storage.foldername(name))[2])::uuid) else false end);
drop policy if exists chat_world_delete on storage.objects;
create policy chat_world_delete on storage.objects for delete to authenticated
  using (bucket_id = 'chat' and (storage.foldername(name))[1] = 'w' and (storage.foldername(name))[3] = (select auth.uid())::text);

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_messages') then
      alter publication supabase_realtime add table public.world_messages; end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_plans') then
      alter publication supabase_realtime add table public.world_plans; end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_expenses') then
      alter publication supabase_realtime add table public.world_expenses; end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'world_availability') then
      alter publication supabase_realtime add table public.world_availability; end if;
  end if;
end $$;

notify pgrst, 'reload schema';
