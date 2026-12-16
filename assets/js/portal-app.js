// Aplikasi Portal SILENTUR DESA KEPRI — Terhubung ke local-db.js & admin.html
(function () {
    let currentSession = null;
    let activeView = 'dashboard';
    let kelasLevelFilter = 'Semua';
    let materiClassFilter = 'all';

    function getCertificateEligibility(userId) {
        const classes = getClasses();
        const materials = getMaterials();
        const quizzes = getQuizzes();
        const progress = getUserProgress(userId);
        const classesWithQuiz = classes.filter(c => quizzes.some(q => q.classId === c.id));

        const totalMaterials = materials.length;
        const completedMaterials = materials.filter(m => progress.completedMaterialIds.includes(m.id)).length;
        const totalQuizzes = classesWithQuiz.length;
        const completedQuizzes = classesWithQuiz.filter(c => Boolean(progress.quizResults[c.id])).length;

        const allMaterialsDone = totalMaterials === 0 || completedMaterials >= totalMaterials;
        const allQuizzesDone = totalQuizzes === 0 || completedQuizzes >= totalQuizzes;
        const hasContent = totalMaterials > 0 || totalQuizzes > 0;
        const unlocked = isAdminSession(currentSession) || (hasContent && allMaterialsDone && allQuizzesDone);

        return {
            totalMaterials,
            completedMaterials,
            totalQuizzes,
            completedQuizzes,
            unlocked
        };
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
            'profil-silentur': 'profil-silentur',
            'pengaduan-faq': 'pengaduan-faq',
            'kontak-layanan': 'kontak-layanan',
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
        const elig = getCertificateEligibility(currentSession.id);
        const certCount = elig.unlocked ? 1 : 0;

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
            case 'profil-silentur':
                renderProfilSilentur(container);
                break;
            case 'pengaduan-faq':
                renderPengaduanFaq(container);
                break;
            case 'kontak-layanan':
                renderKontakLayanan(container);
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

    // 6. SERTIFIKAT (1 PDF)
    function renderSertifikat(container) {
        const certCfg = getCertificateSettings();
        const elig = getCertificateEligibility(currentSession.id);
        const isAdmin = isAdminSession(currentSession);
        const hasPdf = Boolean(certCfg.certificatePdfUrl);

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="6"/><path d="M9 14l-3 7 6-3 6 3-3-7"/></svg>
                    <div>
                        <h1 class="panel-head-title">Sertifikat Kompetensi</h1>
                        <p class="panel-head-sub">Sertifikat otomatis terbuka setelah seluruh materi dan kuis selesai dikerjakan.</p>
                    </div>
                </div>
            </div>

            <div class="cert-card ${elig.unlocked ? '' : 'locked'}" style="max-width:620px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <span class="tag-pill ${elig.unlocked ? '' : 'amber'}">${elig.unlocked ? 'Terbuka' : 'Terkunci'}</span>
                    <span style="font-size:11.5px; color:var(--text-soft);">${escapeHtml(certCfg.headerSub)}</span>
                </div>
                <h3 style="font-size:17px; font-weight:700;">${escapeHtml(certCfg.certTitle)}</h3>
                <p style="font-size:12.5px; color:var(--text-muted);">
                    ${isAdmin
                        ? 'Akses khusus admin aktif (dapat melihat sertifikat kapan saja).'
                        : elig.unlocked
                            ? 'Selamat! Anda telah menyelesaikan seluruh materi dan kuis.'
                            : 'Selesaikan seluruh materi pembelajaran dan seluruh kuis kelas untuk membuka sertifikat.'}
                </p>
                <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10px; margin:6px 0 4px;">
                    <div style="background:#f8fafc; border:1px solid var(--border); border-radius:8px; padding:10px 12px;">
                        <div style="font-size:11px; color:var(--text-soft);">Materi Selesai</div>
                        <div style="font-size:15px; font-weight:700; color:var(--green-dark);">${elig.completedMaterials} / ${elig.totalMaterials}</div>
                    </div>
                    <div style="background:#f8fafc; border:1px solid var(--border); border-radius:8px; padding:10px 12px;">
                        <div style="font-size:11px; color:var(--text-soft);">Kuis Dikerjakan</div>
                        <div style="font-size:15px; font-weight:700; color:var(--green-dark);">${elig.completedQuizzes} / ${elig.totalQuizzes}</div>
                    </div>
                </div>
                <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px;">
                    <button type="button" class="p-btn ${elig.unlocked ? 'p-btn-primary' : ''}" id="openSingleCertBtn">Lihat Sertifikat (PDF)</button>
                    ${elig.unlocked ? '' : '<button type="button" class="p-btn p-btn-primary" id="certGoQuizBtn">Kerjakan Kuis</button>'}
                </div>
            </div>
        `;

        document.getElementById('certGoQuizBtn')?.addEventListener('click', () => navigateTo('kuis'));

        document.getElementById('openSingleCertBtn')?.addEventListener('click', () => {
            if (!elig.unlocked) {
                openModal('Peringatan Akses Sertifikat', `
                    <div style="background:#fffbeb; border:1px solid #fcd34d; border-radius:10px; padding:16px; color:#92400e;">
                        <p style="font-weight:700; font-size:14px; margin:0 0 6px;">Sertifikat Belum Dapat Diakses</p>
                        <p style="font-size:13px; margin:0 0 8px;">Sertifikat baru dapat diakses setelah seluruh materi dan kuis selesai dikerjakan.</p>
                        <p style="font-size:13px; margin:0;">Progres Anda saat ini: Materi <strong>${elig.completedMaterials}/${elig.totalMaterials}</strong> &middot; Kuis <strong>${elig.completedQuizzes}/${elig.totalQuizzes}</strong>.</p>
                    </div>
                    <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:16px; flex-wrap:wrap;">
                        <button type="button" class="p-btn" id="certWarnCloseBtn">Tutup</button>
                        <button type="button" class="p-btn" id="certWarnMatBtn">Buka Materi</button>
                        <button type="button" class="p-btn p-btn-primary" id="certWarnQuizBtn">Kerjakan Kuis</button>
                    </div>
                `);
                document.getElementById('certWarnCloseBtn')?.addEventListener('click', closeModal);
                document.getElementById('certWarnMatBtn')?.addEventListener('click', () => { closeModal(); navigateTo('materi'); });
                document.getElementById('certWarnQuizBtn')?.addEventListener('click', () => { closeModal(); navigateTo('kuis'); });
                return;
            }

            if (!hasPdf) {
                openModal('Sertifikat Belum Tersedia', `
                    <div style="background:#f8fafc; border:1px solid var(--border); border-radius:10px; padding:16px; color:var(--text-muted);">
                        <p style="font-weight:700; font-size:14px; color:var(--text); margin:0 0 6px;">File PDF Sertifikat Belum Diunggah</p>
                        <p style="font-size:13px; margin:0;">Admin belum mengunggah file PDF sertifikat. Silakan hubungi administrator.</p>
                    </div>
                    <div style="display:flex; justify-content:flex-end; margin-top:14px;">
                        <button type="button" class="p-btn p-btn-primary" id="certNoPdfCloseBtn">Tutup</button>
                    </div>
                `);
                document.getElementById('certNoPdfCloseBtn')?.addEventListener('click', closeModal);
                return;
            }

            const downloadName = certCfg.certificatePdfName || 'Sertifikat-SILENTUR-DesaKepri.pdf';
            openModal(certCfg.certTitle || 'Sertifikat Kompetensi', `
                <iframe src="${escapeHtml(certCfg.certificatePdfUrl)}" title="Sertifikat PDF"
                    style="width:100%; height:460px; border:1px solid var(--border); border-radius:10px; background:#fff;"></iframe>
                <div class="cert-print-actions" style="display:flex; justify-content:flex-end; gap:10px; margin-top:14px; flex-wrap:wrap;">
                    <button type="button" class="p-btn" id="certCloseBtn">Tutup</button>
                    <a href="${escapeHtml(certCfg.certificatePdfUrl)}" download="${escapeHtml(downloadName)}" target="_blank" rel="noopener"
                        class="p-btn p-btn-primary" style="text-decoration:none; display:inline-flex; align-items:center;">Unduh Sertifikat (PDF)</a>
                </div>
            `);
            document.getElementById('certCloseBtn')?.addEventListener('click', closeModal);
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

    // 10. PROFILE SILENTUR
    function renderProfilSilentur(container) {
        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 10h.01M15 10h.01M9 14h.01M15 14h.01"/><path d="M10 21v-4h4v4"/></svg>
                    <div>
                        <h1 class="panel-head-title">Profile SILENTUR DESA KEPRI</h1>
                        <p class="panel-head-sub">Informasi sistem, visi misi, fitur utama, manfaat, dan panduan akses portal.</p>
                    </div>
                </div>
            </div>

            <div class="silentur-hero">
                <span class="silentur-hero-badge">PROFIL SISTEM</span>
                <h2 class="silentur-hero-title">SILENTUR DESA KEPRI</h2>
                <p class="silentur-hero-sub">Sistem E-learning Aparatur Desa Provinsi Kepulauan Riau</p>
                <div class="silentur-hero-meta">
                    <span><strong>Pengelola:</strong> Dinas Pemberdayaan Masyarakat dan Desa (DPMD) Provinsi Kepulauan Riau</span>
                    <span class="silentur-tagline">“Belajar Lebih Mudah, Membangun Desa Lebih Maju”</span>
                </div>
            </div>

            <div class="two-col-grid">
                <div class="surface-card">
                    <h3 class="info-section-title"><span class="info-num-badge">1</span> Latar Belakang</h3>
                    <p style="font-size:13px; color:var(--text-muted); line-height:1.65;">
                        Provinsi Kepri terdiri dari banyak pulau dengan jarak yang jauh. Aparatur desa sering kesulitan ikut pelatihan tatap muka di Tanjungpinang / Batam karena biaya dan transportasi. SILENTUR hadir agar belajar bisa dari desa masing-masing, kapan saja, lewat HP / laptop.
                    </p>
                </div>

                <div class="surface-card">
                    <h3 class="info-section-title"><span class="info-num-badge">2</span> Visi</h3>
                    <p style="font-size:14px; font-weight:600; color:var(--text); line-height:1.6; background:#f4fbf7; border:1px solid #d5efe0; border-radius:8px; padding:14px;">
                        “Terwujudnya Aparatur Desa Kepri yang Kompeten, Profesional, dan Digital.”
                    </p>
                </div>

                <div class="surface-card">
                    <h3 class="info-section-title"><span class="info-num-badge">3</span> Misi</h3>
                    <ul class="info-list">
                        <li>Meningkatkan kapasitas Kepala Desa, Perangkat Desa, dan BPD</li>
                        <li>Menyediakan materi pembelajaran yang mudah diakses</li>
                        <li>Mengurangi biaya pelatihan dan perjalanan dinas</li>
                        <li>Membangun sistem sertifikasi yang terukur</li>
                    </ul>
                </div>

                <div class="surface-card">
                    <h3 class="info-section-title"><span class="info-num-badge">4</span> Sasaran Pengguna</h3>
                    <ul class="info-list">
                        <li>Kepala Desa / Lurah</li>
                        <li>Sekretaris Desa</li>
                        <li>Kaur dan Kasi Desa</li>
                        <li>BPD</li>
                        <li>Pendamping Desa</li>
                        <li>ASN Pembina Desa di DPMD / Kecamatan</li>
                    </ul>
                </div>

                <div class="surface-card">
                    <h3 class="info-section-title"><span class="info-num-badge">5</span> Fitur Utama</h3>
                    <ul class="info-list">
                        <li><strong>Materi Pembelajaran:</strong> Video, Modul PDF, dan E-book</li>
                        <li><strong>Kelas Online:</strong> Manajemen Keuangan Desa, Pengelolaan Aset Desa, Administrasi Desa, BUMDes, dan Pelayanan Publik</li>
                        <li><strong>Kuis &amp; Ujian Online:</strong> Otomatis dinilai</li>
                        <li><strong>Sertifikat Digital:</strong> Langsung terbit setelah lulus</li>
                        <li><strong>Forum Diskusi:</strong> Tanya jawab antar aparatur desa se-Kepri</li>
                        <li><strong>Dashboard Monitoring:</strong> Untuk Camat dan DPMD memantau progres belajar</li>
                    </ul>
                </div>

                <div class="surface-card">
                    <h3 class="info-section-title"><span class="info-num-badge">6</span> Manfaat</h3>
                    <ul class="info-list">
                        <li>Belajar tanpa harus meninggalkan desa</li>
                        <li>Materi selalu update sesuai regulasi terbaru</li>
                        <li>Ada bukti sertifikat untuk penilaian kinerja</li>
                        <li>Hemat anggaran pelatihan</li>
                    </ul>
                </div>
            </div>

            <div class="surface-card">
                <h3 class="info-section-title"><span class="info-num-badge">7</span> Cara Akses</h3>
                <div class="step-list">
                    <div class="step-box">
                        <span class="step-box-num">1</span>
                        <div style="font-size:13px; color:var(--text);">Buka website / aplikasi <strong>SILENTUR DESA KEPRI</strong></div>
                    </div>
                    <div class="step-box">
                        <span class="step-box-num">2</span>
                        <div style="font-size:13px; color:var(--text);">Login pakai <strong>NIK / Email Dinas</strong></div>
                    </div>
                    <div class="step-box">
                        <span class="step-box-num">3</span>
                        <div style="font-size:13px; color:var(--text);">Pilih <strong>kelas / modul</strong></div>
                    </div>
                    <div class="step-box">
                        <span class="step-box-num">4</span>
                        <div style="font-size:13px; color:var(--text);">Kerjakan <strong>kuis</strong>, lalu unduh <strong>sertifikat</strong></div>
                    </div>
                </div>
            </div>

            <div class="surface-card" style="margin-top:16px;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-bottom:12px;">
                    <div>
                        <h3 class="info-section-title" style="margin-bottom:2px;">
                            <svg style="width:18px; height:18px; color:var(--green-dark); flex-shrink:0;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                            Lokasi Kantor Pengelola (DPMD DUKCAPIL Provinsi Kepulauan Riau)
                        </h3>
                        <p style="font-size:12.5px; color:var(--text-soft);">Dinas Pemberdayaan Masyarakat dan Desa, Kependudukan dan Catatan Sipil Provinsi Kepulauan Riau</p>
                    </div>
                    <a href="https://maps.app.goo.gl/ZkzRCi4JMeKbF4Ew6" target="_blank" rel="noopener" class="p-btn p-btn-outline-green">Buka di Google Maps</a>
                </div>
                <div style="border-radius:10px; overflow:hidden; border:1px solid var(--border); background:#f4f6f5;">
                    <iframe
                        title="Lokasi DPMD DUKCAPIL Provinsi Kepulauan Riau"
                        src="https://www.google.com/maps?q=0.8756183,104.4443004&hl=id&z=16&output=embed"
                        width="100%"
                        height="320"
                        style="border:0; display:block;"
                        loading="lazy"
                        referrerpolicy="no-referrer-when-downgrade"
                        allowfullscreen>
                    </iframe>
                </div>
            </div>
        `;
    }

    // 11. LAYANAN PENGADUAN & FAQ
    function renderPengaduanFaq(container) {
        const storageKey = 'silentur_pengaduan_list';
        let tickets = [];
        try {
            tickets = JSON.parse(localStorage.getItem(storageKey) || '[]');
        } catch (e) {
            tickets = [];
        }

        const faqs = [
            {
                q: 'Bagaimana cara login ke portal SILENTUR DESA KEPRI?',
                a: 'Gunakan NIK atau Email Dinas yang telah terdaftar pada halaman login. Jika mengalami kendala akun, silakan sampaikan melalui formulir pengaduan di samping atau hubungi admin DPMD.'
            },
            {
                q: 'Apakah pembelajaran bisa diakses melalui HP dari desa pulau?',
                a: 'Ya. Portal SILENTUR DESA KEPRI dirancang responsif dan ringan sehingga dapat diakses melalui HP maupun laptop kapan saja tanpa perlu meninggalkan desa.'
            },
            {
                q: 'Kapan sertifikat digital dapat diunduh?',
                a: 'Sertifikat digital otomatis terbuka dan dapat diunduh setelah Anda menyelesaikan seluruh materi pembelajaran dan lulus kuis/ujian pada kelas terkait.'
            },
            {
                q: 'Apa saja topik kelas yang tersedia di SILENTUR?',
                a: 'Tersedia kelas Manajemen Keuangan Desa, Pengelolaan Aset Desa, Administrasi Desa, BUMDes, dan Pelayanan Publik yang diperbarui sesuai regulasi terbaru.'
            },
            {
                q: 'Bagaimana jika terdapat kendala teknis atau kesalahan data sertifikat?',
                a: 'Kirimkan laporan melalui formulir Layanan Pengaduan di halaman ini dengan memilih kategori yang sesuai agar segera ditindaklanjuti tim pengelola DPMD Provinsi Kepulauan Riau.'
            }
        ];

        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><path d="M4.93 4.93l4.24 4.24M14.83 14.83l4.24 4.24M14.83 9.17l4.24-4.24M4.93 19.07l4.24-4.24"/></svg>
                    <div>
                        <h1 class="panel-head-title">Layanan Pengaduan &amp; FAQ</h1>
                        <p class="panel-head-sub">Sampaikan kendala teknis maupun pertanyaan, atau lihat jawaban yang sering diajukan.</p>
                    </div>
                </div>
            </div>

            <div class="two-col-grid">
                <div class="surface-card">
                    <h3 class="info-section-title" style="margin-bottom:14px;">Formulir Layanan Pengaduan</h3>
                    <form id="pengaduanForm">
                        <div class="p-form-group">
                            <label for="pgNama">Nama Lengkap</label>
                            <input id="pgNama" class="p-input" type="text" required value="${escapeHtml(currentSession.full_name || '')}" placeholder="Nama lengkap Anda">
                        </div>
                        <div class="p-form-group">
                            <label for="pgJabatan">Jabatan / Asal Desa atau Kecamatan</label>
                            <input id="pgJabatan" class="p-input" type="text" required placeholder="Contoh: Sekretaris Desa / Kec. Bintan Timur">
                        </div>
                        <div class="p-form-group">
                            <label for="pgKategori">Kategori Pengaduan</label>
                            <select id="pgKategori" class="p-select">
                                <option value="Akun &amp; Login">Akun &amp; Login</option>
                                <option value="Materi &amp; Kelas">Materi &amp; Kelas</option>
                                <option value="Kuis &amp; Sertifikat">Kuis &amp; Sertifikat</option>
                                <option value="Kendala Teknis">Kendala Teknis</option>
                                <option value="Lainnya">Lainnya</option>
                            </select>
                        </div>
                        <div class="p-form-group">
                            <label for="pgPesan">Detail Pengaduan</label>
                            <textarea id="pgPesan" class="p-textarea" rows="4" required placeholder="Jelaskan kendala atau masukan Anda secara ringkas..."></textarea>
                        </div>
                        <button type="submit" class="p-btn p-btn-primary">Kirim Pengaduan</button>
                    </form>
                    <div id="pgListWrap" style="margin-top:18px;">
                        ${tickets.length ? `
                            <h4 style="font-size:13px; font-weight:700; margin-bottom:8px; color:var(--text);">Riwayat Pengaduan Anda</h4>
                            <div class="item-list">
                                ${tickets.slice(0, 5).map(t => `
                                    <div class="item-row">
                                        <div class="item-row-main">
                                            <div class="item-row-title">${escapeHtml(t.kategori)} — ${escapeHtml(t.jabatan)}</div>
                                            <div style="font-size:12.5px; color:var(--text-muted); margin-top:2px;">${escapeHtml(t.pesan)}</div>
                                            <div class="item-row-meta">
                                                <span class="tag-pill">${escapeHtml(t.status)}</span>
                                                <span>${formatDate(t.date)}</span>
                                            </div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        ` : ''}
                    </div>
                </div>

                <div class="surface-card">
                    <h3 class="info-section-title" style="margin-bottom:14px;">Pertanyaan yang Sering Diajukan (FAQ)</h3>
                    <div id="faqList">
                        ${faqs.map((item, idx) => `
                            <div class="faq-item ${idx === 0 ? 'open' : ''}">
                                <button type="button" class="faq-q">
                                    <span>${escapeHtml(item.q)}</span>
                                    <svg class="faq-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
                                </button>
                                <div class="faq-a">${escapeHtml(item.a)}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;

        container.querySelectorAll('.faq-q').forEach(btn => {
            btn.addEventListener('click', () => {
                btn.closest('.faq-item').classList.toggle('open');
            });
        });

        document.getElementById('pengaduanForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const nama = document.getElementById('pgNama').value.trim();
            const jabatan = document.getElementById('pgJabatan').value.trim();
            const kategori = document.getElementById('pgKategori').value;
            const pesan = document.getElementById('pgPesan').value.trim();
            if (!nama || !jabatan || !pesan) return;

            tickets.unshift({
                id: 'pg-' + Date.now(),
                nama,
                jabatan,
                kategori,
                pesan,
                status: 'Diterima',
                date: new Date().toISOString()
            });
            localStorage.setItem(storageKey, JSON.stringify(tickets));
            openModal('Pengaduan Terkirim', '<p style="font-size:13.5px; color:var(--text-muted);">Terima kasih. Pengaduan Anda telah dicatat dan akan segera ditindaklanjuti oleh tim pengelola SILENTUR DESA KEPRI.</p>');
            renderPengaduanFaq(container);
        });
    }

    // 12. KONTAK DAN LAYANAN
    function renderKontakLayanan(container) {
        container.innerHTML = `
            <div class="panel-head">
                <div class="panel-head-left">
                    <svg class="panel-head-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
                    <div>
                        <h1 class="panel-head-title">Kontak dan Layanan</h1>
                        <p class="panel-head-sub">Kanal komunikasi resmi dan layanan pendampingan DPMD Provinsi Kepulauan Riau.</p>
                    </div>
                </div>
            </div>

            <div class="two-col-grid">
                <div class="surface-card">
                    <h3 class="info-section-title" style="margin-bottom:14px;">Kontak Resmi Pengelola</h3>
                    <div class="contact-row">
                        <div class="contact-icon-wrap">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l7-4 7 4v14"/></svg>
                        </div>
                        <div>
                            <div style="font-size:13.5px; font-weight:700; color:var(--text);">Dinas Pemberdayaan Masyarakat dan Desa (DPMD)</div>
                            <div style="font-size:12.5px; color:var(--text-muted);">Provinsi Kepulauan Riau — Pengelola Resmi SILENTUR DESA KEPRI</div>
                        </div>
                    </div>

                    <div class="contact-row">
                        <div class="contact-icon-wrap">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
                        </div>
                        <div>
                            <div style="font-size:13.5px; font-weight:700; color:var(--text);">WhatsApp Helpdesk</div>
                            <div style="font-size:12.5px; color:var(--text-muted);"><a href="https://wa.me/6281313161895" target="_blank" rel="noopener" style="color:var(--green-dark); font-weight:600;">+62 813-1316-1895</a></div>
                        </div>
                    </div>

                    <div class="contact-row">
                        <div class="contact-icon-wrap">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><path d="M22 6l-10 7L2 6"/></svg>
                        </div>
                        <div>
                            <div style="font-size:13.5px; font-weight:700; color:var(--text);">Email SILENTUR</div>
                            <div style="font-size:12.5px; color:var(--text-soft); font-style:italic;">Menunggu pembaruan alamat email resmi</div>
                        </div>
                    </div>

                    <div class="contact-row">
                        <div class="contact-icon-wrap">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><path d="M22 6l-10 7L2 6"/></svg>
                        </div>
                        <div>
                            <div style="font-size:13.5px; font-weight:700; color:var(--text);">Email DPMD Provinsi Kepulauan Riau</div>
                            <div style="font-size:12.5px; color:var(--text-muted);"><a href="mailto:dmpmd@kepriprov.go.id" style="color:var(--green-dark); font-weight:600;">dmpmd@kepriprov.go.id</a></div>
                        </div>
                    </div>

                    <div class="contact-row" style="margin-bottom:0;">
                        <div class="contact-icon-wrap">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
                        </div>
                        <div>
                            <div style="font-size:13.5px; font-weight:700; color:var(--text);">Jam Operasional Layanan</div>
                            <div style="font-size:12.5px; color:var(--text-muted);">Senin – Jumat, pukul 08.00 – 16.00 WIB</div>
                        </div>
                    </div>
                </div>

                <div class="surface-card">
                    <h3 class="info-section-title" style="margin-bottom:14px;">Daftar Layanan Portal</h3>
                    <div class="item-list">
                        <div class="item-row">
                            <div class="item-row-main">
                                <div class="item-row-title">Bantuan Akun &amp; Login NIK / Email Dinas</div>
                                <div style="font-size:12.5px; color:var(--text-muted); margin-top:2px;">Aktivasi akun aparatur desa, pembaruan profil, dan pemulihan akses login.</div>
                            </div>
                        </div>
                        <div class="item-row">
                            <div class="item-row-main">
                                <div class="item-row-title">Konsultasi Kelas &amp; Materi Pembelajaran</div>
                                <div style="font-size:12.5px; color:var(--text-muted); margin-top:2px;">Pendampingan akses modul PDF, video, e-book, dan kelas online pemerintahan desa.</div>
                            </div>
                        </div>
                        <div class="item-row">
                            <div class="item-row-main">
                                <div class="item-row-title">Verifikasi &amp; Dukungan Sertifikat Digital</div>
                                <div style="font-size:12.5px; color:var(--text-muted); margin-top:2px;">Bantuan penerbitan dan validasi sertifikat kelulusan untuk penilaian kinerja.</div>
                            </div>
                        </div>
                        <div class="item-row">
                            <div class="item-row-main">
                                <div class="item-row-title">Monitoring Progres Kecamatan &amp; DPMD</div>
                                <div style="font-size:12.5px; color:var(--text-muted); margin-top:2px;">Koordinasi pemantauan partisipasi belajar aparatur desa oleh Camat dan ASN Pembina.</div>
                            </div>
                        </div>
                    </div>
                    <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:16px;">
                        <button type="button" class="p-btn p-btn-primary" id="goPengaduanBtn">Buka Layanan Pengaduan &amp; FAQ</button>
                        <button type="button" class="p-btn p-btn-outline-green" id="goForumBtn">Buka Forum Diskusi</button>
                    </div>
                </div>
            </div>
        `;

        document.getElementById('goPengaduanBtn')?.addEventListener('click', () => navigateTo('pengaduan-faq'));
        document.getElementById('goForumBtn')?.addEventListener('click', () => navigateTo('forum'));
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
                    const elig = getCertificateEligibility(currentSession.id);
                    if (!elig.unlocked) {
                        openModal('Peringatan Akses Sertifikat', `
                            <div style="background:#fffbeb; border:1px solid #fcd34d; border-radius:10px; padding:16px; color:#92400e;">
                                <p style="font-weight:700; font-size:14px; margin:0 0 6px;">Sertifikat Belum Tersedia</p>
                                <p style="font-size:13px; margin:0 0 8px;">Sertifikat baru terbuka setelah seluruh materi dan kuis selesai dikerjakan.</p>
                                <p style="font-size:13px; margin:0;">Progres Anda: Materi <strong>${elig.completedMaterials}/${elig.totalMaterials}</strong> &middot; Kuis <strong>${elig.completedQuizzes}/${elig.totalQuizzes}</strong>.</p>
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
