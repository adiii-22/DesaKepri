// Konfigurasi Supabase untuk SILENTUR DESA KEPRI
// Publishable key aman dipakai di browser — akses data dibatasi RLS di database.
const SUPABASE_URL = 'https://xeyxjyfaafontcudxebo.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_bKWeA0FzZ_b1ZkaI2XCtVQ_Lr2xWb6P';

// Username singkat di form login -> email akun Supabase.
// Hak admin ditentukan kolom role di tabel dk_profiles, bukan daftar ini.
const LOGIN_ALIASES = {
    media: 'admin@gmail.com',
    admin: 'admin@gmail.com'
};
