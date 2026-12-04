-- =============================================================================
-- WORKMINT · 0008 · Storage bucket for media (images only, 5 MB max)
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880,
        array['image/jpeg','image/png','image/webp','image/avif','image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media bucket: public read" on storage.objects;
create policy "media bucket: public read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'media');

drop policy if exists "media bucket: upload" on storage.objects;
create policy "media bucket: upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.has_permission('media.upload'));

drop policy if exists "media bucket: update" on storage.objects;
create policy "media bucket: update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (public.has_permission('media.manage') or owner = auth.uid()));

drop policy if exists "media bucket: delete" on storage.objects;
create policy "media bucket: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (public.has_permission('media.manage') or owner = auth.uid()));
