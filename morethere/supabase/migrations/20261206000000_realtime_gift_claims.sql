-- Gift bookings arrive live too (RLS still decides who receives them: never the wish's owner).
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gift_claims') then
    alter publication supabase_realtime add table public.gift_claims;
  end if;
end $$;
