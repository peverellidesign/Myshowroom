-- morethere: «Ricordamelo» on a discovery. A table of its own, so a friend who sees the discovery never sees the reminder.
create extension if not exists pg_cron;

create table if not exists public.reminders (
  item_id uuid primary key references public.items (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  remind_at timestamptz not null,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists reminders_due on public.reminders (remind_at) where sent_at is null;
create index if not exists reminders_owner on public.reminders (owner_id);
alter table public.reminders enable row level security;
revoke all on public.reminders from public, anon, authenticated;
grant select, delete on public.reminders to authenticated;
drop policy if exists reminders_own_select on public.reminders;
create policy reminders_own_select on public.reminders for select to authenticated using (owner_id = (select auth.uid()));
drop policy if exists reminders_own_delete on public.reminders;
create policy reminders_own_delete on public.reminders for delete to authenticated using (owner_id = (select auth.uid()));

create or replace function public.set_reminder(p_item uuid, p_at timestamptz)
returns public.reminders
language plpgsql
security definer
set search_path = ''
as $$
declare v_me uuid := auth.uid(); v_row public.reminders;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.items i where i.id = p_item and i.owner_id = v_me) then raise exception 'not_owner'; end if;
  if p_at is null or p_at < now() - interval '1 minute' or p_at > now() + interval '3 years' then raise exception 'invalid_date'; end if;
  insert into public.reminders (item_id, owner_id, remind_at) values (p_item, v_me, p_at)
    on conflict (item_id) do update set remind_at = excluded.remind_at, sent_at = null, created_at = now()
    returning * into v_row;
  return v_row;
end;
$$;
revoke all on function public.set_reminder(uuid, timestamptz) from public, anon;
grant execute on function public.set_reminder(uuid, timestamptz) to authenticated;

create or replace function private.send_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare r record; v_n integer := 0;
begin
  for r in update public.reminders d set sent_at = now() from public.items i
    where d.item_id = i.id and d.sent_at is null and d.remind_at <= now() returning d.item_id, d.owner_id, i.title loop
    perform private.push(r.owner_id, 'reminders', 'Te lo ricordo', left(r.title, 120), 'scoperta:' || r.item_id, 'remind:' || r.item_id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;
revoke all on function private.send_reminders() from public, anon, authenticated;
select cron.schedule('morethere-reminders', '*/5 * * * *', 'select private.send_reminders()');
notify pgrst, 'reload schema';
