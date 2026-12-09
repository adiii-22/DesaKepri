// Database lokal sementara (localStorage) — siap dimigrasi ke Supabase
const LOCAL_DB_KEYS = {
    USERS: 'silentur_local_users',
    SESSION: 'silentur_local_session',
    CLASSES: 'silentur_classes_v1',
    MATERIALS: 'silentur_materials_v1',
    QUIZZES: 'silentur_quizzes_v1',
    PROGRESS: 'silentur_progress_v1',
    ANNOUNCEMENTS: 'silentur_announcements_v1',
    FORUM: 'silentur_forum_v1'
};

const LOCAL_ADMIN = {
    id: 'admin-media',
    username: 'media',
    password: 'media',
    full_name: 'Admin Media',
    role: 'admin'
};

const DEFAULT_CLASSES = [
    {
        id: 'cls-01',
        code: 'MODUL 01',
        title: 'Administrasi Pemerintahan Desa',
        level: 'Dasar',
        theme: 'green',
        duration: '3 Jam',
        description: 'Fondasi tata kelola pemerintahan desa: kewenangan, struktur organisasi, tata naskah dinas, hingga penyusunan produk hukum desa sesuai UU No. 6 Tahun 2014 & UU No. 3 Tahun 2024.'
    },
    {
        id: 'cls-02',
        code: 'MODUL 02',
        title: 'Pengelolaan Keuangan Desa',
        level: 'Menengah',
        theme: 'green',
        duration: '4 Jam',
        description: 'Siklus pengelolaan keuangan desa dari perencanaan, penatausahaan, pelaporan, hingga pertanggungjawaban APBDes serta Siskeudes berdasarkan Permendagri No. 20 Tahun 2018.'
    },
    {
        id: 'cls-03',
        code: 'MODUL 03',
        title: 'Perencanaan Pembangunan Desa',
        level: 'Lanjutan',
        theme: 'blue',
        duration: '5 Jam',
        description: 'Menyusun RPJMDes dan RKPDes yang selaras dengan prioritas nasional & SDGs Desa, lengkap dengan teknik penyusunan RAB serta pengadaan barang dan jasa desa (Permendagri 114/2014).'
    },
    {
        id: 'cls-04',
        code: 'MODUL 04',
        title: 'Pengelolaan Aset Desa & BUMDesa',
        level: 'Menengah',
        theme: 'teal',
        duration: '4 Jam',
        description: 'Inventarisasi, pengamanan, dan pemanfaatan aset desa serta pendirian dan tata kelola BUMDesa berbadan hukum sesuai PP No. 11 Tahun 2021.'
    },
    {
        id: 'cls-05',
        code: 'MODUL 05',
        title: 'Pelayanan Publik & Administrasi Kependudukan',
        level: 'Dasar',
        theme: 'amber',
        duration: '3 Jam',
        description: 'Standar pelayanan prima di kantor desa, digitalisasi surat keterangan warga, dan sinkronisasi data kependudukan bersama Dinas Dukcapil.'
    },
    {
        id: 'cls-06',
        code: 'MODUL 06',
        title: 'Desa Digital & Tata Kelola Data',
        level: 'Lanjutan',
        theme: 'blue',
        duration: '4 Jam',
        description: 'Transformasi digital pemerintahan desa: pemanfaatan Sistem Informasi Desa (SID), keterbukaan informasi publik, dan keamanan data aparatur desa.'
    }
];

const DEFAULT_MATERIALS = [
    {
        id: 'mat-01',
        classId: 'cls-01',
        title: 'Kewenangan Desa & Tupoksi Perangkat Desa',
        type: 'Regulasi',
        duration: '25 Menit',
        summary: 'Memahami asas rekognisi dan subsidiaritas desa serta pembagian tugas Kepala Desa, Sekdes, Kaur, Kasi, dan BPD.',
        content: 'Berdasarkan UU No. 6 Tahun 2014 tentang Desa dan perubahannya pada UU No. 3 Tahun 2024, desa memiliki kewenangan berdasarkan hak asal-usul dan kewenangan lokal berskala desa. Perangkat Desa terdiri atas Sekretariat Desa (dipimpin Sekretaris Desa), Pelaksana Kewilayahan (Kepala Dusun), dan Pelaksana Teknis (Kasi Pemerintahan, Kesejahteraan, Pelayanan). Sinergi antara Pemerintah Desa dan BPD menjadi kunci penyelenggaraan pemerintahan yang akuntabel.'
    },
    {
        id: 'mat-02',
        classId: 'cls-01',
        title: 'Tata Naskah Dinas & Penyusunan Peraturan Desa',
        type: 'Panduan',
        duration: '30 Menit',
        summary: 'Standar penomoran surat dinas, berita acara musyawarah desa, Perdes, Perkades, dan SK Kepala Desa.',
        content: 'Produk hukum di desa meliputi Peraturan Desa (Perdes) yang ditetapkan Kepala Desa setelah dibahas dan disepakati bersama BPD, Peraturan Kepala Desa (Perkades) sebagai aturan pelaksana, serta Keputusan Kepala Desa (SK Kades). Setiap naskah dinas wajib mengikuti kode klasifikasi arsip dan dicatat dalam Buku Register Peraturan Desa serta Lembaran/Berita Desa.'
    },
    {
        id: 'mat-03',
        classId: 'cls-02',
        title: 'Siklus Pengelolaan Keuangan Desa (Permendagri 20/2018)',
        type: 'Regulasi',
        duration: '35 Menit',
        summary: 'Tahapan perencanaan, pelaksanaan, penatausahaan, pelaporan, dan pertanggungjawaban APBDes.',
        content: 'Permendagri Nomor 20 Tahun 2018 mengatur bahwa Pengelolaan Keuangan Desa dikelola secara transparan, akuntabel, partisipatif, serta dilakukan dengan tertib dan disiplin anggaran. Pemegang Kekuasaan Pengelolaan Keuangan Desa (PKPKD) adalah Kepala Desa yang dibantu Pelaksana Pengelolaan Keuangan Desa (PPKD): Sekdes sebagai koordinator, Kaur Keuangan sebagai bendahara, serta Kasi/Kaur sebagai pelaksana kegiatan anggaran.'
    },
    {
        id: 'mat-04',
        classId: 'cls-02',
        title: 'Penatausahaan & Pelaporan APBDes via Siskeudes',
        type: 'Panduan',
        duration: '40 Menit',
        summary: 'Praktik pencatatan SPP, bukti pengeluaran, pajak desa, dan penyusunan Laporan Realisasi APBDes.',
        content: 'Penatausahaan keuangan dilakukan oleh Kaur Keuangan melalui Buku Kas Umum, Buku Pembantu Bank, dan Buku Pembantu Pajak. Setiap pencairan anggaran wajib dilengkapi Surat Permintaan Pembayaran (SPP) beserta Rencana Anggaran Biaya (RAB) dan bukti kuitansi sah. Laporan pelaksanaan APBDes semesteran dan pertanggungjawaban akhir tahun disampaikan kepada Bupati/Wali Kota melalui Camat.'
    },
    {
        id: 'mat-05',
        classId: 'cls-03',
        title: 'Penyusunan RPJMDes dan RKPDes Partisipatif',
        type: 'Regulasi',
        duration: '35 Menit',
        summary: 'Integrasi hasil Musyawarah Dusun, Musrenbangdes, dan indikator SDGs Desa dalam dokumen perencanaan.',
        content: 'Sesuai Permendagri No. 114 Tahun 2014, RPJMDes disusun untuk jangka waktu 6 tahun (atau menyesuaikan masa jabatan sesuai UU No. 3/2024) paling lambat 3 bulan setelah pelantikan Kepala Desa. RKPDes merupakan penjabaran tahunan RPJMDes yang mulai disusun bulan Juli tahun berjalan dan ditetapkan paling lambat akhir September melalui Peraturan Desa.'
    },
    {
        id: 'mat-06',
        classId: 'cls-03',
        title: 'Teknik Penyusunan RAB & Pengadaan Barang/Jasa Desa',
        type: 'Panduan',
        duration: '30 Menit',
        summary: 'Prinsip swakelola padat karya tunai desa dan mekanisme pengadaan melalui penyedia.',
        content: 'Pengadaan barang dan jasa di desa mengutamakan cara swakelola dengan memanfaatkan sumber daya lokal dan tenaga kerja masyarakat desa (Padat Karya Tunai). Tim Pelaksana Kegiatan (TPK) bertanggung jawab menyusun spesifikasi teknis, HPS/RAB berdasarkan survei harga pasar setempat, serta mendokumentasikan serah terima hasil pekerjaan.'
    },
    {
        id: 'mat-07',
        classId: 'cls-04',
        title: 'Inventarisasi & Pengamanan Aset Desa',
        type: 'Regulasi',
        duration: '30 Menit',
        summary: 'Pencatatan kodefikasi aset tetap, tanah kas desa, dan tata cara pemanfaatan aset.',
        content: 'Aset desa meliputi tanah kas desa, pasar desa, bangunan milik desa, hingga inventaris kantor. Seluruh aset wajib dicatat dalam Buku Inventaris Aset Desa, diberi label kodefikasi, dan diamankan secara administrasi, fisik, serta hukum agar terhindar dari sengketa atau penyalahgunaan.'
    },
    {
        id: 'mat-08',
        classId: 'cls-04',
        title: 'Tata Kelola BUMDesa Berbadan Hukum (PP 11/2021)',
        type: 'Bacaan',
        duration: '35 Menit',
        summary: 'Langkah pendirian, penyusunan AD/ART, penyertaan modal desa, dan pelaporan laba usaha BUMDesa.',
        content: 'Berdasarkan PP Nomor 11 Tahun 2021, BUMDesa resmi memperoleh status badan hukum setelah didaftarkan melalui Sistem Informasi Desa yang terintegrasi dengan Kemenkumham. Organisasi BUMDesa terdiri atas Musyawarah Desa sebagai pemegang kekuasaan tertinggi, Penasihat (Kepala Desa), Pelaksana Operasional, dan Pengawas.'
    },
    {
        id: 'mat-09',
        classId: 'cls-05',
        title: 'Standar Pelayanan Publik & SOP Loket Desa',
        type: 'Panduan',
        duration: '25 Menit',
        summary: 'Penyusunan Maklumat Pelayanan, estimasi waktu layanan surat-menyurat, dan mekanisme pengaduan warga.',
        content: 'Pelayanan publik desa yang prima ditandai dengan kepastian persyaratan, kejelasan waktu penyelesaian, transparansi biaya (gratis untuk layanan administrasi dasar), serta keramahan petugas. Kantor desa disarankan memasang papan informasi SOP layanan dan menyediakan kotak/kanal pengaduan masyarakat.'
    },
    {
        id: 'mat-10',
        classId: 'cls-05',
        title: 'Sinkronisasi Data Kependudukan Bersama Dukcapil',
        type: 'Bacaan',
        duration: '30 Menit',
        summary: 'Prosedur pengantar KK, KTP-el, akta kelahiran, dan pemutakhiran data penduduk mutasi.',
        content: 'Aparatur desa berperan sebagai garda terdepan dalam membantu warga melengkapi berkas administrasi kependudukan (Adminduk) sebelum diteruskan ke Dinas Dukcapil Kabupaten/Kota. Pemutakhiran data kelahiran, kematian, pindah, dan datang harus dicatat secara berkala pada Buku Induk Penduduk dan Buku Mutasi Penduduk.'
    },
    {
        id: 'mat-11',
        classId: 'cls-06',
        title: 'Implementasi Sistem Informasi Desa (SID)',
        type: 'Panduan',
        duration: '35 Menit',
        summary: 'Pengelolaan profil desa digital, layanan surat mandiri, dan publikasi infografis APBDes.',
        content: 'Sistem Informasi Desa (SID) mengintegrasikan data kependudukan, potensi wilayah, bantuan sosial, dan transparansi anggaran ke dalam satu platform. Publikasi infografis APBDes di situs resmi desa meningkatkan kepercayaan publik serta memenuhi amanat keterbukaan informasi publik.'
    },
    {
        id: 'mat-12',
        classId: 'cls-06',
        title: 'Keamanan Data & Etika Digital Aparatur Desa',
        type: 'Bacaan',
        duration: '25 Menit',
        summary: 'Perlindungan data pribadi warga (NIK/KK), manajemen kata sandi akun dinas, dan pencegahan phishing.',
        content: 'Aparatur desa wajib menjaga kerahasiaan data kependudukan warga seperti NIK dan nomor KK agar tidak tersebar sembarangan di media sosial atau grup publik. Gunakan kata sandi yang kuat pada aplikasi Siskeudes maupun SID, lakukan backup data berkala, dan waspadai tautan mencurigakan.'
    }
];

const DEFAULT_QUIZZES = [
    {
        id: 'qz-01',
        classId: 'cls-01',
        question: 'Peraturan Desa (Perdes) ditetapkan oleh Kepala Desa setelah dibahas dan disepakati bersama dengan...',
        options: ['Camat', 'Badan Permusyawaratan Desa (BPD)', 'Ketua RT/RW', 'Dinas PMD'],
        correctIndex: 1,
        explanation: 'Sesuai UU Desa, Perdes merupakan produk hukum desa yang dibahas dan disepakati bersama antara Kepala Desa dan BPD.'
    },
    {
        id: 'qz-02',
        classId: 'cls-01',
        question: 'Unsur Sekretariat Desa yang bertugas membantu Kepala Desa di bidang administrasi pemerintahan adalah...',
        options: ['Sekretaris Desa', 'Kepala Dusun', 'Ketua Karang Taruna', 'Ketua LPM'],
        correctIndex: 0,
        explanation: 'Sekretaris Desa memimpin Sekretariat Desa dan mengoordinasikan urusan tata usaha, keuangan, dan perencanaan.'
    },
    {
        id: 'qz-03',
        classId: 'cls-02',
        question: 'Regulasi utama yang mengatur Pedoman Pengelolaan Keuangan Desa saat ini adalah...',
        options: ['Permendagri No. 114 Tahun 2014', 'Permendagri No. 20 Tahun 2018', 'PP No. 11 Tahun 2021', 'UU No. 23 Tahun 2014'],
        correctIndex: 1,
        explanation: 'Permendagri Nomor 20 Tahun 2018 menggantikan Permendagri 113/2014 sebagai pedoman pengelolaan keuangan desa.'
    },
    {
        id: 'qz-04',
        classId: 'cls-02',
        question: 'Dalam struktur PPKD menurut Permendagri 20/2018, siapa yang melaksanakan fungsi kebendaharaan desa?',
        options: ['Kasi Pemerintahan', 'Kaur Keuangan', 'Kaur Perencanaan', 'Kepala Dusun'],
        correctIndex: 1,
        explanation: 'Kaur Keuangan bertugas melaksanakan fungsi kebendaharaan desa seperti menerima, menyimpan, menyetorkan, dan membayarkan anggaran.'
    },
    {
        id: 'qz-05',
        classId: 'cls-03',
        question: 'Dokumen perencanaan pembangunan tahunan desa yang merupakan penjabaran dari RPJMDes disebut...',
        options: ['APBDes', 'RKPDes', 'LPPD', 'LKPP'],
        correctIndex: 1,
        explanation: 'RKPDes (Rencana Kerja Pemerintah Desa) adalah penjabaran tahunan dari RPJMDes.'
    },
    {
        id: 'qz-06',
        classId: 'cls-04',
        question: 'Pemegang kekuasaan tertinggi dalam struktur organisasi BUMDesa menurut PP No. 11 Tahun 2021 adalah...',
        options: ['Direktur BUMDesa', 'Musyawarah Desa', 'Pengawas BUMDesa', 'Sekretaris Desa'],
        correctIndex: 1,
        explanation: 'Musyawarah Desa merupakan pemegang kekuasaan tertinggi dalam pengambilan keputusan strategis BUMDesa.'
    },
    {
        id: 'qz-07',
        classId: 'cls-05',
        question: 'Buku administrasi kependudukan yang mencatat setiap perubahan kelahiran, kematian, pindah, dan datang adalah...',
        options: ['Buku Tanah Kas Desa', 'Buku Mutasi Penduduk', 'Buku Kas Umum', 'Buku Tamu'],
        correctIndex: 1,
        explanation: 'Buku Mutasi Penduduk digunakan untuk mencatat perubahan data penduduk setiap bulan.'
    },
    {
        id: 'qz-08',
        classId: 'cls-06',
        question: 'Salah satu tujuan utama publikasi infografis APBDes di Sistem Informasi Desa (SID) adalah...',
        options: ['Mewujudkan transparansi dan akuntabilitas anggaran kepada warga', 'Menambah biaya cetak spanduk', 'Membatasi akses warga terhadap data desa', 'Menggantikan fungsi BPD'],
        correctIndex: 0,
        explanation: 'Publikasi APBDes secara digital mendorong transparansi informasi publik dan partisipasi pengawasan masyarakat.'
    }
];

const DEFAULT_ANNOUNCEMENTS = [
    {
        id: 'ann-01',
        title: 'Batas Akhir Pelaporan APBDes Semester I Tahun Anggaran 2026',
        category: 'Keuangan Desa',
        date: '2026-12-01',
        author: 'DPMD DU KCAPIL Kepri',
        body: 'Seluruh Pemerintah Desa se-Provinsi Kepulauan Riau dimohon mengunggah Laporan Realisasi Pelaksanaan APBDes Semester I melalui Siskeudes paling lambat tanggal 20 bulan berjalan.'
    },
    {
        id: 'ann-02',
        title: 'Pembukaan Kelas Baru: Desa Digital & Tata Kelola Data',
        category: 'Akademik',
        date: '2026-12-03',
        author: 'Tim Kurikulum SILENTUR',
        body: 'Modul 06 tentang Implementasi Sistem Informasi Desa (SID) dan Keamanan Data Aparatur telah tersedia di menu Kelas Saya. Aparatur yang lulus kuis akan memperoleh sertifikat digital.'
    }
];

const DEFAULT_FORUM = [
    {
        id: 'frm-01',
        title: 'Tanya mekanisme perubahan RKPDes jika ada dana darurat bencana',
        category: 'Perencanaan Pembangunan',
        author: 'Sekdes Pulau Penyengat',
        date: '2026-12-02',
        body: 'Izin bertanya Bapak/Ibu, apabila di tengah tahun berjalan terdapat kebutuhan mendesak penanggulangan bencana pesisir, apakah cukup dengan Perkades perubahan penjabaran APBDes atau harus Perdes perubahan?',
        replies: [
            {
                id: 'rep-01',
                author: 'Admin Media',
                role: 'admin',
                date: '2026-12-02',
                body: 'Untuk keadaan darurat/mendesak yang memenuhi kriteria Permendagri 20/2018, Pemdes dapat melakukan perubahan penjabaran APBDes melalui Perkades setelah diberitahukan kepada BPD, lalu ditampung dalam Perdes Perubahan APBDes.'
            }
        ]
    },
    {
        id: 'frm-02',
        title: 'Pengalaman integrasi SID dengan layanan surat online warga',
        category: 'Desa Digital',
        author: 'Kaur Umum Desa Bintan',
        date: '2026-12-04',
        body: 'Di desa kami layanan surat pengantar KTP dan domisili sudah memakai template SID sehingga waktu tunggu warga turun di bawah 10 menit. Rekan-rekan desa lain ada yang sudah menerapkan tanda tangan elektronik?',
        replies: []
    }
];

function readJsonStore(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) {
            localStorage.setItem(key, JSON.stringify(fallback));
            return JSON.parse(JSON.stringify(fallback));
        }
        return JSON.parse(raw);
    } catch {
        return JSON.parse(JSON.stringify(fallback));
    }
}

function writeJsonStore(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function getLocalUsers() {
    const users = readJsonStore(LOCAL_DB_KEYS.USERS, []);
    return Array.isArray(users) ? users : [];
}

function saveLocalUsers(users) {
    writeJsonStore(LOCAL_DB_KEYS.USERS, users);
}

function getLocalSession() {
    try {
        const raw = localStorage.getItem(LOCAL_DB_KEYS.SESSION);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function setLocalSession(user) {
    const session = {
        id: user.id,
        email: user.email || user.username,
        full_name: user.full_name,
        position: user.position || 'Aparatur Desa',
        village: user.village || 'Provinsi Kepulauan Riau',
        role: user.role || 'user',
        loggedInAt: new Date().toISOString()
    };
    localStorage.setItem(LOCAL_DB_KEYS.SESSION, JSON.stringify(session));
    return session;
}

function clearLocalSession() {
    localStorage.removeItem(LOCAL_DB_KEYS.SESSION);
}

function isAdminSession(session) {
    return Boolean(session && session.role === 'admin');
}

function localSignUp({ fullName = '', email, password }) {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim() || cleanEmail.split('@')[0];

    if (cleanEmail === LOCAL_ADMIN.username) {
        return { error: 'Username ini khusus untuk admin.' };
    }

    const users = getLocalUsers();
    if (users.some(u => u.email === cleanEmail)) {
        return { error: 'Email sudah terdaftar. Silakan masuk.' };
    }

    const newUser = {
        id: 'usr-' + Date.now(),
        full_name: cleanName,
        email: cleanEmail,
        password,
        position: 'Aparatur Desa',
        village: 'Provinsi Kepulauan Riau',
        role: 'user',
        created_at: new Date().toISOString()
    };

    users.push(newUser);
    saveLocalUsers(users);
    const session = setLocalSession(newUser);
    return { session };
}

function localSignIn({ identifier, password }) {
    const cleanId = identifier.trim().toLowerCase();

    if (cleanId === LOCAL_ADMIN.username) {
        if (password !== LOCAL_ADMIN.password) {
            return { error: 'Username atau kata sandi admin salah.' };
        }
        const session = setLocalSession(LOCAL_ADMIN);
        return { session };
    }

    const users = getLocalUsers();
    const found = users.find(u => u.email === cleanId);
    if (!found || found.password !== password) {
        return { error: 'Email atau kata sandi salah.' };
    }

    const session = setLocalSession(found);
    return { session };
}

function updateUserProfile(userId, { full_name, position, village }) {
    const users = getLocalUsers();
    const idx = users.findIndex(u => u.id === userId);
    if (idx !== -1) {
        users[idx] = {
            ...users[idx],
            full_name: full_name.trim() || users[idx].full_name,
            position: position.trim() || 'Aparatur Desa',
            village: village.trim() || 'Provinsi Kepulauan Riau'
        };
        saveLocalUsers(users);
        setLocalSession(users[idx]);
        return users[idx];
    }
    const current = getLocalSession();
    if (current && current.id === userId) {
        const updated = {
            ...current,
            full_name: full_name.trim() || current.full_name,
            position: position.trim() || 'Aparatur Desa',
            village: village.trim() || 'Provinsi Kepulauan Riau'
        };
        localStorage.setItem(LOCAL_DB_KEYS.SESSION, JSON.stringify(updated));
        return updated;
    }
    return null;
}

function deleteLocalUser(userId) {
    const users = getLocalUsers().filter(u => u.id !== userId);
    saveLocalUsers(users);
}

function getClasses() {
    return readJsonStore(LOCAL_DB_KEYS.CLASSES, DEFAULT_CLASSES);
}

function saveClasses(list) {
    writeJsonStore(LOCAL_DB_KEYS.CLASSES, list);
}

function getMaterials() {
    return readJsonStore(LOCAL_DB_KEYS.MATERIALS, DEFAULT_MATERIALS);
}

function saveMaterials(list) {
    writeJsonStore(LOCAL_DB_KEYS.MATERIALS, list);
}

function getQuizzes() {
    return readJsonStore(LOCAL_DB_KEYS.QUIZZES, DEFAULT_QUIZZES);
}

function saveQuizzes(list) {
    writeJsonStore(LOCAL_DB_KEYS.QUIZZES, list);
}

function getAnnouncements() {
    return readJsonStore(LOCAL_DB_KEYS.ANNOUNCEMENTS, DEFAULT_ANNOUNCEMENTS);
}

function saveAnnouncements(list) {
    writeJsonStore(LOCAL_DB_KEYS.ANNOUNCEMENTS, list);
}

function getForumPosts() {
    return readJsonStore(LOCAL_DB_KEYS.FORUM, DEFAULT_FORUM);
}

function saveForumPosts(list) {
    writeJsonStore(LOCAL_DB_KEYS.FORUM, list);
}

function getAllProgress() {
    return readJsonStore(LOCAL_DB_KEYS.PROGRESS, {});
}

function getUserProgress(userId) {
    const all = getAllProgress();
    if (!all[userId]) {
        all[userId] = {
            enrolledClassIds: getClasses().map(c => c.id),
            completedMaterialIds: [],
            quizResults: {},
            history: []
        };
        writeJsonStore(LOCAL_DB_KEYS.PROGRESS, all);
    }
    return all[userId];
}

function saveUserProgress(userId, progress) {
    const all = getAllProgress();
    all[userId] = progress;
    writeJsonStore(LOCAL_DB_KEYS.PROGRESS, all);
}

function enrollUserInClass(userId, classId) {
    const p = getUserProgress(userId);
    if (!p.enrolledClassIds.includes(classId)) {
        p.enrolledClassIds.push(classId);
        const cls = getClasses().find(c => c.id === classId);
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
    const exists = p.completedMaterialIds.includes(materialId);
    if (exists) {
        p.completedMaterialIds = p.completedMaterialIds.filter(id => id !== materialId);
    } else {
        p.completedMaterialIds.push(materialId);
        const mat = getMaterials().find(m => m.id === materialId);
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
    p.quizResults[classId] = {
        classId,
        correct,
        total,
        score,
        passed,
        date: new Date().toISOString()
    };
    const cls = getClasses().find(c => c.id === classId);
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
    const mats = getMaterials().filter(m => m.classId === classId);
    if (mats.length === 0) {
        return p.quizResults[classId] && p.quizResults[classId].passed ? 100 : 0;
    }
    const done = mats.filter(m => p.completedMaterialIds.includes(m.id)).length;
    return Math.round((done / mats.length) * 100);
}
