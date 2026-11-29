-- Sign-up asks for first name, last name, gender and a username the person chooses.
alter table public.profiles add column if not exists first_name text not null default '';
alter table public.profiles add column if not exists last_name text not null default '';
alter table public.profiles add column if not exists gender text not null default '';
do $$ begin
  alter table public.profiles add constraint profiles_first_name_len check (char_length(first_name) <= 40);
  alter table public.profiles add constraint profiles_last_name_len check (char_length(last_name) <= 40);
  alter table public.profiles add constraint profiles_gender check (gender in ('', 'donna', 'uomo', 'altro'));
exception when duplicate_object then null; end $$;

-- People can edit their own name parts and gender (row access stays owner-only by RLS).
grant update (first_name, last_name, gender) on public.profiles to authenticated;

-- Is a username free? (Before signing up, so anyone may ask; usernames are not secret.)
create or replace function public.handle_available(p_handle text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(btrim(ltrim(coalesce(p_handle, ''), '@'))) ~ '^[a-z0-9_.]{3,30}$'
     and not exists (select 1 from public.profiles where handle = lower(btrim(ltrim(p_handle, '@'))));
$$;
revoke all on function public.handle_available(text) from public;
grant execute on function public.handle_available(text) to anon, authenticated;

-- New account: the chosen username when it is valid and free (otherwise one made from the
-- name, never failing the sign-up), and the name in its parts.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_first text := left(btrim(coalesce(v_meta ->> 'first_name', '')), 40);
  v_last text := left(btrim(coalesce(v_meta ->> 'last_name', '')), 40);
  v_gender text := lower(btrim(coalesce(v_meta ->> 'gender', '')));
  v_wanted text := lower(btrim(ltrim(coalesce(v_meta ->> 'handle', ''), '@')));
  v_base text;
  v_handle text;
  v_name text;
begin
  if v_gender not in ('donna', 'uomo', 'altro') then v_gender := ''; end if;

  if v_wanted ~ '^[a-z0-9_.]{3,30}$' and not exists (select 1 from public.profiles where handle = v_wanted) then
    v_handle := v_wanted;
  else
    v_base := case when v_wanted ~ '^[a-z0-9_.]{3,30}$' then left(v_wanted, 22)
      else regexp_replace(lower(split_part(coalesce(new.email, ''), '@', 1)), '[^a-z0-9_.]', '', 'g') end;
    if char_length(v_base) < 3 then v_base := v_base || 'friend'; end if;
    v_base := left(v_base, 22);
    v_handle := v_base;
    while exists (select 1 from public.profiles where handle = v_handle) loop
      v_handle := v_base || '_' || substr(md5(random()::text), 1, 5);
    end loop;
  end if;

  v_name := btrim(v_first || ' ' || v_last);
  if v_name = '' then v_name := btrim(coalesce(v_meta ->> 'display_name', '')); end if;
  if v_name = '' then v_name := initcap(split_part(coalesce(new.email, 'friend'), '@', 1)); end if;
  v_name := left(v_name, 60);

  insert into public.profiles (id, handle, display_name, first_name, last_name, gender)
    values (new.id, v_handle, v_name, v_first, v_last, v_gender);
  insert into public.collections (owner_id, name, position) values
    (new.id, 'Idee', 0), (new.id, 'Viaggi', 1), (new.id, 'Posti da provare', 2);
  return new;
end;
$$;
