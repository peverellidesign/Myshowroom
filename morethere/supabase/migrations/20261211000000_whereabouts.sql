-- Dove sei, o dove stai andando: a city your friends can see in the chats,
-- so they know they can suggest places there. Only the city name, never the
-- position; it expires by itself (a day after "here", after the trip for "going").

create table if not exists public.whereabouts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  place text not null check (char_length(btrim(place)) between 1 and 80),
  mode text not null check (mode in ('here', 'going')),
  starts_on date,
  expires_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.whereabouts enable row level security;

-- You see your own, and your friends' while they are valid. No direct writes.
create policy whereabouts_select on public.whereabouts for select to authenticated
  using (
    expires_at > now()
    and (user_id = (select auth.uid()) or private.are_connected((select auth.uid()), user_id))
  );

revoke all on public.whereabouts from anon, authenticated;
grant select on public.whereabouts to authenticated;

create or replace function public.set_whereabouts(p_place text, p_mode text, p_starts_on date default null)
returns public.whereabouts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_place text := btrim(regexp_replace(coalesce(p_place, ''), '\s+', ' ', 'g'));
  v_expires timestamptz;
  v_row public.whereabouts;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  if char_length(v_place) < 1 or char_length(v_place) > 80 then raise exception 'invalid_place'; end if;
  if p_mode not in ('here', 'going') then raise exception 'invalid_mode'; end if;
  if p_starts_on is not null and (p_starts_on < current_date - 1 or p_starts_on > current_date + 365) then raise exception 'invalid_date'; end if;
  perform private.enforce_rate_limit('whereabouts', 60, interval '1 hour');
  v_expires := case
    when p_mode = 'here' then now() + interval '1 day'
    when p_starts_on is not null then (p_starts_on + 7)::timestamptz
    else now() + interval '14 days'
  end;
  insert into public.whereabouts (user_id, place, mode, starts_on, expires_at, updated_at)
  values (v_me, v_place, p_mode, case when p_mode = 'going' then p_starts_on end, v_expires, now())
  on conflict (user_id) do update
    set place = excluded.place, mode = excluded.mode, starts_on = excluded.starts_on,
        expires_at = excluded.expires_at, updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.clear_whereabouts()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.whereabouts where user_id = auth.uid();
$$;

revoke all on function public.set_whereabouts(text, text, date) from public, anon;
revoke all on function public.clear_whereabouts() from public, anon;
grant execute on function public.set_whereabouts(text, text, date) to authenticated;
grant execute on function public.clear_whereabouts() to authenticated;

notify pgrst, 'reload schema';
