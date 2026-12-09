// Aplikasi Portal SILENTUR DESA KEPRI — Terhubung ke local-db.js & admin.html
(function () {
    let currentSession = null;
    let activeView = 'dashboard';
    let kelasLevelFilter = 'Semua';
    let materiClassFilter = 'all';

    function getCertMinScore() {
        return getCertificateSettings().minScore;
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatDate(iso) {
        if (!iso) return '-';
        try {
            return new Date(iso).toLocaleDateString('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
            });
        } catch {
            return iso;
        }
    }

    // ===== Modal Helpers =====
    function openModal(title, htmlContent) {
        const backdrop = document.getElementById('portalModalBackdrop');
        document.getElementById('portalModalTitle').textContent = title;
        document.getElementById('portalModalBody').innerHTML = htmlContent;
        backdrop.classList.add('open');
    }

    function closeModal() {
        document.getElementById('portalModalBackdrop').classList.remove('open');
    }

    // ===== Navigation / View Switcher =====
    function setActiveNavUI(viewName) {
        const sidebarMap = {
            dashboard: 'dashboard',
            kelas: 'kelas',
            materi: 'materi',
            kuis: 'kuis',
            nilai: 'nilai',
            forum: 'forum',
            sertifikat: 'sertifikat',
            riwayat: 'riwayat',
            profil: 'profil'
        };
        const topnavMap = {
            dashboard: 'dashboard',
            kelas: 'kelas',
            materi: 'materi',
            forum: 'forum',
            pengumuman: 'pengumuman',
            profil: 'profil'
        };

        document.querySelectorAll('.sidebar-nav .nav-item[data-view]').forEach(el => {
            el.classList.toggle('active', el.dataset.view === (sidebarMap[viewName] || ''));
        });

        document.querySelectorAll('.topnav a[data-view]').forEach(el => {
            el.classList.toggle('active', el.dataset.view === (topnavMap[viewName] || ''));
        });
    }

    function navigateTo(viewName) {
        activeView = viewName;
        setActiveNavUI(viewName);

        const dashEl = document.getElementById('view-dashboard');
        const dynEl = document.getElementById('view-dynamic');

        if (viewName === 'dashboard') {
            dynEl.classList.remove('active');
            dashEl.classList.add('active');
            syncDashboardSummary();
        } else {
            dashEl.classList.remove('active');
            dynEl.classList.add('active');
            renderDynamicView(viewName);
        }

        if (window.innerWidth <= 980) {
            const sb = document.getElementById('sidebar');
            const bd = document.getElementById('backdrop');
            if (sb) sb.classList.remove('open');
            if (bd) bd.classList.remove('show');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ===== Sync Dashboard Stats & Badge =====
    function syncDashboardSummary() {
        if (!currentSession) return;
        const classes = getClasses();
        const materials = getMaterials();
        const progress = getUserProgress(currentSession.id);
        const announcements = getAnnouncements();

        const enrolledCount = progress.enrolledClassIds.filter(id => classes.some(c => c.id === id)).length;
        const completedMatCount = progress.completedMaterialIds.filter(id => materials.some(m => m.id === id)).length;
        const quizVals = Object.values(progress.quizResults || {});
        const avgScore = quizVals.length
            ? (quizVals.reduce((acc, q) => acc + q.score, 0) / quizVals.length).toFixed(1)
            : '0.0';
        const isAdmin = isAdminSession(currentSession);
        const minScore = getCertMinScore();
        const certCount = isAdmin
            ? classes.length
            : quizVals.filter(q => (q.score || 0) >= minScore).length;

        const statEls = document.querySelectorAll('#view-dashboard .stat-card .stat-val');
        if (statEls.length >= 4) {
            statEls[0].textContent = String(enrolledCount);
            statEls[1].textContent = String(completedMatCount);
            statEls[2].textContent = String(avgScore);
            statEls[3].textContent = String(certCount);
        }

        const qbEls = document.querySelectorAll('#view-dashboard .quick-banner .qb-num');
        if (qbEls.length >= 4) {
            qbEls[0].textContent = String(enrolledCount);
            qbEls[1].textContent = String(completedMatCount);
            qbEls[2].textContent = String(avgScore);
            qbEls[3].textContent = String(certCount);
        }

        const badge = document.querySelector('.bell .badge');
        if (badge) {
            badge.textContent = String(announcements.length);
        }
    }

    // ===== Render Views =====
    function renderDynamicView(viewName) {
        const container = document.getElementById('view-dynamic');
        switch (viewName) {
            case 'kelas':
                renderKelasSaya(container);
                break;
            case 'materi':
                renderMateri(container);
                break;
            case 'kuis':
                renderKuis(container);
                break;
            case 'nilai':
                renderNilai(container);
                break;
            case 'forum':
                renderForum(container);
                break;
            case 'sertifikat':
                renderSertifikat(container);
                break;
            case 'riwayat':
                renderRiwayat(container);
                break;
            case 'profil':
                renderProfil(container);
                break;
            case 'pengumuman':
                renderPengumuman(container);
                break;
            default:
                navigateTo('dashboard');
        }
    }

    // 1. KELAS SAYA (Sesuai Referensi Gambar + Terhubung Admin)
    function renderKelasSaya(container) {
        const classes = getClasses();
        const materials = getMaterials();
        const quizzes = getQuizzes();
        const progress = getUserProgress(currentSession.id);

        const enrolledIds = new Set(progress.enrolledClassIds);
        const enrolledCount = classes.filter(c => enrolledIds.has(c.id)).length;
        const availableCount = classes.length - enrolledCount;

        const levels = ['Semua', 'Dasar', 'Menengah', 'Lanjutan'];
        const filtered = kelasLevelFilter === 'Semua'
            ? classes
            : classes.filter(c => c.level === kelasLevelFilter);

        const enrolledList = filtered.filter(c => enrolledIds.has(c.id));
        const availableList = filtered.filter(c => !enrolledIds.has(c.id));

        function buildCard(cls, isEnrolled) {
            const matCount = materials.filter(m => m.classId === cls.id).length;
            const qzCount = quizzes.filter(q => q.classId === cls.id).length;
            const pct = isEnrolled ? getClassCompletionPercent(currentSession.id, cls.id) : 0;
            const themeClass = `theme-${cls.theme || 'green'}`;

            return `
            <article class="kelas-card">
                <div class="kelas-banner ${themeClass}">
                    <div class="kelas-banner-top">
                        <div class="kelas-banner-title-wrap">
                            <span class="kelas-check-box" aria-hidden="true">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M20 6L9 17l-5-5"/></svg>
                            </span>
                            <div class="kelas-banner-title">${escapeHtml(cls.title)}</div>
                        </div>
                        <span class="kelas-status-badge">${isEnrolled ? 'Terdaftar' : 'Tersedia'}</span>
                    </div>
                    <div class="kelas-banner-bottom">
                        <span class="kelas-level-pill ${escapeHtml(cls.level)}">${escapeHtml(cls.level)}</span>
                        <span class="kelas-module-caption">${escapeHtml(cls.code)} &middot; SILENTUR DESA KEPRI</span>
                    </div>
                </div>
                <div class="kelas-card-body">
                    <h3 class="kelas-card-name">${escapeHtml(cls.title)}</h3>
                    <p class="kelas-card-desc">${escapeHtml(cls.description)}</p>
                    <div class="kelas-meta-row">
                        <span class="kelas-meta-item">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
                            ${escapeHtml(cls.duration)}
                        </span>
                        <span class="kelas-meta-item">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                            ${matCount} materi
                        </span>
                        <span class="kelas-meta-item">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3 8-8"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                            ${qzCount} kuis
                        </span>
                    </div>
                    <div class="kelas-progress-row">
                        <div class="kelas-progress-track">
                            <div class="kelas-progress-fill" style="width:${pct}%"></div>
                        </div>
                        <span class="kelas-progress-pct">${pct}%</span>
                    </div>
                    ${isEnrolled
                        ? `<button type="button" class="kelas-cta" data-open-class="${escapeHtml(cls.id)}">Lihat Kelas &rarr;</button>`
                        : `<button type="button" class="kelas-cta" data-enroll-class="${escapeHtml(cls.id)}">Ikuti Kelas &rarr;</button>`}
                </div>
            </article>`;
        }

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M4 5a2 2 0 0 1 2-2h7v18H6a2 2 0 0 1-2-2z"/><path d="M13 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/>
                    </svg>
                    <div>
                        <h1 class="panel-head-title">Kelas Saya</h1>
                        <p class="panel-head-sub">${enrolledCount} kelas diikuti &middot; ${availableCount} kelas tersedia untuk dijelajahi</p>
                    </div>
                </div>
                <button type="button" class="p-btn" id="btnAskAdminFromKelas">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    Tanya Admin
                </button>
            </div>

            <div class="filter-row">
                ${levels.map(lvl => `
                    <button type="button" class="filter-pill ${kelasLevelFilter === lvl ? 'active' : ''}" data-level="${lvl}">
                        ${lvl === 'Semua' ? 'Semua Tingkat' : lvl}
                    </button>
                `).join('')}
            </div>

            <h2 class="panel-section-label">Sedang Diikuti</h2>
            ${enrolledList.length
                ? `<div class="kelas-grid">${enrolledList.map(c => buildCard(c, true)).join('')}</div>`
                : `<div class="surface-card">Belum ada kelas diikuti pada filter tingkat ini.</div>`}

            ${availableList.length ? `
                <h2 class="panel-section-label">Kelas Tersedia</h2>
                <div class="kelas-grid">${availableList.map(c => buildCard(c, false)).join('')}</div>
            ` : ''}
        `;

        container.querySelectorAll('.filter-pill[data-level]').forEach(btn => {
            btn.addEventListener('click', () => {
                kelasLevelFilter = btn.dataset.level;
                renderKelasSaya(container);
            });
        });

        container.querySelectorAll('[data-open-class]').forEach(btn => {
            btn.addEventListener('click', () => openClassDetailModal(btn.dataset.openClass));
        });

        container.querySelectorAll('[data-enroll-class]').forEach(btn => {
            btn.addEventListener('click', () => {
                enrollUserInClass(currentSession.id, btn.dataset.enrollClass);
                renderKelasSaya(container);
                syncDashboardSummary();
            });
        });

        const askBtn = document.getElementById('btnAskAdminFromKelas');
        if (askBtn) {
            askBtn.addEventListener('click', () => navigateTo('forum'));
        }
    }

    function openClassDetailModal(classId) {
        const cls = getClasses().find(c => c.id === classId);
        if (!cls) return;
        const mats = getMaterials().filter(m => m.classId === classId);
        const quizzes = getQuizzes().filter(q => q.classId === classId);
        const progress = getUserProgress(currentSession.id);
        const pct = getClassCompletionPercent(currentSession.id, classId);

        const html = `
            <p style="color:var(--text-muted); margin-bottom:12px;">${escapeHtml(cls.description)}</p>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:16px;">
                <span class="tag-pill">${escapeHtml(cls.code)}</span>
                <span class="tag-pill blue">${escapeHtml(cls.level)}</span>
                <span class="tag-pill amber">${escapeHtml(cls.duration)}</span>
                <span class="tag-pill">Progres: ${pct}%</span>
            </div>
            <h3 style="font-size:14px; font-weight:700; margin-bottom:10px;">Daftar Materi (${mats.length})</h3>
            <div class="item-list" style="margin-bottom:18px;">
                ${mats.length ? mats.map(m => {
                    const done = progress.completedMaterialIds.includes(m.id);
                    return `
                    <div class="item-row">
                        <div class="item-row-main">
                            <div class="item-row-title">${escapeHtml(m.title)}</div>
                            <div class="item-row-meta">
                                <span class="tag-pill">${escapeHtml(m.type)}</span>
                                <span>${escapeHtml(m.duration)}</span>
                                <span>${done ? 'Selesai' : 'Belum dibaca'}</span>
                            </div>
                        </div>
                        <button type="button" class="p-btn ${done ? 'p-btn-outline-green' : 'p-btn-primary'}" data-read-mat="${escapeHtml(m.id)}">
                            ${done ? 'Baca Ulang' : 'Pelajari'}
                        </button>
                    </div>`;
                }).join('') : '<p style="color:var(--text-soft);">Belum ada materi untuk kelas ini.</p>'}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:12px; border-top:1px solid var(--border);">
                <span style="font-size:12.5px; color:var(--text-muted);">Evaluasi: ${quizzes.length} soal kuis tersedia</span>
                <button type="button" class="p-btn p-btn-primary" id="btnStartClassQuiz" ${quizzes.length ? '' : 'disabled'}>
                    Kerjakan Kuis Kelas
                </button>
            </div>
        `;

        openModal(cls.title, html);

        document.querySelectorAll('[data-read-mat]').forEach(btn => {
            btn.addEventListener('click', () => openMaterialModal(btn.dataset.readMat, classId));
        });

        const quizBtn = document.getElementById('btnStartClassQuiz');
        if (quizBtn && quizzes.length) {
            quizBtn.addEventListener('click', () => openQuizModal(classId));
        }
    }

    function openMaterialModal(materialId, returnToClassId) {
        const mat = getMaterials().find(m => m.id === materialId);
        if (!mat) return;
        const cls = getClasses().find(c => c.id === mat.classId);
        const progress = getUserProgress(currentSession.id);
        const done = progress.completedMaterialIds.includes(mat.id);

        const html = `
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
                <span class="tag-pill">${escapeHtml(mat.type)}</span>
                <span class="tag-pill blue">${escapeHtml(mat.duration)}</span>
                ${cls ? `<span class="tag-pill amber">${escapeHtml(cls.title)}</span>` : ''}
            </div>
            <p style="font-weight:600; color:var(--text); margin-bottom:10px;">${escapeHtml(mat.summary)}</p>
            <div style="background:#f8faf9; border:1px solid var(--border); border-radius:8px; padding:14px; line-height:1.7; color:var(--text); margin-bottom:16px;">
                ${escapeHtml(mat.content)}
            </div>
            <div style="display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap;">
                ${returnToClassId ? `<button type="button" class="p-btn" id="btnBackToClass">&larr; Kembali ke Kelas</button>` : '<span></span>'}
                <button type="button" class="p-btn ${done ? 'p-btn-outline-green' : 'p-btn-primary'}" id="btnToggleMatDone">
                    ${done ? 'Sudah Selesai (Klik untuk batal)' : 'Tandai Selesai'}
                </button>
            </div>
        `;

        openModal(mat.title, html);

        document.getElementById('btnToggleMatDone').addEventListener('click', () => {
            toggleMaterialComplete(currentSession.id, mat.id);
            syncDashboardSummary();
            if (activeView === 'kelas') renderKelasSaya(document.getElementById('view-dynamic'));
            if (activeView === 'materi') renderMateri(document.getElementById('view-dynamic'));
            openMaterialModal(mat.id, returnToClassId);
        });

        const backBtn = document.getElementById('btnBackToClass');
        if (backBtn) {
            backBtn.addEventListener('click', () => openClassDetailModal(returnToClassId));
        }
    }

    // 2. MATERI
    function renderMateri(container) {
        const classes = getClasses();
        const materials = getMaterials();
        const progress = getUserProgress(currentSession.id);

        const filtered = materiClassFilter === 'all'
            ? materials
            : materials.filter(m => m.classId === materiClassFilter);

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h12v16H4z"/><path d="M16 8h4v12h-4"/><path d="M7 8h6M7 12h6M7 16h4"/></svg>
                    <div>
                        <h1 class="panel-head-title">Materi Pembelajaran</h1>
                        <p class="panel-head-sub">Kumpulan bahan bacaan, regulasi desa, dan panduan teknis dari panel admin.</p>
                    </div>
                </div>
            </div>

            <div class="filter-row">
                <button type="button" class="filter-pill ${materiClassFilter === 'all' ? 'active' : ''}" data-mclass="all">Semua Kelas (${materials.length})</button>
                ${classes.map(c => `
                    <button type="button" class="filter-pill ${materiClassFilter === c.id ? 'active' : ''}" data-mclass="${escapeHtml(c.id)}">
                        ${escapeHtml(c.code)}
                    </button>
                `).join('')}
            </div>

            <div class="item-list">
                ${filtered.length ? filtered.map(m => {
                    const cls = classes.find(c => c.id === m.classId);
                    const done = progress.completedMaterialIds.includes(m.id);
                    return `
                    <div class="item-row">
                        <div class="item-row-main">
                            <div class="item-row-title">${escapeHtml(m.title)}</div>
                            <div class="item-row-meta">
                                <span class="tag-pill">${escapeHtml(m.type)}</span>
                                ${cls ? `<span>${escapeHtml(cls.title)}</span>` : ''}
                                <span>${escapeHtml(m.duration)}</span>
                                <span>${done ? '<strong style="color:var(--green-dark)">Selesai</strong>' : 'Belum dibaca'}</span>
                            </div>
                        </div>
                        <button type="button" class="p-btn ${done ? 'p-btn-outline-green' : 'p-btn-primary'}" data-open-mat="${escapeHtml(m.id)}">
                            ${done ? 'Buka Materi' : 'Baca Materi'}
                        </button>
                    </div>`;
                }).join('') : '<div class="surface-card">Belum ada materi pada kelas ini.</div>'}
            </div>
        `;

        container.querySelectorAll('[data-mclass]').forEach(btn => {
            btn.addEventListener('click', () => {
                materiClassFilter = btn.dataset.mclass;
                renderMateri(container);
            });
        });

        container.querySelectorAll('[data-open-mat]').forEach(btn => {
            btn.addEventListener('click', () => openMaterialModal(btn.dataset.openMat, null));
        });
    }

    // 3. KUIS DAN TUGAS
    function renderKuis(container) {
        const classes = getClasses();
        const quizzes = getQuizzes();
        const progress = getUserProgress(currentSession.id);

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3 8-8"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                    <div>
                        <h1 class="panel-head-title">Kuis dan Tugas</h1>
                        <p class="panel-head-sub">Kerjakan evaluasi tiap modul (batas lulus minimal nilai 70 untuk membuka sertifikat).</p>
                    </div>
                </div>
            </div>

            <div class="item-list">
                ${classes.map(cls => {
                    const qs = quizzes.filter(q => q.classId === cls.id);
                    const res = progress.quizResults[cls.id];
                    return `
                    <div class="item-row">
                        <div class="item-row-main">
                            <div class="item-row-title">${escapeHtml(cls.code)} — ${escapeHtml(cls.title)}</div>
                            <div class="item-row-meta">
                                <span>${qs.length} Soal Pilihan Ganda</span>
                                ${res
                                    ? `<span class="tag-pill ${res.passed ? '' : 'red'}">Nilai Terakhir: ${res.score} (${res.passed ? 'Lulus' : 'Belum Lulus'})</span>`
                                    : '<span class="tag-pill amber">Belum Dikerjakan</span>'}
                            </div>
                        </div>
                        <button type="button" class="p-btn p-btn-primary" data-start-quiz="${escapeHtml(cls.id)}" ${qs.length ? '' : 'disabled'}>
                            ${res ? 'Ulangi Kuis' : 'Mulai Kuis'}
                        </button>
                    </div>`;
                }).join('')}
            </div>
        `;

        container.querySelectorAll('[data-start-quiz]').forEach(btn => {
            btn.addEventListener('click', () => openQuizModal(btn.dataset.startQuiz));
        });
    }

    function openQuizModal(classId) {
        const cls = getClasses().find(c => c.id === classId);
        const qs = getQuizzes().filter(q => q.classId === classId);
        if (!cls || !qs.length) return;

        const html = `
            <form id="quizRunnerForm">
                ${qs.map((q, idx) => `
                    <div style="margin-bottom:18px; padding-bottom:14px; border-bottom:1px solid var(--border);">
                        <p style="font-weight:600; margin-bottom:10px;">${idx + 1}. ${escapeHtml(q.question)}</p>
                        ${q.options.map((opt, optIdx) => `
                            <label class="quiz-option">
                                <input type="radio" name="q_${idx}" value="${optIdx}" required>
                                <span>${escapeHtml(opt)}</span>
                            </label>
                        `).join('')}
                    </div>
                `).join('')}
                <button type="submit" class="p-btn p-btn-primary" style="width:100%; justify-content:center; padding:11px;">
                    Kirim Jawaban &amp; Lihat Nilai
                </button>
            </form>
        `;

        openModal(`Kuis: ${cls.title}`, html);

        document.getElementById('quizRunnerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            let correct = 0;
            const breakdown = qs.map((q, idx) => {
                const selected = Number(document.querySelector(`input[name="q_${idx}"]:checked`).value);
                const isRight = selected === q.correctIndex;
                if (isRight) correct++;
                return { q, selected, isRight };
            });

            const result = recordQuizResult(currentSession.id, classId, correct, qs.length);
            syncDashboardSummary();
            if (activeView === 'kuis') renderKuis(document.getElementById('view-dynamic'));

            const resultHtml = `
                <div style="text-align:center; padding:12px 0 18px; border-bottom:1px solid var(--border); margin-bottom:16px;">
                    <div style="font-size:32px; font-weight:700; color:${result.passed ? 'var(--green-dark)' : 'var(--red)'};">${result.score}</div>
                    <p style="font-weight:600; margin-top:4px;">${result.passed ? 'Selamat, Anda Lulus Kuis!' : 'Belum Memenuhi Batas Lulus (70)'}</p>
                    <p style="font-size:12.5px; color:var(--text-soft);">Benar ${result.correct} dari ${result.total} soal</p>
                </div>
                ${breakdown.map((b, i) => `
                    <div style="margin-bottom:12px; padding:10px 12px; border-radius:8px; background:${b.isRight ? '#ebf9f0' : '#fdecec'};">
                        <p style="font-weight:600; font-size:13px;">${i + 1}. ${escapeHtml(b.q.question)}</p>
                        <p style="font-size:12px; margin-top:4px;">Jawaban Benar: <strong>${escapeHtml(b.q.options[b.q.correctIndex])}</strong></p>
                        ${b.q.explanation ? `<p style="font-size:12px; color:var(--text-muted); margin-top:3px;">${escapeHtml(b.q.explanation)}</p>` : ''}
                    </div>
                `).join('')}
            `;
            openModal(`Hasil Kuis: ${cls.title}`, resultHtml);
        });
    }

    // 4. NILAI
    function renderNilai(container) {
        const classes = getClasses();
        const progress = getUserProgress(currentSession.id);
        const results = progress.quizResults || {};
        const entries = Object.values(results);
        const avg = entries.length ? (entries.reduce((a, b) => a + b.score, 0) / entries.length).toFixed(1) : '0.0';

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 17l6-6 4 4 7-7"/><path d="M14 8h6v6"/></svg>
                    <div>
                        <h1 class="panel-head-title">Rekap Nilai</h1>
                        <p class="panel-head-sub">Rata-rata nilai Anda saat ini: <strong>${avg}</strong> dari ${entries.length} kuis dikerjakan.</p>
                    </div>
                </div>
            </div>
            <div class="surface-card portal-table-wrap">
                <table class="portal-table">
                    <thead>
                        <tr>
                            <th>Modul / Kelas</th>
                            <th>Jawaban Benar</th>
                            <th>Nilai</th>
                            <th>Status</th>
                            <th>Tanggal</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${classes.map(cls => {
                            const r = results[cls.id];
                            return `
                            <tr>
                                <td><strong>${escapeHtml(cls.title)}</strong></td>
                                <td>${r ? `${r.correct} / ${r.total}` : '-'}</td>
                                <td><strong>${r ? r.score : '-'}</strong></td>
                                <td>${r ? `<span class="tag-pill ${r.passed ? '' : 'red'}">${r.passed ? 'Lulus' : 'Perlu Mengulang'}</span>` : '<span class="tag-pill amber">Belum Ada</span>'}</td>
                                <td>${r ? formatDate(r.date) : '-'}</td>
                            </tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    // 5. FORUM
    function renderForum(container) {
        const posts = getForumPosts();

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    <div>
                        <h1 class="panel-head-title">Forum Diskusi Aparatur</h1>
                        <p class="panel-head-sub">Ruang tanya jawab dan berbagi praktik baik antar aparatur desa &amp; admin DPMD.</p>
                    </div>
                </div>
                <button type="button" class="p-btn p-btn-primary" id="btnNewForumTopic">+ Buat Topik Baru</button>
            </div>

            ${posts.map(post => `
                <div class="surface-card">
                    <div style="display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
                        <div>
                            <h3 style="font-size:15px; font-weight:700;">${escapeHtml(post.title)}</h3>
                            <div class="item-row-meta" style="margin-top:3px;">
                                <span class="tag-pill">${escapeHtml(post.category)}</span>
                                <span>Oleh <strong>${escapeHtml(post.author)}</strong></span>
                                <span>${formatDate(post.date)}</span>
                            </div>
                        </div>
                    </div>
                    <p style="font-size:13px; color:var(--text-muted); line-height:1.6; margin-bottom:12px;">${escapeHtml(post.body)}</p>
                    ${post.replies && post.replies.length ? `
                        <div style="border-left:3px solid var(--green-bright); padding-left:12px; margin-bottom:12px; display:flex; flex-direction:column; gap:8px;">
                            ${post.replies.map(rep => `
                                <div style="background:#f6fbf8; padding:9px 12px; border-radius:8px; font-size:12.5px;">
                                    <strong>${escapeHtml(rep.author)}</strong>
                                    ${rep.role === 'admin' ? '<span class="tag-pill" style="margin-left:6px;">Admin</span>' : ''}
                                    <span style="color:var(--text-soft); margin-left:6px;">${formatDate(rep.date)}</span>
                                    <p style="margin-top:4px; color:var(--text);">${escapeHtml(rep.body)}</p>
                                </div>
                            `).join('')}
                        </div>
                    ` : ''}
                    <form class="reply-form" data-post-id="${escapeHtml(post.id)}" style="display:flex; gap:8px;">
                        <input type="text" class="p-input" placeholder="Tulis balasan Anda..." required>
                        <button type="submit" class="p-btn p-btn-outline-green">Balas</button>
                    </form>
                </div>
            `).join('')}
        `;

        document.getElementById('btnNewForumTopic').addEventListener('click', () => {
            openModal('Buat Topik Diskusi Baru', `
                <form id="newTopicForm">
                    <div class="p-form-group">
                        <label>Judul Topik</label>
                        <input type="text" class="p-input" id="topicTitle" placeholder="Contoh: Konsultasi penyusunan APBDes" required>
                    </div>
                    <div class="p-form-group">
                        <label>Kategori</label>
                        <select class="p-select" id="topicCategory">
                            <option>Administrasi Desa</option>
                            <option>Keuangan Desa</option>
                            <option>Perencanaan Pembangunan</option>
                            <option>BUMDesa &amp; Aset</option>
                            <option>Desa Digital</option>
                        </select>
                    </div>
                    <div class="p-form-group">
                        <label>Pertanyaan / Uraian</label>
                        <textarea class="p-textarea" id="topicBody" rows="4" placeholder="Tuliskan pertanyaan atau pengalaman Anda..." required></textarea>
                    </div>
                    <button type="submit" class="p-btn p-btn-primary">Terbitkan Topik</button>
                </form>
            `);

            document.getElementById('newTopicForm').addEventListener('submit', (e) => {
                e.preventDefault();
                const all = getForumPosts();
                all.unshift({
                    id: 'frm-' + Date.now(),
                    title: document.getElementById('topicTitle').value.trim(),
                    category: document.getElementById('topicCategory').value,
                    author: currentSession.full_name || currentSession.email,
                    date: new Date().toISOString().slice(0, 10),
                    body: document.getElementById('topicBody').value.trim(),
                    replies: []
                });
                saveForumPosts(all);
                closeModal();
                renderForum(container);
            });
        });

        container.querySelectorAll('.reply-form').forEach(form => {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const input = form.querySelector('input');
                const text = input.value.trim();
                if (!text) return;
                const all = getForumPosts();
                const target = all.find(p => p.id === form.dataset.postId);
                if (target) {
                    target.replies = target.replies || [];
                    target.replies.push({
                        id: 'rep-' + Date.now(),
                        author: currentSession.full_name || currentSession.email,
                        role: isAdminSession(currentSession) ? 'admin' : 'user',
                        date: new Date().toISOString().slice(0, 10),
                        body: text
                    });
                    saveForumPosts(all);
                    renderForum(container);
                }
            });
        });
    }

    // 6. SERTIFIKAT
    function renderSertifikat(container) {
        const classes = getClasses();
        const progress = getUserProgress(currentSession.id);
        const certCfg = getCertificateSettings();
        const minScore = certCfg.minScore;

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="6"/><path d="M9 14l-3 7 6-3 6 3-3-7"/></svg>
                    <div>
                        <h1 class="panel-head-title">Sertifikat Kompetensi</h1>
                        <p class="panel-head-sub">Sertifikat otomatis terbuka setelah Anda mencapai nilai kuis minimal ${minScore}.</p>
                    </div>
                </div>
            </div>

            <div class="two-col-grid">
                ${classes.map(cls => {
                    const isAdmin = isAdminSession(currentSession);
                    const res = progress.quizResults[cls.id];
                    const unlocked = isAdmin || Boolean(res && res.score >= minScore);
                    const unlockedText = res && res.score >= minScore
                        ? `Lulus dengan nilai <strong>${res.score}</strong> pada ${formatDate(res.date)}.`
                        : 'Akses khusus admin (tanpa nilai minimum).';
                    const lockedText = res
                        ? `Nilai Anda saat ini <strong>${res.score}</strong>. Capai nilai minimal <strong>${minScore}</strong> untuk mengakses sertifikat.`
                        : `Selesaikan kuis modul ini dengan nilai minimal <strong>${minScore}</strong> untuk mengakses sertifikat.`;
                    return `
                    <div class="cert-card ${unlocked ? '' : 'locked'}">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <span class="tag-pill ${unlocked ? '' : 'amber'}">${unlocked ? 'Terbit' : 'Terkunci'}</span>
                            <span style="font-size:11.5px; color:var(--text-soft);">${escapeHtml(cls.code)}</span>
                        </div>
                        <h3 style="font-size:15px; font-weight:700;">${escapeHtml(cls.title)}</h3>
                        <p style="font-size:12.5px; color:var(--text-muted);">
                            ${unlocked ? unlockedText : lockedText}
                        </p>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="p-btn ${unlocked ? 'p-btn-primary' : ''}" data-view-cert="${escapeHtml(cls.id)}">Lihat Sertifikat</button>
                            ${unlocked ? '' : `<button type="button" class="p-btn p-btn-primary" data-goto-quiz="${escapeHtml(cls.id)}">Kerjakan Kuis</button>`}
                        </div>
                    </div>`;
                }).join('')}
            </div>
        `;

        container.querySelectorAll('[data-view-cert]').forEach(btn => {
            btn.addEventListener('click', () => {
                const isAdmin = isAdminSession(currentSession);
                const cls = classes.find(c => c.id === btn.dataset.viewCert);
                const res = progress.quizResults[cls.id];

                if (!isAdmin && (!res || res.score < minScore)) {
                    const statusText = res
                        ? `Nilai evaluasi Anda untuk modul <strong>${escapeHtml(cls.title)}</strong> saat ini adalah <strong>${res.score}</strong>.`
                        : `Anda belum mengerjakan kuis evaluasi untuk modul <strong>${escapeHtml(cls.title)}</strong>.`;
                    openModal('Peringatan Akses Sertifikat', `
                        <div style="background:#fffbeb; border:1px solid #fcd34d; border-radius:10px; padding:16px; color:#92400e;">
                            <p style="font-weight:700; font-size:14px; margin:0 0 6px;">Sertifikat Belum Dapat Diakses</p>
                            <p style="font-size:13px; margin:0 0 8px;">${statusText}</p>
                            <p style="font-size:13px; margin:0;">Nilai minimal untuk membuka dan mengakses sertifikat adalah <strong>${minScore}</strong>. Silakan kerjakan ulang kuis untuk mencapai nilai ${minScore}.</p>
                        </div>
                        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                            <button type="button" class="p-btn" id="certWarnCloseBtn">Tutup</button>
                            <button type="button" class="p-btn p-btn-primary" id="certWarnQuizBtn">Kerjakan Kuis Sekarang</button>
                        </div>
                    `);
                    document.getElementById('certWarnCloseBtn')?.addEventListener('click', closeModal);
                    document.getElementById('certWarnQuizBtn')?.addEventListener('click', () => openQuizModal(cls.id));
                    return;
                }

                const certDateIso = res?.date || new Date().toISOString();
                const certScoreText = res?.score !== undefined ? String(res.score) : '-';
                const certYear = new Date(certDateIso).getFullYear();
                const shortUid = String(currentSession.id || 'USER').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
                const certNumber = `DK/${certYear}/${cls.code}/${shortUid}`;

                openModal('Sertifikat Kompetensi', `
                    <div id="certPrintableArea" style="position:relative; border:6px double var(--green-dark); outline:2px solid #d4a017; outline-offset:-11px; padding:28px 26px 24px; text-align:center; border-radius:10px; background:linear-gradient(180deg, #ffffff 0%, #f6fbf8 100%);">
                        <div style="display:flex; align-items:center; justify-content:center; gap:14px; margin-bottom:10px;">
                            <div class="logo-kepri-bg" style="width:42px; height:46px; background-size:contain; background-repeat:no-repeat; background-position:center;" role="img" aria-label="Logo Provinsi Kepulauan Riau"></div>
                            <div class="logo-silentur-bg" style="width:46px; height:46px; background-size:contain; background-repeat:no-repeat; background-position:center;" role="img" aria-label="Logo SILENTUR DESA KEPRI"></div>
                        </div>
                        <p style="font-size:11px; letter-spacing:1.4px; font-weight:700; color:var(--green-dark); margin:0;">${escapeHtml(certCfg.headerTitle)}</p>
                        <p style="font-size:10.5px; letter-spacing:0.8px; font-weight:600; color:var(--text-muted); margin:2px 0 12px;">${escapeHtml(certCfg.headerSub)}</p>
                        <h2 style="font-size:24px; font-weight:700; letter-spacing:1.5px; color:#0a6233; margin:0 0 4px;">${escapeHtml(certCfg.certTitle)}</h2>
                        <p style="font-size:11.5px; color:var(--text-soft); margin:0 0 16px;">Nomor: <strong>${escapeHtml(certNumber)}</strong></p>

                        <p style="font-size:12.5px; color:var(--text-soft); margin:0 0 6px;">Diberikan dengan hormat kepada:</p>
                        <div style="font-size:22px; font-weight:700; color:var(--green-dark); margin-bottom:4px; border-bottom:1.5px solid #d4a017; display:inline-block; padding:0 18px 4px;">
                            ${escapeHtml(currentSession.full_name || currentSession.email)}
                        </div>
                        <p style="font-size:12.5px; color:var(--text-muted); margin:6px 0 16px;">
                            ${escapeHtml(currentSession.position || 'Aparatur Desa')} &middot; ${escapeHtml(currentSession.village || 'Provinsi Kepulauan Riau')}
                        </p>

                        <p style="font-size:12.5px; color:var(--text-soft); margin:0 0 6px;">Telah menyelesaikan dan lulus evaluasi pelatihan pada portal <strong>SILENTUR DESA KEPRI</strong>:</p>
                        <p style="font-size:15.5px; font-weight:700; color:#1f2937; margin:0 0 10px;">${escapeHtml(cls.title)} (${escapeHtml(cls.code)})</p>
                        <p style="font-size:12px; color:var(--text-soft); margin:0 0 22px;">
                            Nilai Evaluasi: <strong style="color:var(--green-dark);">${escapeHtml(certScoreText)}</strong> &middot; Tanggal Lulus: <strong>${escapeHtml(formatDate(certDateIso))}</strong>
                        </p>

                        <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:16px; margin-top:12px; padding-top:10px; text-align:left;">
                            <div style="font-size:11px; color:var(--text-soft); line-height:1.5;">
                                <div>Diterbitkan secara elektronik oleh</div>
                                <div><strong>Portal SILENTUR DESA KEPRI</strong></div>
                            </div>
                            <div style="text-align:center; min-width:210px;">
                                <div style="font-size:11.5px; color:var(--text-muted);">${escapeHtml(certCfg.issueCity)}, ${escapeHtml(formatDate(certDateIso))}</div>
                                <div style="font-size:11.5px; font-weight:600; color:var(--text); margin-bottom:6px;">${escapeHtml(certCfg.signerTitle)}</div>
                                ${certCfg.signatureUrl
                                    ? `<img src="${escapeHtml(certCfg.signatureUrl)}" alt="Tanda Tangan" style="max-height:60px; max-width:170px; object-fit:contain; display:block; margin:4px auto;">`
                                    : '<div style="height:42px;"></div>'}
                                <div style="font-size:12.5px; font-weight:700; color:var(--green-dark); text-decoration:underline;">${escapeHtml(certCfg.signerName)}</div>
                            </div>
                        </div>
                    </div>
                    <div class="cert-print-actions" style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px;">
                        <button type="button" class="p-btn" id="certCloseBtn">Tutup</button>
                        <button type="button" class="p-btn p-btn-primary" id="certPrintBtn">Cetak / Simpan PDF</button>
                    </div>
                `);

                document.getElementById('certPrintBtn')?.addEventListener('click', () => window.print());
                document.getElementById('certCloseBtn')?.addEventListener('click', closeModal);
            });
        });

        container.querySelectorAll('[data-goto-quiz]').forEach(btn => {
            btn.addEventListener('click', () => openQuizModal(btn.dataset.gotoQuiz));
        });
    }

    // 7. RIWAYAT BELAJAR
    function renderRiwayat(container) {
        const progress = getUserProgress(currentSession.id);
        const history = progress.history || [];

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
                    <div>
                        <h1 class="panel-head-title">Riwayat Belajar</h1>
                        <p class="panel-head-sub">Catatan aktivitas belajar, materi yang diselesaikan, dan hasil kuis Anda.</p>
                    </div>
                </div>
            </div>
            <div class="surface-card">
                ${history.length ? `
                    <div class="item-list">
                        ${history.map(item => `
                            <div class="item-row">
                                <div class="item-row-main">
                                    <div class="item-row-title">${escapeHtml(item.title)}</div>
                                    <div class="item-row-meta">
                                        <span class="tag-pill">${escapeHtml(item.action)}</span>
                                        <span>${formatDate(item.date)}</span>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                ` : '<p style="color:var(--text-muted);">Belum ada riwayat aktivitas. Mulailah membaca materi atau mengerjakan kuis.</p>'}
            </div>
        `;
    }

    // 8. PROFIL
    function renderProfil(container) {
        const headerAvatar = document.getElementById('headerUserAvatar');
        const defaultAvatarSrc = headerAvatar?.dataset.defaultSrc || headerAvatar?.getAttribute('src') || '';
        const initialAvatarSrc = currentSession.avatar_url || defaultAvatarSrc;

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 14 0v1"/></svg>
                    <div>
                        <h1 class="panel-head-title">Profil Pengguna</h1>
                        <p class="panel-head-sub">Kelola identitas aparatur desa Anda yang tampil di portal dan sertifikat.</p>
                    </div>
                </div>
            </div>
            <div class="surface-card" style="max-width:560px;">
                <form id="profileForm">
                    <div class="p-form-group">
                        <label>Foto Profil</label>
                        <div style="display:flex; align-items:center; gap:16px; flex-wrap:wrap; margin-top:4px;">
                            <img id="profAvatarPreview" src="${escapeHtml(initialAvatarSrc)}" alt="Foto Profil"
                                style="width:76px; height:76px; border-radius:50%; object-fit:cover; border:2px solid var(--border); background:#f1f5f9;">
                            <div style="display:flex; flex-direction:column; gap:8px;">
                                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                    <input type="file" id="profAvatarInput" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
                                    <button type="button" class="p-btn p-btn-outline" id="profAvatarPickBtn">Pilih Foto</button>
                                    <button type="button" class="p-btn p-btn-outline" id="profAvatarRemoveBtn" style="color:#b91c1c; ${currentSession.avatar_url ? '' : 'display:none;'}">Hapus Foto</button>
                                </div>
                                <span style="font-size:12px; color:var(--text-muted);">Format JPG, PNG, WebP, atau GIF. Maksimal 1 MB.</span>
                            </div>
                        </div>
                    </div>
                    <div class="p-form-group">
                        <label for="profName">Nama Lengkap</label>
                        <input type="text" class="p-input" id="profName" value="${escapeHtml(currentSession.full_name || '')}" required>
                    </div>
                    <div class="p-form-group">
                        <label for="profEmail">Email</label>
                        <input type="text" class="p-input" id="profEmail" value="${escapeHtml(currentSession.email || '')}" disabled>
                    </div>
                    <div class="p-form-group">
                        <label for="profPos">Jabatan</label>
                        <input type="text" class="p-input" id="profPos" value="${escapeHtml(currentSession.position || 'Aparatur Desa')}">
                    </div>
                    <div class="p-form-group">
                        <label for="profVillage">Asal Desa / Kabupaten</label>
                        <input type="text" class="p-input" id="profVillage" value="${escapeHtml(currentSession.village || 'Provinsi Kepulauan Riau')}">
                    </div>
                    <div id="profErr" style="font-size:12.5px; color:#b91c1c; margin-bottom:10px; display:none;"></div>
                    <div id="profMsg" style="font-size:12.5px; color:var(--green-dark); margin-bottom:10px; display:none;">Profil berhasil diperbarui.</div>
                    <button type="submit" class="p-btn p-btn-primary" id="profSaveBtn">Simpan Perubahan</button>
                </form>
            </div>
        `;

        const avatarPreview = document.getElementById('profAvatarPreview');
        const avatarInput = document.getElementById('profAvatarInput');
        const pickBtn = document.getElementById('profAvatarPickBtn');
        const removeBtn = document.getElementById('profAvatarRemoveBtn');
        const errEl = document.getElementById('profErr');
        const msgEl = document.getElementById('profMsg');
        const saveBtn = document.getElementById('profSaveBtn');

        let selectedFile = null;
        let removeAvatar = false;
        let previewObjectUrl = null;

        avatarPreview.addEventListener('error', () => {
            if (defaultAvatarSrc && avatarPreview.src !== defaultAvatarSrc) {
                avatarPreview.src = defaultAvatarSrc;
            }
        });

        pickBtn.addEventListener('click', () => {
            errEl.style.display = 'none';
            avatarInput.click();
        });

        avatarInput.addEventListener('change', () => {
            errEl.style.display = 'none';
            msgEl.style.display = 'none';
            const file = avatarInput.files && avatarInput.files[0];
            if (!file) return;

            if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
                errEl.textContent = 'Format foto harus JPG, PNG, WebP, atau GIF.';
                errEl.style.display = 'block';
                avatarInput.value = '';
                return;
            }
            if (file.size > MAX_AVATAR_BYTES) {
                const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
                errEl.textContent = `Ukuran foto (${sizeMb} MB) melebihi batas maksimal 1 MB.`;
                errEl.style.display = 'block';
                avatarInput.value = '';
                return;
            }

            if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = URL.createObjectURL(file);
            selectedFile = file;
            removeAvatar = false;
            avatarPreview.src = previewObjectUrl;
            removeBtn.style.display = 'inline-flex';
        });

        removeBtn.addEventListener('click', () => {
            if (previewObjectUrl) {
                URL.revokeObjectURL(previewObjectUrl);
                previewObjectUrl = null;
            }
            selectedFile = null;
            removeAvatar = true;
            avatarInput.value = '';
            avatarPreview.src = defaultAvatarSrc;
            removeBtn.style.display = 'none';
            errEl.style.display = 'none';
            msgEl.style.display = 'none';
        });

        document.getElementById('profileForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            errEl.style.display = 'none';
            msgEl.style.display = 'none';
            saveBtn.disabled = true;
            saveBtn.textContent = 'Menyimpan...';

            try {
                let nextAvatarUrl;
                if (selectedFile) {
                    nextAvatarUrl = await uploadProfileAvatar(currentSession.id, selectedFile);
                    selectedFile = null;
                } else if (removeAvatar) {
                    nextAvatarUrl = '';
                }

                const updated = updateUserProfile(currentSession.id, {
                    full_name: document.getElementById('profName').value,
                    position: document.getElementById('profPos').value,
                    village: document.getElementById('profVillage').value,
                    avatar_url: nextAvatarUrl
                });

                if (updated) {
                    currentSession = getLocalSession();
                    const greetingEl = document.getElementById('userGreetingName');
                    if (greetingEl) greetingEl.textContent = currentSession.full_name;
                    if (headerAvatar) {
                        headerAvatar.src = currentSession.avatar_url || defaultAvatarSrc;
                        headerAvatar.alt = `Foto ${currentSession.full_name}`;
                    }
                    removeAvatar = false;
                    removeBtn.style.display = currentSession.avatar_url ? 'inline-flex' : 'none';
                    msgEl.style.display = 'block';
                }
            } catch (err) {
                errEl.textContent = err?.message || 'Gagal mengunggah foto profil. Pastikan migrasi Supabase sudah dijalankan.';
                errEl.style.display = 'block';
            } finally {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Simpan Perubahan';
            }
        });
    }

    // 9. PENGUMUMAN
    function renderPengumuman(container) {
        const list = getAnnouncements();

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                    <div>
                        <h1 class="panel-head-title">Pengumuman Resmi</h1>
                        <p class="panel-head-sub">Informasi terbaru dari DPMD DU KCAPIL Provinsi Kepulauan Riau.</p>
                    </div>
                </div>
            </div>
            ${list.length ? list.map(a => `
                <div class="surface-card">
                    <div style="display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:6px;">
                        <h3 style="font-size:15px; font-weight:700;">${escapeHtml(a.title)}</h3>
                        <span class="tag-pill">${escapeHtml(a.category)}</span>
                    </div>
                    <p style="font-size:11.5px; color:var(--text-soft); margin-bottom:8px;">${escapeHtml(a.author)} &middot; ${formatDate(a.date)}</p>
                    <p style="font-size:13px; color:var(--text-muted); line-height:1.6;">${escapeHtml(a.body)}</p>
                </div>
            `).join('') : '<div class="surface-card">Belum ada pengumuman.</div>'}
        `;
    }

    // ===== Init =====
    dbOnReady(() => {
        currentSession = getLocalSession();
        if (!currentSession) return;

        syncDashboardSummary();

        // Sidebar navigation
        document.querySelectorAll('.sidebar-nav .nav-item[data-view]').forEach(el => {
            el.addEventListener('click', (e) => {
                e.preventDefault();
                navigateTo(el.dataset.view);
            });
        });

        // Topnav navigation
        document.querySelectorAll('.topnav a[data-view]').forEach(el => {
            el.addEventListener('click', (e) => {
                e.preventDefault();
                navigateTo(el.dataset.view);
            });
        });

        // Bell icon -> Pengumuman
        const bell = document.querySelector('.bell');
        if (bell) {
            bell.style.cursor = 'pointer';
            bell.addEventListener('click', () => navigateTo('pengumuman'));
        }

        // Dashboard action links
        document.querySelectorAll('[data-nav-target]').forEach(el => {
            el.addEventListener('click', (e) => {
                e.preventDefault();
                if (el.dataset.navTarget === 'sertifikat' && el.classList.contains('qb-cta') && currentSession && !isAdminSession(currentSession)) {
                    const minScore = getCertMinScore();
                    const progress = getUserProgress(currentSession.id);
                    const hasCert = Object.values(progress.quizResults || {}).some(q => (q.score || 0) >= minScore);
                    if (!hasCert) {
                        openModal('Peringatan Akses Sertifikat', `
                            <div style="background:#fffbeb; border:1px solid #fcd34d; border-radius:10px; padding:16px; color:#92400e;">
                                <p style="font-weight:700; font-size:14px; margin:0 0 6px;">Sertifikat Belum Tersedia</p>
                                <p style="font-size:13px; margin:0;">Anda belum memiliki modul dengan nilai minimal <strong>${minScore}</strong>. Selesaikan kuis evaluasi hingga mencapai nilai ${minScore} untuk dapat mengakses sertifikat.</p>
                            </div>
                            <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px; flex-wrap:wrap;">
                                <button type="button" class="p-btn" id="qbCertListBtn">Lihat Daftar Sertifikat</button>
                                <button type="button" class="p-btn p-btn-primary" id="qbCertQuizBtn">Kerjakan Kuis</button>
                            </div>
                        `);
                        document.getElementById('qbCertListBtn')?.addEventListener('click', () => {
                            closeModal();
                            navigateTo('sertifikat');
                        });
                        document.getElementById('qbCertQuizBtn')?.addEventListener('click', () => {
                            closeModal();
                            navigateTo('kuis');
                        });
                        return;
                    }
                }
                navigateTo(el.dataset.navTarget);
            });
        });

        // Modal close
        document.getElementById('portalModalClose').addEventListener('click', closeModal);
        document.getElementById('portalModalBackdrop').addEventListener('click', (e) => {
            if (e.target.id === 'portalModalBackdrop') closeModal();
        });
    });
})();
