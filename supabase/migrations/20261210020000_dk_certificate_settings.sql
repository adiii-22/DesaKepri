-- Pengaturan sertifikat & tanda tangan (dikelola oleh admin)

create table if not exists public.dk_certificate_settings (
    id text primary key default 'default',
    min_score integer not null default 80 check (min_score between 0 and 100),
    header_title text not null default 'PEMERINTAH PROVINSI KEPULAUAN RIAU',
    header_sub text not null default 'DPMD DU KCAPIL PROVINSI KEPULAUAN RIAU',
    cert_title text not null default 'SERTIFIKAT KOMPETENSI',
    issue_city text not null default 'Tanjungpinang',
    signer_title text not null default 'Kepala DPMD DU KCAPIL',
    signer_name text not null default 'MISBARDI, S.Sos., M.Si',
    signature_url text not null default '',
    updated_at timestamptz not null default now()
);

alter table public.dk_certificate_settings enable row level security;

drop policy if exists "dk_cert_settings_select" on public.dk_certificate_settings;
create policy "dk_cert_settings_select" on public.dk_certificate_settings
    for select to authenticated
    using (true);

drop policy if exists "dk_cert_settings_admin_insert" on public.dk_certificate_settings;
create policy "dk_cert_settings_admin_insert" on public.dk_certificate_settings
    for insert to authenticated
    with check ((select dk_private.is_admin()));

drop policy if exists "dk_cert_settings_admin_update" on public.dk_certificate_settings;
create policy "dk_cert_settings_admin_update" on public.dk_certificate_settings
    for update to authenticated
    using ((select dk_private.is_admin()))
    with check ((select dk_private.is_admin()));

revoke all on public.dk_certificate_settings from anon;
grant select, insert, update on public.dk_certificate_settings to authenticated;

insert into public.dk_certificate_settings (id)
values ('default')
on conflict (id) do nothing;

-- Kebijakan Storage untuk tanda tangan admin di bucket dk-avatars/system/*
drop policy if exists "dk_avatars_admin_system_insert" on storage.objects;
create policy "dk_avatars_admin_system_insert" on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'dk-avatars'
        and (storage.foldername(name))[1] = 'system'
        and (select dk_private.is_admin())
    );

drop policy if exists "dk_avatars_admin_system_update" on storage.objects;
create policy "dk_avatars_admin_system_update" on storage.objects
    for update to authenticated
    using (
        bucket_id = 'dk-avatars'
        and (storage.foldername(name))[1] = 'system'
        and (select dk_private.is_admin())
    )
    with check (
        bucket_id = 'dk-avatars'
        and (storage.foldername(name))[1] = 'system'
        and (select dk_private.is_admin())
    );

drop policy if exists "dk_avatars_admin_system_delete" on storage.objects;
create policy "dk_avatars_admin_system_delete" on storage.objects
    for delete to authenticated
    using (
        bucket_id = 'dk-avatars'
        and (storage.foldername(name))[1] = 'system'
        and (select dk_private.is_admin())
    );
