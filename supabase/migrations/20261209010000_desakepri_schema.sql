-- SILENTUR DESA KEPRI — skema database (prefix dk_ karena project Supabase dipakai bersama aplikasi lain)

-- ========== TABEL ==========
create table public.dk_profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    email text not null,
    full_name text not null default '',
    position text not null default 'Aparatur Desa',
    village text not null default 'Provinsi Kepulauan Riau',
    role text not null default 'user' check (role in ('user', 'admin')),
    created_at timestamptz not null default now()
);

create table public.dk_classes (
    id text primary key,
    code text not null,
    title text not null,
    level text not null default 'Dasar',
    theme text not null default 'green',
    duration text not null default '',
    description text not null default '',
    created_at timestamptz not null default now()
);

create table public.dk_materials (
    id text primary key,
    class_id text not null references public.dk_classes (id) on delete cascade,
    title text not null,
    type text not null default 'Bacaan',
    duration text not null default '',
    summary text not null default '',
    content text not null default '',
    created_at timestamptz not null default now()
);
create index dk_materials_class_id_idx on public.dk_materials (class_id);

create table public.dk_quizzes (
    id text primary key,
    class_id text not null references public.dk_classes (id) on delete cascade,
    question text not null,
    options jsonb not null default '[]'::jsonb,
    correct_index int not null default 0,
    explanation text not null default '',
    created_at timestamptz not null default now()
);
create index dk_quizzes_class_id_idx on public.dk_quizzes (class_id);

create table public.dk_announcements (
    id text primary key,
    title text not null,
    category text not null default 'Pengumuman Resmi',
    date date not null default current_date,
    author text not null default '',
    body text not null default '',
    created_at timestamptz not null default now()
);

create table public.dk_forum_posts (
    id text primary key,
    title text not null,
    category text not null default '',
    author text not null default '',
    author_id uuid default auth.uid() references auth.users (id) on delete set null,
    date date not null default current_date,
    body text not null default '',
    created_at timestamptz not null default now()
);
create index dk_forum_posts_author_id_idx on public.dk_forum_posts (author_id);

create table public.dk_forum_replies (
    id text primary key,
    post_id text not null references public.dk_forum_posts (id) on delete cascade,
    author text not null default '',
    author_id uuid default auth.uid() references auth.users (id) on delete set null,
    role text not null default 'user',
    date date not null default current_date,
    body text not null default '',
    created_at timestamptz not null default now()
);
create index dk_forum_replies_post_id_idx on public.dk_forum_replies (post_id);
create index dk_forum_replies_author_id_idx on public.dk_forum_replies (author_id);

create table public.dk_progress (
    user_id uuid primary key references auth.users (id) on delete cascade,
    enrolled_class_ids text[] not null default '{}',
    completed_material_ids text[] not null default '{}',
    quiz_results jsonb not null default '{}'::jsonb,
    history jsonb not null default '[]'::jsonb,
    updated_at timestamptz not null default now()
);

-- ========== HELPER ADMIN (schema privat, tidak diekspos Data API) ==========
create schema if not exists dk_private;
grant usage on schema dk_private to authenticated;

create or replace function dk_private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.dk_profiles
        where id = (select auth.uid()) and role = 'admin'
    );
$$;
revoke all on function dk_private.is_admin() from public;
grant execute on function dk_private.is_admin() to authenticated;

-- Admin menghapus akun peserta (hanya akun yang punya profil SILENTUR & bukan admin)
create or replace function public.dk_admin_delete_user(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not dk_private.is_admin() then
        raise exception 'Hanya admin yang boleh menghapus pengguna';
    end if;
    if not exists (select 1 from public.dk_profiles where id = target and role = 'user') then
        raise exception 'Pengguna tidak ditemukan';
    end if;
    delete from auth.users where id = target;
end;
$$;
revoke all on function public.dk_admin_delete_user(uuid) from public, anon;
grant execute on function public.dk_admin_delete_user(uuid) to authenticated;

-- ========== RLS ==========
alter table public.dk_profiles enable row level security;
alter table public.dk_classes enable row level security;
alter table public.dk_materials enable row level security;
alter table public.dk_quizzes enable row level security;
alter table public.dk_announcements enable row level security;
alter table public.dk_forum_posts enable row level security;
alter table public.dk_forum_replies enable row level security;
alter table public.dk_progress enable row level security;

-- Profil: user lihat/ubah miliknya, admin lihat semua. Kolom role tidak bisa diubah user (lihat GRANT kolom).
create policy "dk_profiles_select" on public.dk_profiles for select to authenticated
    using ((select auth.uid()) = id or (select dk_private.is_admin()));
create policy "dk_profiles_insert_own" on public.dk_profiles for insert to authenticated
    with check ((select auth.uid()) = id and role = 'user');
create policy "dk_profiles_update_own" on public.dk_profiles for update to authenticated
    using ((select auth.uid()) = id)
    with check ((select auth.uid()) = id);

-- Konten belajar: semua user login boleh baca, hanya admin boleh tulis
do $$
declare t text;
begin
    foreach t in array array['dk_classes', 'dk_materials', 'dk_quizzes', 'dk_announcements'] loop
        execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_select', t);
        execute format('create policy %I on public.%I for insert to authenticated with check ((select dk_private.is_admin()))', t || '_admin_insert', t);
        execute format('create policy %I on public.%I for update to authenticated using ((select dk_private.is_admin())) with check ((select dk_private.is_admin()))', t || '_admin_update', t);
        execute format('create policy %I on public.%I for delete to authenticated using ((select dk_private.is_admin()))', t || '_admin_delete', t);
    end loop;
end $$;

-- Forum: semua user login boleh baca & menulis atas namanya sendiri; penulis/admin boleh ubah/hapus
do $$
declare t text;
begin
    foreach t in array array['dk_forum_posts', 'dk_forum_replies'] loop
        execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_select', t);
        execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = author_id)', t || '_insert_own', t);
        execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = author_id or (select dk_private.is_admin())) with check ((select auth.uid()) = author_id or (select dk_private.is_admin()))', t || '_update', t);
        execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = author_id or (select dk_private.is_admin()))', t || '_delete', t);
    end loop;
end $$;

-- Progres: hanya pemilik (admin boleh baca)
create policy "dk_progress_select" on public.dk_progress for select to authenticated
    using ((select auth.uid()) = user_id or (select dk_private.is_admin()));
create policy "dk_progress_insert_own" on public.dk_progress for insert to authenticated
    with check ((select auth.uid()) = user_id);
create policy "dk_progress_update_own" on public.dk_progress for update to authenticated
    using ((select auth.uid()) = user_id)
    with check ((select auth.uid()) = user_id);

-- ========== GRANT (Data API) — anon tidak diberi akses ==========
revoke all on public.dk_profiles, public.dk_classes, public.dk_materials, public.dk_quizzes,
    public.dk_announcements, public.dk_forum_posts, public.dk_forum_replies, public.dk_progress from anon;

grant select on public.dk_profiles to authenticated;
revoke insert, update on public.dk_profiles from authenticated;
grant insert (id, email, full_name, position, village) on public.dk_profiles to authenticated;
grant update (full_name, position, village) on public.dk_profiles to authenticated;

grant select, insert, update, delete on public.dk_classes, public.dk_materials, public.dk_quizzes,
    public.dk_announcements, public.dk_forum_posts, public.dk_forum_replies to authenticated;
grant select, insert, update on public.dk_progress to authenticated;
