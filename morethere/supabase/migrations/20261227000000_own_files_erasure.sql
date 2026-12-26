-- Erasure (GDPR art. 17, App Store 5.1.1(v)): deleting the account must also remove the photos, voice
-- notes and files the person uploaded, also in spaces they have since left. Additive only.

-- The names of the caller's own uploads. Storage objects are removed through the storage API.
create or replace function public.my_uploads()
returns table (bucket text, path text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.bucket_id, o.name
  from storage.objects o
  where auth.uid() is not null
    and ((o.bucket_id in ('media', 'files', 'chat') and (storage.foldername(o.name))[1] = auth.uid()::text)
      or (o.bucket_id = 'chat' and (storage.foldername(o.name))[1] = 'w' and (storage.foldername(o.name))[3] = auth.uid()::text))
  order by o.bucket_id, o.name
  limit 1000;
$$;
revoke execute on function public.my_uploads() from public, anon;
grant execute on function public.my_uploads() to authenticated;

-- Removing a file needs to see it: your own uploads stay visible to you after you leave a space.
drop policy if exists chat_world_select_own on storage.objects;
create policy chat_world_select_own on storage.objects for select to authenticated
  using (bucket_id = 'chat' and (storage.foldername(name))[1] = 'w' and (storage.foldername(name))[3] = (select auth.uid())::text);
