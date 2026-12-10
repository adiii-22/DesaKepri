-- Tambah kolom PDF sertifikat pada dk_certificate_settings & bucket Storage dk-certificates

alter table public.dk_certificate_settings
    add column if not exists certificate_pdf_url text not null default '',
    add column if not exists certificate_pdf_name text not null default '';

-- Bucket Storage khusus PDF sertifikat (maksimal 10 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'dk-certificates',
    'dk-certificates',
    true,
    10485760,
    array['application/pdf']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "dk_certificates_select" on storage.objects;
create policy "dk_certificates_select" on storage.objects
    for select to public
    using (bucket_id = 'dk-certificates');

drop policy if exists "dk_certificates_admin_insert" on storage.objects;
create policy "dk_certificates_admin_insert" on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'dk-certificates'
        and (select dk_private.is_admin())
    );

drop policy if exists "dk_certificates_admin_update" on storage.objects;
create policy "dk_certificates_admin_update" on storage.objects
    for update to authenticated
    using (
        bucket_id = 'dk-certificates'
        and (select dk_private.is_admin())
    )
    with check (
        bucket_id = 'dk-certificates'
        and (select dk_private.is_admin())
    );

drop policy if exists "dk_certificates_admin_delete" on storage.objects;
create policy "dk_certificates_admin_delete" on storage.objects
    for delete to authenticated
    using (
        bucket_id = 'dk-certificates'
        and (select dk_private.is_admin())
    );
