// Lapisan data SILENTUR DESA KEPRI — Supabase (Auth + Postgres)
// Fungsi get* tetap sinkron: data dimuat sekali ke dbCache saat halaman dibuka (dbReady),
// lalu setiap save* memperbarui dbCache seketika dan menulis ke Supabase di latar belakang (berurutan).

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const DEFAULT_CERT_SETTINGS = {
    minScore: 80,
    headerTitle: 'PEMERINTAH PROVINSI KEPULAUAN RIAU',
    headerSub: 'DPMD DU KCAPIL PROVINSI KEPULAUAN RIAU',
    certTitle: 'SERTIFIKAT KOMPETENSI',
    issueCity: 'Tanjungpinang',
    signerTitle: 'Kepala DPMD DU KCAPIL',
    signerName: 'MISBARDI, S.Sos., M.Si',
    signatureUrl: '',
    certificatePdfUrl: '',
    certificatePdfName: ''
};

const CERT_SETTINGS_STORAGE_KEY = 'dk_certificate_settings';

const dbCache = {
    session: null,
    users: [],
    classes: [],
    materials: [],
    quizzes: [],
    announcements: [],
    forum: [],
    complaints: [],
    progress: null,
    certSettings: { ...DEFAULT_CERT_SETTINGS }
};

const clone = (v) => JSON.parse(JSON.stringify(v));

// ===== Pemetaan baris DB <-> objek aplikasi =====
const mapClass = {
    fromRow: r => ({ id: r.id, code: r.code, title: r.title, level: r.level, theme: r.theme, duration: r.duration, description: r.description }),
    toRow: c => ({ id: c.id, code: c.code, title: c.title, level: c.level, theme: c.theme, duration: c.duration, description: c.description })
};
const mapMaterial = {
    fromRow: r => ({ id: r.id, classId: r.class_id, title: r.title, type: r.type, duration: r.duration, summary: r.summary, content: r.content }),
    toRow: m => ({ id: m.id, class_id: m.classId, title: m.title, type: m.type, duration: m.duration, summary: m.summary, content: m.content })
};
const mapQuiz = {
    fromRow: r => ({ id: r.id, classId: r.class_id, question: r.question, options: r.options, correctIndex: r.correct_index, explanation: r.explanation }),
    toRow: q => ({ id: q.id, class_id: q.classId, question: q.question, options: q.options, correct_index: q.correctIndex, explanation: q.explanation || '' })
};
const mapAnnouncement = {
    fromRow: r => ({ id: r.id, title: r.title, category: r.category, date: r.date, author: r.author, body: r.body }),
    toRow: a => ({ id: a.id, title: a.title, category: a.category, date: a.date, author: a.author, body: a.body })
};
const mapPost = {
    toRow: p => ({ id: p.id, title: p.title, category: p.category, author: p.author, date: p.date, body: p.body })
};
const mapReply = {
    toRow: r => ({ id: r.id, post_id: r.postId, author: r.author, role: r.role || 'user', date: r.date, body: r.body })
};

// ===== Antrian tulis (menjaga urutan, mis. kelas dibuat sebelum materinya) =====
let writeQueue = Promise.resolve();

function enqueueWrite(label, fn) {
    writeQueue = writeQueue.then(fn).then(({ error } = {}) => {
        if (error) throw error;
    }).catch(err => {
        console.error(`[db] ${label}:`, err);
        alert(`Gagal menyimpan ke database (${label}): ${err.message || err}`);
    });
    return writeQueue;
}

// Bandingkan daftar lama vs baru berdasarkan id, kirim insert/update/delete seperlunya.
function syncList(table, oldList, newList, toRow) {
    const oldRows = new Map(oldList.map(x => [x.id, JSON.stringify(toRow(x))]));
    const newIds = new Set(newList.map(x => x.id));
    const deleted = oldList.filter(x => !newIds.has(x.id)).map(x => x.id);
    const inserted = newList.filter(x => !oldRows.has(x.id)).map(toRow);
    const updated = newList.filter(x => oldRows.has(x.id) && oldRows.get(x.id) !== JSON.stringify(toRow(x))).map(toRow);

    if (deleted.length) enqueueWrite(`hapus ${table}`, () => supabaseClient.from(table).delete().in('id', deleted));
    if (inserted.length) enqueueWrite(`tambah ${table}`, () => supabaseClient.from(table).insert(inserted));
    updated.forEach(row => enqueueWrite(`ubah ${table}`, () => supabaseClient.from(table).update(row).eq('id', row.id)));
}

// ===== Inisialisasi =====
async function fetchAll(query) {
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
}

async function ensureProfile(user) {
    const { data, error } = await supabaseClient.from('dk_profiles').select('*').eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (data) return data;

    const meta = user.user_metadata || {};
    const { data: created, error: insErr } = await supabaseClient.from('dk_profiles').insert({
        id: user.id,
        email: user.email,
        full_name: meta.full_name || ''
    }).select('*').single();
    if (insErr) throw insErr;
    return created;
}

function toSession(profile) {
    return {
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name || '',
        position: profile.position || '',
        village: profile.village || '',
        avatar_url: profile.avatar_url || '',
        role: profile.role || 'user'
    };
}

async function loadAll() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (!session) {
        dbCache.session = null;
        return null;
    }

    const profile = await ensureProfile(session.user);
    dbCache.session = toSession(profile);

    const [classes, materials, quizzes, announcements, posts, replies, progress, complaints] = await Promise.all([
        fetchAll(supabaseClient.from('dk_classes').select('*').order('created_at')),
        fetchAll(supabaseClient.from('dk_materials').select('*').order('created_at')),
        fetchAll(supabaseClient.from('dk_quizzes').select('*').order('created_at')),
        fetchAll(supabaseClient.from('dk_announcements').select('*').order('date', { ascending: false }).order('created_at', { ascending: false })),
        fetchAll(supabaseClient.from('dk_forum_posts').select('*').order('created_at', { ascending: false })),
        fetchAll(supabaseClient.from('dk_forum_replies').select('*').order('created_at')),
        fetchAll(supabaseClient.from('dk_progress').select('*').eq('user_id', session.user.id)),
        fetchAll(supabaseClient.from('dk_complaints').select('*').order('created_at', { ascending: false })).catch(() => [])
    ]);

    dbCache.classes = classes.map(mapClass.fromRow);
    dbCache.materials = materials.map(mapMaterial.fromRow);
    dbCache.quizzes = quizzes.map(mapQuiz.fromRow);
    dbCache.announcements = announcements.map(mapAnnouncement.fromRow);
    dbCache.complaints = complaints.map(c => ({
        id: c.id,
        user_id: c.user_id,
        nama: c.nama,
        jabatan: c.jabatan,
        kategori: c.kategori,
        pesan: c.pesan,
        status: c.status,
        date: c.created_at
    }));
    dbCache.forum = posts.map(p => ({
        id: p.id, title: p.title, category: p.category, author: p.author, date: p.date, body: p.body,
        replies: replies.filter(r => r.post_id === p.id).map(r => ({
            id: r.id, author: r.author, role: r.role, date: r.date, body: r.body
        }))
    }));
    dbCache.progress = progress[0] ? {
        enrolledClassIds: progress[0].enrolled_class_ids,
        completedMaterialIds: progress[0].completed_material_ids,
        quizResults: progress[0].quiz_results,
        history: progress[0].history
    } : null;

    if (isAdminSession(dbCache.session)) {
        dbCache.users = await fetchAll(supabaseClient.from('dk_profiles').select('*').eq('role', 'user').order('created_at'));
    }

    await loadCertificateSettings();

    return dbCache.session;
}

let dbInitError = null;
const dbReady = loadAll().catch(err => {
    console.error('[db] gagal memuat data:', err);
    dbInitError = err;
    return null;
});

// Jalankan fn setelah DOM siap DAN data selesai dimuat
function dbOnReady(fn) {
    const domReady = document.readyState === 'loading'
        ? new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }))
        : Promise.resolve();
    return Promise.all([dbReady, domReady]).then(([session]) => fn(session));
}

// ===== Auth =====
function getLocalSession() {
    return dbCache.session ? { ...dbCache.session } : null;
}

function isAdminSession(session) {
    return Boolean(session && session.role === 'admin');
}

function translateAuthError(error) {
    const msg = (error && error.message) || '';
    if (/invalid login credentials/i.test(msg)) return 'Email atau kata sandi salah.';
    if (/email not confirmed/i.test(msg)) return 'Email belum dikonfirmasi. Silakan cek kotak masuk email Anda.';
    if (/already registered|already exists/i.test(msg)) return 'Email sudah terdaftar. Silakan masuk.';
    if (/password should be at least/i.test(msg)) return 'Kata sandi minimal 6 karakter.';
    if (/rate limit/i.test(msg)) return 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';
    return msg || 'Terjadi kesalahan. Coba lagi.';
}

async function localSignUp({ fullName = '', email, password }) {
    const cleanEmail = email.trim().toLowerCase();
    try {
        const resp = await fetch(`${SUPABASE_URL}/functions/v1/dk-register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                apikey: SUPABASE_PUBLISHABLE_KEY
            },
            body: JSON.stringify({
                email: cleanEmail,
                password,
                fullName: fullName.trim()
            })
        });
        const body = await resp.json().catch(() => ({}));
        if (!resp.ok || body.error) {
            return { error: translateAuthError({ message: body.error || 'Gagal mendaftar.' }) };
        }
        return await localSignIn({ identifier: cleanEmail, password });
    } catch (err) {
        return { error: err.message || 'Gagal terhubung ke server pendaftaran.' };
    }
}

async function localSignIn({ identifier, password }) {
    const cleanId = identifier.trim().toLowerCase();
    const email = LOGIN_ALIASES[cleanId] || cleanId;
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) return { error: translateAuthError(error) };
    try {
        return { session: await loadAll() };
    } catch (err) {
        return { error: err.message };
    }
}

async function clearLocalSession() {
    await writeQueue;
    dbCache.session = null;
    await supabaseClient.auth.signOut({ scope: 'local' });
}

const MAX_AVATAR_BYTES = 1024 * 1024; // 1 MB
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function updateUserProfile(userId, { full_name, position, village, avatar_url }) {
    if (!dbCache.session || dbCache.session.id !== userId) return null;
    const patch = {
        full_name: full_name.trim(),
        position: position.trim(),
        village: village.trim()
    };
    if (avatar_url !== undefined) {
        patch.avatar_url = avatar_url;
    }
    dbCache.session = { ...dbCache.session, ...patch };
    enqueueWrite('profil', () => supabaseClient.from('dk_profiles').update(patch).eq('id', userId));
    return getLocalSession();
}

async function uploadProfileAvatar(userId, file) {
    if (!file) throw new Error('File foto tidak ditemukan.');
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
        throw new Error('Format foto harus JPG, PNG, WebP, atau GIF.');
    }
    if (file.size > MAX_AVATAR_BYTES) {
        throw new Error('Ukuran foto maksimal 1 MB.');
    }

    const extMap = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
    const ext = extMap[file.type] || 'jpg';
    const path = `${userId}/avatar-${Date.now()}.${ext}`;

    const { error: uploadErr } = await supabaseClient.storage
        .from('dk-avatars')
        .upload(path, file, { upsert: true, contentType: file.type });

    if (uploadErr) throw uploadErr;

    const { data } = supabaseClient.storage.from('dk-avatars').getPublicUrl(path);
    const publicUrl = data?.publicUrl || '';

    const { error: dbErr } = await supabaseClient
        .from('dk_profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', userId);

    if (dbErr) throw dbErr;

    if (dbCache.session && dbCache.session.id === userId) {
        dbCache.session = { ...dbCache.session, avatar_url: publicUrl };
    }
    return publicUrl;
}

// ===== Pengguna (khusus admin) =====
function getLocalUsers() {
    return clone(dbCache.users);
}

function deleteLocalUser(userId) {
    dbCache.users = dbCache.users.filter(u => u.id !== userId);
    enqueueWrite('hapus pengguna', () => supabaseClient.rpc('dk_admin_delete_user', { target: userId }));
}

// ===== Konten belajar =====
function getClasses() { return clone(dbCache.classes); }
function saveClasses(list) {
    syncList('dk_classes', dbCache.classes, list, mapClass.toRow);
    dbCache.classes = clone(list);
}

function getMaterials() { return clone(dbCache.materials); }
function saveMaterials(list) {
    syncList('dk_materials', dbCache.materials, list, mapMaterial.toRow);
    dbCache.materials = clone(list);
}

function getQuizzes() { return clone(dbCache.quizzes); }
function saveQuizzes(list) {
    syncList('dk_quizzes', dbCache.quizzes, list, mapQuiz.toRow);
    dbCache.quizzes = clone(list);
}

function getAnnouncements() { return clone(dbCache.announcements); }
function saveAnnouncements(list) {
    syncList('dk_announcements', dbCache.announcements, list, mapAnnouncement.toRow);
    dbCache.announcements = clone(list);
}

function getForumPosts() { return clone(dbCache.forum); }
function saveForumPosts(list) {
    const flatReplies = posts => posts.flatMap(p => (p.replies || []).map(r => ({ ...r, postId: p.id })));
    syncList('dk_forum_posts', dbCache.forum, list, mapPost.toRow);
    // Balasan dari topik yang dihapus ikut terhapus via ON DELETE CASCADE
    const keptPostIds = new Set(list.map(p => p.id));
    const oldReplies = flatReplies(dbCache.forum).filter(r => keptPostIds.has(r.postId));
    syncList('dk_forum_replies', oldReplies, flatReplies(list), mapReply.toRow);
    dbCache.forum = clone(list);
}

// ===== Progres belajar (milik user yang login) =====
function getUserProgress(userId) {
    if (!dbCache.progress) {
        dbCache.progress = {
            enrolledClassIds: dbCache.classes.map(c => c.id),
            completedMaterialIds: [],
            quizResults: {},
            history: []
        };
        saveUserProgress(userId, dbCache.progress);
    }
    return clone(dbCache.progress);
}

function saveUserProgress(userId, progress) {
    dbCache.progress = clone(progress);
    const row = {
        user_id: userId,
        enrolled_class_ids: progress.enrolledClassIds,
        completed_material_ids: progress.completedMaterialIds,
        quiz_results: progress.quizResults,
        history: progress.history.slice(0, 100),
        updated_at: new Date().toISOString()
    };
    enqueueWrite('progres', () => supabaseClient.from('dk_progress').upsert(row));
}

function enrollUserInClass(userId, classId) {
    const p = getUserProgress(userId);
    if (!p.enrolledClassIds.includes(classId)) {
        p.enrolledClassIds.push(classId);
        const cls = dbCache.classes.find(c => c.id === classId);
        p.history.unshift({
            id: 'his-' + Date.now(),
            action: 'Mendaftar Kelas',
            title: cls ? cls.title : classId,
            date: new Date().toISOString()
        });
        saveUserProgress(userId, p);
    }
    return p;
}

function toggleMaterialComplete(userId, materialId) {
    const p = getUserProgress(userId);
    if (p.completedMaterialIds.includes(materialId)) {
        p.completedMaterialIds = p.completedMaterialIds.filter(id => id !== materialId);
    } else {
        p.completedMaterialIds.push(materialId);
        const mat = dbCache.materials.find(m => m.id === materialId);
        p.history.unshift({
            id: 'his-' + Date.now(),
            action: 'Menyelesaikan Materi',
            title: mat ? mat.title : materialId,
            date: new Date().toISOString()
        });
    }
    saveUserProgress(userId, p);
    return p;
}

function recordQuizResult(userId, classId, correct, total) {
    const p = getUserProgress(userId);
    const score = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = score >= 70;
    p.quizResults[classId] = { classId, correct, total, score, passed, date: new Date().toISOString() };
    const cls = dbCache.classes.find(c => c.id === classId);
    p.history.unshift({
        id: 'his-' + Date.now(),
        action: passed ? `Lulus Kuis (${score})` : `Mengerjakan Kuis (${score})`,
        title: cls ? cls.title : classId,
        date: new Date().toISOString()
    });
    saveUserProgress(userId, p);
    return p.quizResults[classId];
}

function getClassCompletionPercent(userId, classId) {
    const p = getUserProgress(userId);
    const mats = dbCache.materials.filter(m => m.classId === classId);
    if (mats.length === 0) {
        return p.quizResults[classId] && p.quizResults[classId].passed ? 100 : 0;
    }
    const done = mats.filter(m => p.completedMaterialIds.includes(m.id)).length;
    return Math.round((done / mats.length) * 100);
}

// ===== Pengaturan Sertifikat & Tanda Tangan =====
function normalizeCertSettings(raw) {
    const src = raw || {};
    const parsedMin = Number(src.minScore ?? src.min_score);
    return {
        minScore: Number.isFinite(parsedMin) ? Math.min(100, Math.max(0, Math.round(parsedMin))) : DEFAULT_CERT_SETTINGS.minScore,
        headerTitle: String(src.headerTitle ?? src.header_title ?? DEFAULT_CERT_SETTINGS.headerTitle).trim() || DEFAULT_CERT_SETTINGS.headerTitle,
        headerSub: String(src.headerSub ?? src.header_sub ?? DEFAULT_CERT_SETTINGS.headerSub).trim() || DEFAULT_CERT_SETTINGS.headerSub,
        certTitle: String(src.certTitle ?? src.cert_title ?? DEFAULT_CERT_SETTINGS.certTitle).trim() || DEFAULT_CERT_SETTINGS.certTitle,
        issueCity: String(src.issueCity ?? src.issue_city ?? DEFAULT_CERT_SETTINGS.issueCity).trim() || DEFAULT_CERT_SETTINGS.issueCity,
        signerTitle: String(src.signerTitle ?? src.signer_title ?? DEFAULT_CERT_SETTINGS.signerTitle).trim() || DEFAULT_CERT_SETTINGS.signerTitle,
        signerName: String(src.signerName ?? src.signer_name ?? DEFAULT_CERT_SETTINGS.signerName).trim() || DEFAULT_CERT_SETTINGS.signerName,
        signatureUrl: String(src.signatureUrl ?? src.signature_url ?? '').trim(),
        certificatePdfUrl: String(src.certificatePdfUrl ?? src.certificate_pdf_url ?? '').trim(),
        certificatePdfName: String(src.certificatePdfName ?? src.certificate_pdf_name ?? '').trim()
    };
}

function readLocalCertSettings() {
    try {
        const raw = localStorage.getItem(CERT_SETTINGS_STORAGE_KEY);
        return raw ? normalizeCertSettings(JSON.parse(raw)) : { ...DEFAULT_CERT_SETTINGS };
    } catch {
        return { ...DEFAULT_CERT_SETTINGS };
    }
}

function writeLocalCertSettings(cfg) {
    try {
        localStorage.setItem(CERT_SETTINGS_STORAGE_KEY, JSON.stringify(cfg));
    } catch { /* abaikan jika kuota localStorage penuh */ }
}

async function loadCertificateSettings() {
    const localFallback = readLocalCertSettings();
    try {
        const { data, error } = await supabaseClient
            .from('dk_certificate_settings')
            .select('*')
            .eq('id', 'default')
            .maybeSingle();
        if (!error && data) {
            dbCache.certSettings = normalizeCertSettings(data);
            writeLocalCertSettings(dbCache.certSettings);
            return dbCache.certSettings;
        }
    } catch { /* gunakan fallback lokal jika tabel belum dimigrasi */ }
    dbCache.certSettings = localFallback;
    return dbCache.certSettings;
}

function getCertificateSettings() {
    return clone(dbCache.certSettings || DEFAULT_CERT_SETTINGS);
}

async function saveCertificateSettings(next) {
    const cfg = normalizeCertSettings({ ...dbCache.certSettings, ...next });
    dbCache.certSettings = cfg;
    writeLocalCertSettings(cfg);

    try {
        const { error } = await supabaseClient.from('dk_certificate_settings').upsert({
            id: 'default',
            min_score: cfg.minScore,
            header_title: cfg.headerTitle,
            header_sub: cfg.headerSub,
            cert_title: cfg.certTitle,
            issue_city: cfg.issueCity,
            signer_title: cfg.signerTitle,
            signer_name: cfg.signerName,
            signature_url: cfg.signatureUrl,
            certificate_pdf_url: cfg.certificatePdfUrl,
            certificate_pdf_name: cfg.certificatePdfName,
            updated_at: new Date().toISOString()
        });
        if (error) console.warn('[db] simpan pengaturan sertifikat ke Supabase:', error.message);
    } catch (err) {
        console.warn('[db] simpan pengaturan sertifikat fallback lokal:', err);
    }
    return getCertificateSettings();
}

function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file tanda tangan.'));
        reader.readAsDataURL(file);
    });
}

async function uploadCertificateSignature(file) {
    if (!file) throw new Error('File tanda tangan tidak ditemukan.');
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (!allowed.includes(file.type)) {
        throw new Error('Format tanda tangan harus PNG, JPG, WebP, atau SVG.');
    }
    if (file.size > MAX_AVATAR_BYTES) {
        throw new Error('Ukuran file tanda tangan maksimal 1 MB.');
    }

    const extMap = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' };
    const ext = extMap[file.type] || 'png';
    const path = `system/signature-${Date.now()}.${ext}`;

    try {
        const { error: uploadErr } = await supabaseClient.storage
            .from('dk-avatars')
            .upload(path, file, { upsert: true, contentType: file.type });
        if (!uploadErr) {
            const { data } = supabaseClient.storage.from('dk-avatars').getPublicUrl(path);
            if (data?.publicUrl) return data.publicUrl;
        }
    } catch { /* fallback ke data URL jika policy storage belum dimigrasi */ }

    return await fileToDataUrl(file);
}

const MAX_CERT_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

async function uploadCertificatePdf(file) {
    if (!file) throw new Error('File PDF sertifikat tidak ditemukan.');
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    if (!isPdf) {
        throw new Error('Format file sertifikat harus PDF (.pdf).');
    }
    if (file.size > MAX_CERT_PDF_BYTES) {
        throw new Error('Ukuran file PDF sertifikat maksimal 10 MB.');
    }

    const path = `certificate-${Date.now()}.pdf`;
    try {
        const { error: uploadErr } = await supabaseClient.storage
            .from('dk-certificates')
            .upload(path, file, { upsert: true, contentType: 'application/pdf' });
        if (!uploadErr) {
            const { data } = supabaseClient.storage.from('dk-certificates').getPublicUrl(path);
            if (data?.publicUrl) {
                return { url: data.publicUrl, name: file.name || 'Sertifikat.pdf' };
            }
        }
    } catch { /* fallback ke data URL jika bucket belum dimigrasi */ }

    if (file.size > 2 * 1024 * 1024) {
        throw new Error('Bucket dk-certificates belum aktif di Supabase. Jalankan migrasi SQL atau gunakan PDF di bawah 2 MB.');
    }
    return { url: await fileToDataUrl(file), name: file.name || 'Sertifikat.pdf' };
}

function getComplaints() {
    return dbCache.complaints || [];
}

function addComplaint({ nama, jabatan, kategori, pesan }) {
    if (!dbCache.session) return null;
    const item = {
        id: 'pg-' + Date.now(),
        user_id: dbCache.session.id,
        nama: String(nama || '').trim(),
        jabatan: String(jabatan || '').trim(),
        kategori: String(kategori || '').trim(),
        pesan: String(pesan || '').trim(),
        status: 'Diterima',
        date: new Date().toISOString()
    };
    dbCache.complaints.unshift(item);
    enqueueWrite('pengaduan', () => supabaseClient.from('dk_complaints').insert({
        id: item.id,
        user_id: item.user_id,
        nama: item.nama,
        jabatan: item.jabatan,
        kategori: item.kategori,
        pesan: item.pesan,
        status: item.status
    }));
    return item;
}
