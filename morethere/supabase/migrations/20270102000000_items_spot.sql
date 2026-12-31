-- Where a saved place is: the point and the address of a public place, found by its name or chosen by its owner.
-- Never where a person is. It lives on the discovery: read by exactly who can already see it.
alter table public.items add column if not exists spot_lat double precision;
alter table public.items add column if not exists spot_lng double precision;
alter table public.items add column if not exists spot_address text not null default '' constraint items_spot_address_len check (char_length(spot_address) <= 160);
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'items_spot_point') then
    alter table public.items add constraint items_spot_point check ((spot_lat is null and spot_lng is null) or (spot_lat is not null and spot_lng is not null and spot_lat between -90 and 90 and spot_lng between -180 and 180));
  end if;
end $$;
notify pgrst, 'reload schema';
