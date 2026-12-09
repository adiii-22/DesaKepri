-- Tambah kolom avatar_url pada dk_profiles & bucket Storage dk-avatars (maksimal 1 MB)

alter table public.dk_profiles
    add column if not exists avatar_url text not null default '';

grant insert (avatar_url) on public.dk_profiles to authenticated;
grant update (avatar_url) on public.dk_profiles to authenticated;

-- Bucket Storage untuk foto profil pengguna (maksimal 1 MB = 1048576 byte)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'dk-avatars',
    'dk-avatars',
    true,
    1048576,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Kebijakan RLS Storage: publik boleh melihat foto, user login hanya boleh mengelola foldernya sendiri (<uid>/*)
drop policy if exists "dk_avatars_select" on storage.objects;
create policy "dk_avatars_select" on storage.objects
    for select to public
    using (bucket_id = 'dk-avatars');

drop policy if exists "dk_avatars_insert_own" on storage.objects;
create policy "dk_avatars_insert_own" on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'dk-avatars'
        and (storage.foldername(name))[1] = (select auth.uid()::text)
    );

drop policy if exists "dk_avatars_update_own" on storage.objects;
create policy "dk_avatars_update_own" on storage.objects
    for update to authenticated
    using (
        bucket_id = 'dk-avatars'
        and (storage.foldername(name))[1] = (select auth.uid()::text)
    )
    with check (
        bucket_id = 'dk-avatars'
        and (storage.foldername(name))[1] = (select auth.uid()::text)
    );

drop policy if exists "dk_avatars_delete_own" on storage.objects;
create policy "dk_avatars_delete_own" on storage.objects
    for delete to authenticated
    using (
        bucket_id = 'dk-avatars'
        and (storage.foldername(name))[1] = (select auth.uid()::text)
    );
