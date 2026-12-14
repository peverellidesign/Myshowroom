-- «Provata»: like Pinterest's "Tried it". The owner marks a discovery as done
-- (visited, cooked, watched…); null means still to try.
alter table public.items add column if not exists done_at timestamptz;
