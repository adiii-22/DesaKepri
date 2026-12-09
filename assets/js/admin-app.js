// Aplikasi Panel Admin SILENTUR DESA KEPRI — Terhubung ke db.js (Supabase)
(function () {
    let activeTab = 'users';
    let editingClassId = null;

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function setTab(tabName) {
        activeTab = tabName;
        document.querySelectorAll('.admin-nav-btn[data-tab]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });
        renderActiveTab();
    }

    function renderStatsBar() {
        const statsEl = document.getElementById('adminStatsRow');
        if (!statsEl) return;
        const users = getLocalUsers();
        const classes = getClasses();
        const materials = getMaterials();
        const quizzes = getQuizzes();
        const forum = getForumPosts();

        statsEl.innerHTML = `
            <div class="stat-mini"><span>Pengguna</span><strong>${users.length}</strong></div>
            <div class="stat-mini"><span>Kelas</span><strong>${classes.length}</strong></div>
            <div class="stat-mini"><span>Materi</span><strong>${materials.length}</strong></div>
            <div class="stat-mini"><span>Soal Kuis</span><strong>${quizzes.length}</strong></div>
            <div class="stat-mini"><span>Topik Forum</span><strong>${forum.length}</strong></div>
        `;
    }

    function renderActiveTab() {
        renderStatsBar();
        const container = document.getElementById('adminContent');
        if (!container) return;

        switch (activeTab) {
            case 'users':
                renderUsersTab(container);
                break;
            case 'classes':
                renderClassesTab(container);
                break;
            case 'materials':
                renderMaterialsTab(container);
                break;
            case 'quizzes':
                renderQuizzesTab(container);
                break;
            case 'community':
                renderCommunityTab(container);
                break;
            case 'certificates':
                renderCertificatesTab(container);
                break;
        }
    }

    // 1. DATA PENGGUNA
    function renderUsersTab(container) {
        const users = getLocalUsers();
        container.innerHTML = `
            <section class="panel-card">
                <div class="panel-card-head">
                    <div>
                        <h1 class="panel-card-title">Data Pengguna Terdaftar</h1>
                        <p class="panel-card-sub">Daftar akun yang mendaftar melalui portal SILENTUR DESA KEPRI.</p>
                    </div>
                    <span class="count-pill">${users.length} Pengguna</span>
                </div>
                <div class="table-wrap">
                    <table class="users-table">
                        <thead>
                            <tr>
                                <th>No</th>
                                <th>Nama</th>
                                <th>Email</th>
                                <th>Jabatan / Desa</th>
                                <th>Terdaftar</th>
                                <th>Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${users.length ? users.map((u, idx) => `
                                <tr>
                                    <td>${idx + 1}</td>
                                    <td><strong>${escapeHtml(u.full_name || '-')}</strong></td>
                                    <td>${escapeHtml(u.email || '-')}</td>
                                    <td>${escapeHtml(u.position || 'Aparatur Desa')} &middot; ${escapeHtml(u.village || 'Kepri')}</td>
                                    <td>${escapeHtml(u.created_at ? new Date(u.created_at).toLocaleDateString('id-ID') : '-')}</td>
                                    <td>
                                        <button type="button" class="btn-sm btn-danger" data-del-user="${escapeHtml(u.id)}">Hapus</button>
                                    </td>
                                </tr>
                            `).join('') : `
                                <tr><td colspan="6" class="empty-cell">Belum ada pengguna yang mendaftar.</td></tr>
                            `}
                        </tbody>
                    </table>
                </div>
            </section>
        `;

        container.querySelectorAll('[data-del-user]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (!confirm('Hapus akun pengguna ini beserta progres belajarnya?')) return;
                deleteLocalUser(btn.dataset.delUser);
                renderActiveTab();
            });
        });
    }

    // 2. KELOLA KELAS
    function renderClassesTab(container) {
        const classes = getClasses();
        const materials = getMaterials();
        const quizzes = getQuizzes();
        const editing = editingClassId ? classes.find(c => c.id === editingClassId) : null;

        container.innerHTML = `
            <div class="admin-two-col">
                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">${editing ? 'Edit Kelas' : 'Tambah Kelas Baru'}</h2>
                            <p class="panel-card-sub">Perubahan langsung tampil di halaman Kelas Saya pengguna.</p>
                        </div>
                    </div>
                    <form id="classForm" class="panel-form">
                        <div class="form-row-2">
                            <div class="f-group">
                                <label>Kode Modul</label>
                                <input type="text" class="f-input" id="clsCode" value="${escapeHtml(editing ? editing.code : `MODUL 0${classes.length + 1}`)}" required>
                            </div>
                            <div class="f-group">
                                <label>Durasi</label>
                                <input type="text" class="f-input" id="clsDuration" value="${escapeHtml(editing ? editing.duration : '3 Jam')}" required>
                            </div>
                        </div>
                        <div class="f-group">
                            <label>Judul Kelas</label>
                            <input type="text" class="f-input" id="clsTitle" value="${escapeHtml(editing ? editing.title : '')}" placeholder="Contoh: Pengelolaan Dana Desa" required>
                        </div>
                        <div class="form-row-2">
                            <div class="f-group">
                                <label>Tingkat</label>
                                <select class="f-select" id="clsLevel">
                                    ${['Dasar', 'Menengah', 'Lanjutan'].map(l => `<option ${editing && editing.level === l ? 'selected' : ''}>${l}</option>`).join('')}
                                </select>
                            </div>
                            <div class="f-group">
                                <label>Warna Banner</label>
                                <select class="f-select" id="clsTheme">
                                    <option value="green" ${editing && editing.theme === 'green' ? 'selected' : ''}>Hijau (Utama)</option>
                                    <option value="blue" ${editing && editing.theme === 'blue' ? 'selected' : ''}>Biru</option>
                                    <option value="teal" ${editing && editing.theme === 'teal' ? 'selected' : ''}>Teal</option>
                                    <option value="amber" ${editing && editing.theme === 'amber' ? 'selected' : ''}>Kuning Emas</option>
                                </select>
                            </div>
                        </div>
                        <div class="f-group">
                            <label>Deskripsi Singkat</label>
                            <textarea class="f-textarea" id="clsDesc" rows="3" placeholder="Ringkasan materi yang dipelajari..." required>${escapeHtml(editing ? editing.description : '')}</textarea>
                        </div>
                        <div style="display:flex; gap:8px;">
                            <button type="submit" class="btn-header btn-logout">${editing ? 'Simpan Perubahan' : '+ Tambah Kelas'}</button>
                            ${editing ? `<button type="button" class="btn-header btn-portal" id="btnCancelEditClass">Batal</button>` : ''}
                        </div>
                    </form>
                </section>

                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">Daftar Kelas (${classes.length})</h2>
                            <p class="panel-card-sub">Kelola seluruh kelas pembelajaran SILENTUR.</p>
                        </div>
                    </div>
                    <div class="table-wrap">
                        <table class="users-table">
                            <thead>
                                <tr>
                                    <th>Modul</th>
                                    <th>Judul</th>
                                    <th>Tingkat</th>
                                    <th>Isi</th>
                                    <th>Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${classes.map(c => {
                                    const mCount = materials.filter(m => m.classId === c.id).length;
                                    const qCount = quizzes.filter(q => q.classId === c.id).length;
                                    return `
                                    <tr>
                                        <td><strong>${escapeHtml(c.code)}</strong></td>
                                        <td>${escapeHtml(c.title)}</td>
                                        <td><span class="count-pill">${escapeHtml(c.level)}</span></td>
                                        <td>${mCount} materi &middot; ${qCount} kuis</td>
                                        <td style="display:flex; gap:6px;">
                                            <button type="button" class="btn-sm" data-edit-cls="${escapeHtml(c.id)}">Edit</button>
                                            <button type="button" class="btn-sm btn-danger" data-del-cls="${escapeHtml(c.id)}">Hapus</button>
                                        </td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        `;

        document.getElementById('classForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const list = getClasses();
            const payload = {
                code: document.getElementById('clsCode').value.trim(),
                duration: document.getElementById('clsDuration').value.trim(),
                title: document.getElementById('clsTitle').value.trim(),
                level: document.getElementById('clsLevel').value,
                theme: document.getElementById('clsTheme').value,
                description: document.getElementById('clsDesc').value.trim()
            };

            if (editingClassId) {
                const idx = list.findIndex(c => c.id === editingClassId);
                if (idx !== -1) list[idx] = { ...list[idx], ...payload };
                editingClassId = null;
            } else {
                list.push({ id: 'cls-' + Date.now(), ...payload });
            }
            saveClasses(list);
            renderActiveTab();
        });

        const cancelBtn = document.getElementById('btnCancelEditClass');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                editingClassId = null;
                renderActiveTab();
            });
        }

        container.querySelectorAll('[data-edit-cls]').forEach(btn => {
            btn.addEventListener('click', () => {
                editingClassId = btn.dataset.editCls;
                renderActiveTab();
            });
        });

        container.querySelectorAll('[data-del-cls]').forEach(btn => {
            btn.addEventListener('click', () => {
                const id = btn.dataset.delCls;
                saveClasses(getClasses().filter(c => c.id !== id));
                saveMaterials(getMaterials().filter(m => m.classId !== id));
                saveQuizzes(getQuizzes().filter(q => q.classId !== id));
                if (editingClassId === id) editingClassId = null;
                renderActiveTab();
            });
        });
    }

    // 3. KELOLA MATERI
    function renderMaterialsTab(container) {
        const classes = getClasses();
        const materials = getMaterials();

        container.innerHTML = `
            <div class="admin-two-col">
                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">Tambah Materi Baru</h2>
                            <p class="panel-card-sub">Materi langsung tersedia di kelas &amp; menu Materi pengguna.</p>
                        </div>
                    </div>
                    <form id="materialForm" class="panel-form">
                        <div class="f-group">
                            <label>Pilih Kelas</label>
                            <select class="f-select" id="matClassId" required>
                                ${classes.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="f-group">
                            <label>Judul Materi</label>
                            <input type="text" class="f-input" id="matTitle" placeholder="Contoh: Penyusunan RKPDes Tahun Berjalan" required>
                        </div>
                        <div class="form-row-2">
                            <div class="f-group">
                                <label>Tipe</label>
                                <select class="f-select" id="matType">
                                    <option>Regulasi</option>
                                    <option>Panduan</option>
                                    <option>Bacaan</option>
                                </select>
                            </div>
                            <div class="f-group">
                                <label>Durasi Baca</label>
                                <input type="text" class="f-input" id="matDuration" value="25 Menit" required>
                            </div>
                        </div>
                        <div class="f-group">
                            <label>Ringkasan</label>
                            <input type="text" class="f-input" id="matSummary" placeholder="Ringkasan singkat..." required>
                        </div>
                        <div class="f-group">
                            <label>Isi Materi Lengkap</label>
                            <textarea class="f-textarea" id="matContent" rows="4" placeholder="Tuliskan isi materi pembelajaran..." required></textarea>
                        </div>
                        <button type="submit" class="btn-header btn-logout">+ Tambah Materi</button>
                    </form>
                </section>

                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">Daftar Materi (${materials.length})</h2>
                            <p class="panel-card-sub">Materi pembelajaran aktif di semua kelas.</p>
                        </div>
                    </div>
                    <div class="table-wrap">
                        <table class="users-table">
                            <thead>
                                <tr>
                                    <th>Judul</th>
                                    <th>Kelas</th>
                                    <th>Tipe</th>
                                    <th>Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${materials.map(m => {
                                    const cls = classes.find(c => c.id === m.classId);
                                    return `
                                    <tr>
                                        <td><strong>${escapeHtml(m.title)}</strong></td>
                                        <td>${cls ? escapeHtml(cls.code) : '-'}</td>
                                        <td><span class="count-pill">${escapeHtml(m.type)}</span></td>
                                        <td><button type="button" class="btn-sm btn-danger" data-del-mat="${escapeHtml(m.id)}">Hapus</button></td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        `;

        document.getElementById('materialForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const list = getMaterials();
            list.push({
                id: 'mat-' + Date.now(),
                classId: document.getElementById('matClassId').value,
                title: document.getElementById('matTitle').value.trim(),
                type: document.getElementById('matType').value,
                duration: document.getElementById('matDuration').value.trim(),
                summary: document.getElementById('matSummary').value.trim(),
                content: document.getElementById('matContent').value.trim()
            });
            saveMaterials(list);
            renderActiveTab();
        });

        container.querySelectorAll('[data-del-mat]').forEach(btn => {
            btn.addEventListener('click', () => {
                saveMaterials(getMaterials().filter(m => m.id !== btn.dataset.delMat));
                renderActiveTab();
            });
        });
    }

    // 4. KELOLA KUIS
    function renderQuizzesTab(container) {
        const classes = getClasses();
        const quizzes = getQuizzes();

        container.innerHTML = `
            <div class="admin-two-col">
                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">Tambah Soal Kuis</h2>
                            <p class="panel-card-sub">Soal langsung muncul di menu Kuis dan Tugas pengguna.</p>
                        </div>
                    </div>
                    <form id="quizForm" class="panel-form">
                        <div class="f-group">
                            <label>Pilih Kelas</label>
                            <select class="f-select" id="qzClassId" required>
                                ${classes.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.code)} — ${escapeHtml(c.title)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="f-group">
                            <label>Pertanyaan</label>
                            <textarea class="f-textarea" id="qzQuestion" rows="2" placeholder="Tuliskan pertanyaan kuis..." required></textarea>
                        </div>
                        <div class="form-row-2">
                            <div class="f-group"><label>Pilihan A</label><input type="text" class="f-input" id="qzOpt0" required></div>
                            <div class="f-group"><label>Pilihan B</label><input type="text" class="f-input" id="qzOpt1" required></div>
                            <div class="f-group"><label>Pilihan C</label><input type="text" class="f-input" id="qzOpt2" required></div>
                            <div class="f-group"><label>Pilihan D</label><input type="text" class="f-input" id="qzOpt3" required></div>
                        </div>
                        <div class="f-group">
                            <label>Kunci Jawaban</label>
                            <select class="f-select" id="qzCorrect">
                                <option value="0">Pilihan A</option>
                                <option value="1">Pilihan B</option>
                                <option value="2">Pilihan C</option>
                                <option value="3">Pilihan D</option>
                            </select>
                        </div>
                        <div class="f-group">
                            <label>Pembahasan (Opsional)</label>
                            <input type="text" class="f-input" id="qzExplanation" placeholder="Penjelasan singkat jawaban benar">
                        </div>
                        <button type="submit" class="btn-header btn-logout">+ Tambah Soal</button>
                    </form>
                </section>

                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">Bank Soal Kuis (${quizzes.length})</h2>
                            <p class="panel-card-sub">Daftar pertanyaan evaluasi tiap modul.</p>
                        </div>
                    </div>
                    <div class="table-wrap">
                        <table class="users-table">
                            <thead>
                                <tr>
                                    <th>Kelas</th>
                                    <th>Pertanyaan</th>
                                    <th>Kunci</th>
                                    <th>Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${quizzes.map(q => {
                                    const cls = classes.find(c => c.id === q.classId);
                                    return `
                                    <tr>
                                        <td><strong>${cls ? escapeHtml(cls.code) : '-'}</strong></td>
                                        <td style="white-space:normal; min-width:220px;">${escapeHtml(q.question)}</td>
                                        <td>${escapeHtml(q.options[q.correctIndex] || '-')}</td>
                                        <td><button type="button" class="btn-sm btn-danger" data-del-qz="${escapeHtml(q.id)}">Hapus</button></td>
                                    </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </section>
            </div>
        `;

        document.getElementById('quizForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const list = getQuizzes();
            list.push({
                id: 'qz-' + Date.now(),
                classId: document.getElementById('qzClassId').value,
                question: document.getElementById('qzQuestion').value.trim(),
                options: [
                    document.getElementById('qzOpt0').value.trim(),
                    document.getElementById('qzOpt1').value.trim(),
                    document.getElementById('qzOpt2').value.trim(),
                    document.getElementById('qzOpt3').value.trim()
                ],
                correctIndex: Number(document.getElementById('qzCorrect').value),
                explanation: document.getElementById('qzExplanation').value.trim()
            });
            saveQuizzes(list);
            renderActiveTab();
        });

        container.querySelectorAll('[data-del-qz]').forEach(btn => {
            btn.addEventListener('click', () => {
                saveQuizzes(getQuizzes().filter(q => q.id !== btn.dataset.delQz));
                renderActiveTab();
            });
        });
    }

    // 5. PENGUMUMAN & FORUM
    function renderCommunityTab(container) {
        const announcements = getAnnouncements();
        const posts = getForumPosts();

        container.innerHTML = `
            <div class="admin-two-col">
                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">Kelola Pengumuman (${announcements.length})</h2>
                            <p class="panel-card-sub">Tampil di menu Pengumuman &amp; ikon Lonceng portal.</p>
                        </div>
                    </div>
                    <form id="annForm" class="panel-form" style="border-bottom:1px solid var(--border);">
                        <div class="f-group">
                            <label>Judul Pengumuman</label>
                            <input type="text" class="f-input" id="annTitle" placeholder="Contoh: Jadwal Bimtek Aparatur Desa" required>
                        </div>
                        <div class="f-group">
                            <label>Kategori</label>
                            <input type="text" class="f-input" id="annCat" value="Pengumuman Resmi" required>
                        </div>
                        <div class="f-group">
                            <label>Isi Pengumuman</label>
                            <textarea class="f-textarea" id="annBody" rows="3" required></textarea>
                        </div>
                        <button type="submit" class="btn-header btn-logout">+ Terbitkan Pengumuman</button>
                    </form>
                    <div class="panel-form">
                        ${announcements.map(a => `
                            <div class="mini-item">
                                <div>
                                    <strong>${escapeHtml(a.title)}</strong>
                                    <p style="font-size:12px; color:var(--text-muted); margin-top:2px;">${escapeHtml(a.body)}</p>
                                </div>
                                <button type="button" class="btn-sm btn-danger" data-del-ann="${escapeHtml(a.id)}">Hapus</button>
                            </div>
                        `).join('')}
                    </div>
                </section>

                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">Moderasi Forum (${posts.length})</h2>
                            <p class="panel-card-sub">Balas pertanyaan aparatur desa atau hapus topik.</p>
                        </div>
                    </div>
                    <div class="panel-form">
                        ${posts.map(p => `
                            <div class="mini-item" style="flex-direction:column; align-items:stretch;">
                                <div style="display:flex; justify-content:space-between; gap:8px;">
                                    <strong>${escapeHtml(p.title)}</strong>
                                    <button type="button" class="btn-sm btn-danger" data-del-post="${escapeHtml(p.id)}">Hapus</button>
                                </div>
                                <p style="font-size:12px; color:var(--text-muted);">${escapeHtml(p.author)} &middot; ${escapeHtml(p.body)}</p>
                                <form class="admin-reply-form" data-post-id="${escapeHtml(p.id)}" style="display:flex; gap:6px; margin-top:6px;">
                                    <input type="text" class="f-input" placeholder="Balas sebagai Admin Media..." required>
                                    <button type="submit" class="btn-sm">Balas</button>
                                </form>
                            </div>
                        `).join('')}
                    </div>
                </section>
            </div>
        `;

        document.getElementById('annForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const list = getAnnouncements();
            list.unshift({
                id: 'ann-' + Date.now(),
                title: document.getElementById('annTitle').value.trim(),
                category: document.getElementById('annCat').value.trim(),
                date: new Date().toISOString().slice(0, 10),
                author: 'Admin SILENTUR Kepri',
                body: document.getElementById('annBody').value.trim()
            });
            saveAnnouncements(list);
            renderActiveTab();
        });

        container.querySelectorAll('[data-del-ann]').forEach(btn => {
            btn.addEventListener('click', () => {
                saveAnnouncements(getAnnouncements().filter(a => a.id !== btn.dataset.delAnn));
                renderActiveTab();
            });
        });

        container.querySelectorAll('[data-del-post]').forEach(btn => {
            btn.addEventListener('click', () => {
                saveForumPosts(getForumPosts().filter(p => p.id !== btn.dataset.delPost));
                renderActiveTab();
            });
        });

        container.querySelectorAll('.admin-reply-form').forEach(form => {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const text = form.querySelector('input').value.trim();
                if (!text) return;
                const list = getForumPosts();
                const target = list.find(p => p.id === form.dataset.postId);
                if (target) {
                    target.replies = target.replies || [];
                    target.replies.push({
                        id: 'rep-' + Date.now(),
                        author: 'Admin Media',
                        role: 'admin',
                        date: new Date().toISOString().slice(0, 10),
                        body: text
                    });
                    saveForumPosts(list);
                    renderActiveTab();
                }
            });
        });
    }

    // 6. PENGATURAN SERTIFIKAT & TANDA TANGAN
    function renderCertificatesTab(container) {
        const cfg = getCertificateSettings();

        container.innerHTML = `
            <div class="admin-two-col">
                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">Pengaturan Sertifikat</h2>
                            <p class="panel-card-sub">Atur batas nilai minimal, redaksi, penandatangan, dan gambar tanda tangan sertifikat.</p>
                        </div>
                    </div>
                    <form id="certSettingsForm" class="panel-form">
                        <div class="form-row-2">
                            <div class="f-group">
                                <label for="certMinScore">Nilai Minimal Sertifikat (0 - 100)</label>
                                <input type="number" id="certMinScore" class="f-input" min="0" max="100" value="${escapeHtml(String(cfg.minScore))}" required>
                            </div>
                            <div class="f-group">
                                <label for="certIssueCity">Kota Terbit</label>
                                <input type="text" id="certIssueCity" class="f-input" value="${escapeHtml(cfg.issueCity)}" required>
                            </div>
                        </div>
                        <div class="f-group">
                            <label for="certHeaderTitle">Nama Instansi (Header)</label>
                            <input type="text" id="certHeaderTitle" class="f-input" value="${escapeHtml(cfg.headerTitle)}" required>
                        </div>
                        <div class="f-group">
                            <label for="certHeaderSub">Sub-Header Instansi</label>
                            <input type="text" id="certHeaderSub" class="f-input" value="${escapeHtml(cfg.headerSub)}" required>
                        </div>
                        <div class="f-group">
                            <label for="certTitleInput">Judul Sertifikat</label>
                            <input type="text" id="certTitleInput" class="f-input" value="${escapeHtml(cfg.certTitle)}" required>
                        </div>
                        <div class="form-row-2">
                            <div class="f-group">
                                <label for="certSignerTitle">Jabatan Penandatangan</label>
                                <input type="text" id="certSignerTitle" class="f-input" value="${escapeHtml(cfg.signerTitle)}" required>
                            </div>
                            <div class="f-group">
                                <label for="certSignerName">Nama Penandatangan</label>
                                <input type="text" id="certSignerName" class="f-input" value="${escapeHtml(cfg.signerName)}" required>
                            </div>
                        </div>
                        <div class="f-group">
                            <label>Upload Tanda Tangan (PNG/JPG/WebP/SVG, maks. 1 MB)</label>
                            <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap; margin-top:4px;">
                                <div style="width:160px; height:70px; border:1px dashed #cbd5e1; border-radius:8px; background:#f8fafc; display:flex; align-items:center; justify-content:center; overflow:hidden; padding:4px;">
                                    <img id="certSigPreview" src="${escapeHtml(cfg.signatureUrl)}" alt="Pratinjau Tanda Tangan"
                                        style="max-width:100%; max-height:100%; object-fit:contain; ${cfg.signatureUrl ? '' : 'display:none;'}">
                                    <span id="certSigEmpty" style="font-size:11px; color:#94a3b8; ${cfg.signatureUrl ? 'display:none;' : ''}">Belum ada TTD</span>
                                </div>
                                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                    <input type="file" id="certSigInput" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden>
                                    <button type="button" class="btn-sm" id="certSigPickBtn" style="background:#f1f5f9; color:var(--text); border:1px solid var(--border);">Pilih Tanda Tangan</button>
                                    <button type="button" class="btn-sm btn-danger" id="certSigRemoveBtn" style="${cfg.signatureUrl ? '' : 'display:none;'}">Hapus TTD</button>
                                </div>
                            </div>
                        </div>
                        <div id="certSettingsErr" style="font-size:12.5px; color:#b91c1c; display:none;"></div>
                        <div id="certSettingsMsg" style="font-size:12.5px; color:var(--green-dark); font-weight:600; display:none;">Pengaturan sertifikat berhasil disimpan.</div>
                        <div>
                            <button type="submit" class="btn-sm" id="certSaveBtn" style="padding:10px 18px; font-size:13px;">Simpan Pengaturan Sertifikat</button>
                        </div>
                    </form>
                </section>

                <section class="panel-card">
                    <div class="panel-card-head">
                        <div>
                            <h2 class="panel-card-title">Pratinjau Sertifikat</h2>
                            <p class="panel-card-sub">Tampilan sertifikat yang akan dilihat dan dicetak oleh peserta.</p>
                        </div>
                    </div>
                    <div style="padding:18px 22px 22px;">
                        <div id="certAdminPreview" style="border:5px double var(--green-dark); outline:2px solid #d4a017; outline-offset:-9px; padding:22px 18px; text-align:center; border-radius:10px; background:linear-gradient(180deg, #ffffff 0%, #f6fbf8 100%);"></div>
                    </div>
                </section>
            </div>
        `;

        const sigInput = document.getElementById('certSigInput');
        const sigPreview = document.getElementById('certSigPreview');
        const sigEmpty = document.getElementById('certSigEmpty');
        const sigPickBtn = document.getElementById('certSigPickBtn');
        const sigRemoveBtn = document.getElementById('certSigRemoveBtn');
        const errEl = document.getElementById('certSettingsErr');
        const msgEl = document.getElementById('certSettingsMsg');
        const saveBtn = document.getElementById('certSaveBtn');
        const previewBox = document.getElementById('certAdminPreview');

        let selectedSigFile = null;
        let removeSig = false;
        let activeSigSrc = cfg.signatureUrl || '';
        let sigObjectUrl = null;

        function updateCertPreview() {
            const headerTitle = document.getElementById('certHeaderTitle').value.trim() || cfg.headerTitle;
            const headerSub = document.getElementById('certHeaderSub').value.trim() || cfg.headerSub;
            const certTitle = document.getElementById('certTitleInput').value.trim() || cfg.certTitle;
            const issueCity = document.getElementById('certIssueCity').value.trim() || cfg.issueCity;
            const signerTitle = document.getElementById('certSignerTitle').value.trim() || cfg.signerTitle;
            const signerName = document.getElementById('certSignerName').value.trim() || cfg.signerName;
            const minScore = document.getElementById('certMinScore').value || cfg.minScore;

            previewBox.innerHTML = `
                <p style="font-size:10px; letter-spacing:1.2px; font-weight:700; color:var(--green-dark); margin:0;">${escapeHtml(headerTitle)}</p>
                <p style="font-size:9.5px; font-weight:600; color:var(--text-muted); margin:2px 0 10px;">${escapeHtml(headerSub)}</p>
                <h3 style="font-size:18px; font-weight:700; letter-spacing:1px; color:#0a6233; margin:0 0 4px;">${escapeHtml(certTitle)}</h3>
                <p style="font-size:10.5px; color:var(--text-soft); margin:0 0 12px;">Nomor: <strong>DK/2026/DK-01/CONTOH</strong></p>
                <p style="font-size:11px; color:var(--text-soft); margin:0 0 4px;">Diberikan dengan hormat kepada:</p>
                <div style="font-size:16px; font-weight:700; color:var(--green-dark); border-bottom:1.5px solid #d4a017; display:inline-block; padding:0 14px 2px; margin-bottom:4px;">Nama Peserta</div>
                <p style="font-size:11px; color:var(--text-muted); margin:2px 0 12px;">Aparatur Desa &middot; Provinsi Kepulauan Riau</p>
                <p style="font-size:11px; color:var(--text-soft); margin:0 0 4px;">Telah menyelesaikan pelatihan dengan nilai minimal <strong>${escapeHtml(String(minScore))}</strong>:</p>
                <p style="font-size:13px; font-weight:700; margin:0 0 16px;">Tata Kelola Pemerintahan Desa (DK-01)</p>
                <div style="display:flex; justify-content:flex-end;">
                    <div style="text-align:center; min-width:170px;">
                        <div style="font-size:10.5px; color:var(--text-muted);">${escapeHtml(issueCity)}, 10 Des 2026</div>
                        <div style="font-size:10.5px; font-weight:600; color:var(--text); margin-bottom:6px;">${escapeHtml(signerTitle)}</div>
                        ${activeSigSrc
                            ? `<img src="${escapeHtml(activeSigSrc)}" alt="Tanda Tangan" style="max-height:52px; max-width:150px; object-fit:contain; display:block; margin:4px auto;">`
                            : '<div style="height:44px;"></div>'}
                        <div style="font-size:11.5px; font-weight:700; color:var(--green-dark); text-decoration:underline;">${escapeHtml(signerName)}</div>
                    </div>
                </div>
            `;
        }

        updateCertPreview();

        ['certMinScore', 'certHeaderTitle', 'certHeaderSub', 'certTitleInput', 'certIssueCity', 'certSignerTitle', 'certSignerName']
            .forEach(id => document.getElementById(id).addEventListener('input', updateCertPreview));

        sigPickBtn.addEventListener('click', () => {
            errEl.style.display = 'none';
            sigInput.click();
        });

        sigInput.addEventListener('change', () => {
            errEl.style.display = 'none';
            msgEl.style.display = 'none';
            const file = sigInput.files && sigInput.files[0];
            if (!file) return;

            const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
            if (!allowed.includes(file.type)) {
                errEl.textContent = 'Format tanda tangan harus PNG, JPG, WebP, atau SVG.';
                errEl.style.display = 'block';
                sigInput.value = '';
                return;
            }
            if (file.size > MAX_AVATAR_BYTES) {
                errEl.textContent = 'Ukuran file tanda tangan maksimal 1 MB.';
                errEl.style.display = 'block';
                sigInput.value = '';
                return;
            }

            if (sigObjectUrl) URL.revokeObjectURL(sigObjectUrl);
            sigObjectUrl = URL.createObjectURL(file);
            selectedSigFile = file;
            removeSig = false;
            activeSigSrc = sigObjectUrl;
            sigPreview.src = activeSigSrc;
            sigPreview.style.display = 'block';
            sigEmpty.style.display = 'none';
            sigRemoveBtn.style.display = 'inline-flex';
            updateCertPreview();
        });

        sigRemoveBtn.addEventListener('click', () => {
            if (sigObjectUrl) {
                URL.revokeObjectURL(sigObjectUrl);
                sigObjectUrl = null;
            }
            selectedSigFile = null;
            removeSig = true;
            activeSigSrc = '';
            sigInput.value = '';
            sigPreview.src = '';
            sigPreview.style.display = 'none';
            sigEmpty.style.display = 'block';
            sigRemoveBtn.style.display = 'none';
            errEl.style.display = 'none';
            msgEl.style.display = 'none';
            updateCertPreview();
        });

        document.getElementById('certSettingsForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            errEl.style.display = 'none';
            msgEl.style.display = 'none';
            saveBtn.disabled = true;
            saveBtn.textContent = 'Menyimpan...';

            try {
                let signatureUrl = cfg.signatureUrl || '';
                if (selectedSigFile) {
                    signatureUrl = await uploadCertificateSignature(selectedSigFile);
                    selectedSigFile = null;
                } else if (removeSig) {
                    signatureUrl = '';
                }

                const saved = await saveCertificateSettings({
                    minScore: Number(document.getElementById('certMinScore').value),
                    headerTitle: document.getElementById('certHeaderTitle').value,
                    headerSub: document.getElementById('certHeaderSub').value,
                    certTitle: document.getElementById('certTitleInput').value,
                    issueCity: document.getElementById('certIssueCity').value,
                    signerTitle: document.getElementById('certSignerTitle').value,
                    signerName: document.getElementById('certSignerName').value,
                    signatureUrl
                });

                activeSigSrc = saved.signatureUrl || '';
                removeSig = false;
                updateCertPreview();
                msgEl.style.display = 'block';
            } catch (err) {
                errEl.textContent = err?.message || 'Gagal menyimpan pengaturan sertifikat.';
                errEl.style.display = 'block';
            } finally {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Simpan Pengaturan Sertifikat';
            }
        });
    }

    // ===== Init =====
    dbOnReady(() => {
        const session = getLocalSession();
        if (!session || !isAdminSession(session)) return;

        document.querySelectorAll('.admin-nav-btn[data-tab]').forEach(btn => {
            btn.addEventListener('click', () => setTab(btn.dataset.tab));
        });

        renderActiveTab();
    });
})();
