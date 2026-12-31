-- The town a saved place is in, when you say it on the map: «Varenna, Lecco». It keeps apart two towns with the same
-- name and puts on the map the ones no list knows. A public name, never where a person is; read by exactly who can
-- already see the discovery.
alter table public.items add column if not exists spot_town text not null default '' constraint items_spot_town_len check (char_length(spot_town) <= 120);
notify pgrst, 'reload schema';
