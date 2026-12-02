-- Files in shared spaces: PDF, DWG (AutoCAD) and PNG, up to 50 MB, readable only by the
-- members of the space they were added to. Stored in their own private bucket.
alter table public.world_items add column if not exists file_path text;
alter table public.world_items add column if not exists file_name text;
alter table public.world_items add column if not exists file_size bigint;
alter table public.world_items add column if not exists file_kind text;
do $$ begin
  alter table public.world_items add constraint world_items_file check (
    file_path is null
    or (file_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|dwg|png)$'
        and split_part(file_path, '/', 1) = added_by::text
        and file_kind in ('pdf', 'dwg', 'png')
        and char_length(coalesce(file_name, '')) between 1 and 255
        and file_size between 1 and 52428800)
  );
exception when duplicate_object then null; end $$;
create index if not exists world_items_file on public.world_items (file_path) where file_path is not null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('files', 'files', false, 52428800, null)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- Who may read a file: the person who uploaded it, and the members of a space it is in.
create or replace function private.can_view_file(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.world_items wi
    where wi.file_path = p_path and private.is_world_member(wi.world_id)
  );
$$;
revoke execute on function private.can_view_file(text) from public, anon;
grant execute on function private.can_view_file(text) to authenticated;

drop policy if exists files_insert on storage.objects;
create policy files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text
              and lower(name) ~ '\.(pdf|dwg|png)$');
drop policy if exists files_select on storage.objects;
create policy files_select on storage.objects for select to authenticated
  using (bucket_id = 'files' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.can_view_file(name)));
drop policy if exists files_delete on storage.objects;
create policy files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);
