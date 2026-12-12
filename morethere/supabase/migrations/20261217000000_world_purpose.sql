-- A shared space is for leisure with friends or for work.
alter table public.worlds add column if not exists purpose text not null default 'svago';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'worlds_purpose_check') then
    alter table public.worlds add constraint worlds_purpose_check check (purpose in ('svago', 'lavoro'));
  end if;
end $$;
grant update (purpose) on public.worlds to authenticated;
notify pgrst, 'reload schema';
