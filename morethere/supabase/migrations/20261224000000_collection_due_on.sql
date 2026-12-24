-- A collection can have a day it is for (a wedding, a move, a trip): the shelf counts down to it.
alter table public.collections add column if not exists due_on date;
