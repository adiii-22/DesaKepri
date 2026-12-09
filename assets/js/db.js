// Lapisan data SILENTUR DESA KEPRI — Supabase (Auth + Postgres)
// Fungsi get* tetap sinkron: data dimuat sekali ke dbCache saat halaman dibuka (dbReady),
// lalu setiap save* memperbarui dbCache seketika dan menulis ke Supabase di latar belakang (berurutan).

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const dbCache = {
    session: null,
    users: [],
    classes: [],
    materials: [],
    quizzes: [],
    announcements: [],
    forum: [],
    progress: null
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
        full_name: meta.full_name || (user.email || '').split('@')[0]
    }).select('*').single();
    if (insErr) throw insErr;
    return created;
}

function toSession(profile) {
    return {
        id: profile.id,
        email: profile.email,
        full_name: profile.full_name,
        position: profile.position || 'Aparatur Desa',
        village: profile.village || 'Provinsi Kepulauan Riau',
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

    const [classes, materials, quizzes, announcements, posts, replies, progress] = await Promise.all([
        fetchAll(supabaseClient.from('dk_classes').select('*').order('created_at')),
        fetchAll(supabaseClient.from('dk_materials').select('*').order('created_at')),
        fetchAll(supabaseClient.from('dk_quizzes').select('*').order('created_at')),
        fetchAll(supabaseClient.from('dk_announcements').select('*').order('date', { ascending: false }).order('created_at', { ascending: false })),
        fetchAll(supabaseClient.from('dk_forum_posts').select('*').order('created_at', { ascending: false })),
        fetchAll(supabaseClient.from('dk_forum_replies').select('*').order('created_at')),
        fetchAll(supabaseClient.from('dk_progress').select('*').eq('user_id', session.user.id))
    ]);

    dbCache.classes = classes.map(mapClass.fromRow);
    dbCache.materials = materials.map(mapMaterial.fromRow);
    dbCache.quizzes = quizzes.map(mapQuiz.fromRow);
    dbCache.announcements = announcements.map(mapAnnouncement.fromRow);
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
                fullName: fullName.trim() || cleanEmail.split('@')[0]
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

function updateUserProfile(userId, { full_name, position, village }) {
    if (!dbCache.session || dbCache.session.id !== userId) return null;
    const patch = {
        full_name: full_name.trim() || dbCache.session.full_name,
        position: position.trim() || 'Aparatur Desa',
        village: village.trim() || 'Provinsi Kepulauan Riau'
    };
    dbCache.session = { ...dbCache.session, ...patch };
    enqueueWrite('profil', () => supabaseClient.from('dk_profiles').update(patch).eq('id', userId));
    return getLocalSession();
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
