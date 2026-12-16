// Konfigurasi Supabase untuk SILENTUR DESA KEPRI
// Publishable key aman dipakai di browser — akses data dibatasi RLS di database.
const SUPABASE_URL = 'https://blwxetaqqscreqgeuhjs.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_1GzTw4iV3lMKvD7VmrQRmw_YA1N5tHM';

// Username singkat di form login -> email akun Supabase.
// Hak admin ditentukan kolom role di tabel dk_profiles, bukan daftar ini.
const LOGIN_ALIASES = {
    media: 'admin@gmail.com',
    admin: 'admin@gmail.com'
};
