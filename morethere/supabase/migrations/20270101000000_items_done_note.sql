-- «Provato», in a few words: what whoever tried it would tell a friend («prendi la cotoletta»).
-- It lives on the discovery, so it is read by exactly who can already see that discovery, and goes with it.
alter table public.items add column if not exists done_note text not null default '' constraint items_done_note_len check (char_length(done_note) <= 140);
notify pgrst, 'reload schema';
