-- Viaggi sulla mappa: oltre alla città di arrivo, quella di partenza (facoltativa).
-- Solo nomi di città scritti da chi viaggia, mai una posizione.
alter table public.whereabouts add column if not exists from_place text
  check (from_place is null or char_length(btrim(from_place)) between 1 and 80);

create or replace function public.set_whereabouts(p_place text, p_mode text, p_starts_on date, p_from text)
returns public.whereabouts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from text := nullif(btrim(regexp_replace(coalesce(p_from, ''), '\s+', ' ', 'g')), '');
  v_row public.whereabouts;
begin
  if v_from is not null and char_length(v_from) > 80 then raise exception 'invalid_place'; end if;
  v_row := public.set_whereabouts(p_place, p_mode, p_starts_on);
  update public.whereabouts set from_place = case when p_mode = 'going' then v_from end
    where user_id = auth.uid() returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.set_whereabouts(text, text, date, text) from public, anon;
grant execute on function public.set_whereabouts(text, text, date, text) to authenticated;
