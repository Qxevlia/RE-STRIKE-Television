
document.addEventListener('DOMContentLoaded', () => {
    const db = window.rstvSupabase;

    const loginPage = document.querySelector('#login-page');
    const dashboard = document.querySelector('#dashboard');
    const loginForm = document.querySelector('#admin-login-form');
    const emailInput = document.querySelector('#admin-email');
    const passwordInput = document.querySelector('#admin-password');
    const submitButton = document.querySelector('#admin-submit');
    const loginMessage = document.querySelector('#admin-message');
    const logoutButton = document.querySelector('#logout-button');
    const userEmail = document.querySelector('#admin-user-email');

    const teamForm = document.querySelector('#team-form');
    const teamIdInput = document.querySelector('#team-id');
    const teamNameInput = document.querySelector('#team-name');
    const teamTagInput = document.querySelector('#team-tag');
    const teamFileInput = document.querySelector('#team-avatar-file');
    const avatarPreview = document.querySelector('#avatar-preview');
    const avatarRemoveButton = document.querySelector('#avatar-remove-button');
    const teamSaveButton = document.querySelector('#team-save-button');
    const teamCancelButton = document.querySelector('#team-cancel-button');
    const teamFormTitle = document.querySelector('#team-form-title');
    const teamFeedback = document.querySelector('#team-feedback');
    const teamsList = document.querySelector('#teams-list');
    const teamsCount = document.querySelector('#teams-count');

    const STORAGE_BUCKET = 'team-logos';
    const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
    const ALLOWED_AVATAR_TYPES = [
        'image/png',
        'image/jpeg',
        'image/webp'
    ];

    // Тег команды не ограничен по длине.
    teamTagInput.removeAttribute('maxlength');
    teamTagInput.removeAttribute('minlength');
    const teamTagLabel = document.querySelector('label[for="team-tag"]');
    if (teamTagLabel) teamTagLabel.textContent = 'ТЕГ КОМАНДЫ';

    let teamsCache = [];
    let teamsLoaded = false;

    let selectedAvatarFile = null;
    let currentAvatarUrl = null;
    let removeCurrentAvatar = false;
    let previewObjectUrl = null;

    let matchesCache = [];
    let matchesLoaded = false;

    let matchTournamentsCache = [];
    let matchTournamentParticipants = [];
    let matchTournamentsLoaded = false;

    // =====================================
    // ОБЩИЕ ФУНКЦИИ
    // =====================================

    function showLoginMessage(type, text) {
        loginMessage.className = 'admin-message ' + type;
        loginMessage.textContent = text;
    }

    function showTeamFeedback(type, text) {
        teamFeedback.className = 'admin-feedback visible ' + type;
        teamFeedback.textContent = text;
    }

    function clearTeamFeedback() {
        teamFeedback.className = 'admin-feedback';
        teamFeedback.textContent = '';
    }

    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        })[char]);
    }

    function getTeamInitial(name) {
        return String(name || '?').charAt(0).toUpperCase();
    }

    function revokePreviewUrl() {
        if (previewObjectUrl) {
            URL.revokeObjectURL(previewObjectUrl);
            previewObjectUrl = null;
        }
    }

    function renderAvatarPreview(url, fallback = '?') {
        if (url) {
            avatarPreview.innerHTML = '';

            const image = document.createElement('img');
            image.src = url;
            image.alt = 'Предпросмотр логотипа';

            image.onerror = () => {
                avatarPreview.innerHTML = '';
                const placeholder = document.createElement('span');
                placeholder.textContent = fallback;
                avatarPreview.appendChild(placeholder);
            };

            avatarPreview.appendChild(image);
        } else {
            avatarPreview.innerHTML = '';

            const placeholder = document.createElement('span');
            placeholder.textContent = fallback;
            avatarPreview.appendChild(placeholder);
        }

        avatarRemoveButton.hidden = !url;
    }

    function resetAvatarSelection() {
        selectedAvatarFile = null;
        currentAvatarUrl = null;
        removeCurrentAvatar = false;

        teamFileInput.value = '';
        revokePreviewUrl();

        renderAvatarPreview(null, getTeamInitial(teamNameInput.value));
    }

    function getStoragePathFromUrl(url) {
        if (!url) return null;

        try {
            const parsedUrl = new URL(url);

            const marker = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
            const markerIndex = parsedUrl.pathname.indexOf(marker);

            if (markerIndex === -1) return null;

            return decodeURIComponent(
                parsedUrl.pathname.slice(markerIndex + marker.length)
            );
        } catch {
            return null;
        }
    }

    async function deleteStorageFile(url) {
        const path = getStoragePathFromUrl(url);

        if (!path) return;

        const { error } = await db.storage
            .from(STORAGE_BUCKET)
            .remove([path]);

        if (error) {
            console.error('Не удалось удалить старый логотип:', error);
        }
    }

    function showMatchFeedback(type, text) {
        const feedback = document.querySelector('#match-feedback');

        if (!feedback) return;

        feedback.className = 'admin-feedback visible ' + type;
        feedback.textContent = text;
    }

    function clearMatchFeedback() {
        const feedback = document.querySelector('#match-feedback');

        if (!feedback) return;

        feedback.className = 'admin-feedback';
        feedback.textContent = '';
    }

    // =====================================
    // АВТОРИЗАЦИЯ
    // =====================================

    async function checkAdmin(user) {
        const { data, error } = await db
            .from('rstv_admins')
            .select('user_id')
            .eq('user_id', user.id)
            .eq('is_active', true)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            throw new Error(
                'Доступ запрещён. Аккаунт не является администратором RSTV.'
            );
        }
    }

    function openDashboard(user) {
        loginPage.style.display = 'none';
        dashboard.classList.add('active');
        userEmail.textContent = user.email || 'ADMIN';

        openSection('dashboard');
        loadDashboardStats();
    }

    async function verifyAndOpen(user) {
        await checkAdmin(user);
        openDashboard(user);
    }

    async function loadDashboardStats() {
        const [teamsResult, matchesResult] = await Promise.all([
            db.from('teams').select('id', { count: 'exact', head: true }),
            db.from('rstv_matches').select('id', { count: 'exact', head: true })
        ]);

        if (!teamsResult.error) {
            document.querySelector('#dashboard-team-count').textContent =
                teamsResult.count ?? 0;
        }

        if (!matchesResult.error) {
            document.querySelector('#dashboard-match-count').textContent =
                matchesResult.count ?? 0;
        }
    }

    loginForm.addEventListener('submit', async event => {
        event.preventDefault();

        loginMessage.className = 'admin-message';
        loginMessage.textContent = '';

        if (!db) {
            showLoginMessage(
                'error',
                'Supabase не подключён. Проверь js/supabase.js.'
            );
            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = 'ПРОВЕРКА...';

        try {
            const { data, error } = await db.auth.signInWithPassword({
                email: emailInput.value.trim(),
                password: passwordInput.value
            });

            if (error) throw error;

            await verifyAndOpen(data.user);
        } catch (error) {
            await db.auth.signOut();

            showLoginMessage(
                'error',
                error.message || 'Не удалось выполнить вход.'
            );

            passwordInput.value = '';
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = 'ВОЙТИ В СИСТЕМУ';
        }
    });

    async function restoreSession() {
        if (!db) return;

        try {
            const { data, error } = await db.auth.getSession();

            if (error) throw error;

            if (data.session) {
                await verifyAndOpen(data.session.user);
            }
        } catch (error) {
            await db.auth.signOut();
            loginPage.style.display = 'flex';
            dashboard.classList.remove('active');
        }
    }

    // =====================================
    // НАВИГАЦИЯ
    // =====================================

    function openSection(view) {
        document.querySelectorAll('.admin-view').forEach(section => {
            section.classList.toggle(
                'active',
                section.id === `view-${view}`
            );
        });

        document.querySelectorAll('.sidebar-link').forEach(button => {
            button.classList.toggle(
                'active',
                button.dataset.view === view
            );
        });

        if (view === 'teams' && !teamsLoaded) {
            loadTeams();
        }

        if (view === 'matches') {
            prepareMatchesSection();
        }
    }

    document.querySelectorAll('[data-view]').forEach(button => {
        button.addEventListener('click', () => {
            openSection(button.dataset.view);
        });
    });

    // =====================================
    // ЗАГРУЗКА ЛОГОТИПА
    // =====================================

    teamFileInput.addEventListener('change', () => {
        clearTeamFeedback();

        const file = teamFileInput.files?.[0];

        if (!file) return;

        if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
            teamFileInput.value = '';

            showTeamFeedback(
                'error',
                'Поддерживаются только PNG, JPG и WEBP.'
            );

            return;
        }

        if (file.size > MAX_AVATAR_SIZE) {
            teamFileInput.value = '';

            showTeamFeedback(
                'error',
                'Размер изображения не должен превышать 5 МБ.'
            );

            return;
        }

        selectedAvatarFile = file;
        removeCurrentAvatar = false;

        revokePreviewUrl();
        previewObjectUrl = URL.createObjectURL(file);

        renderAvatarPreview(
            previewObjectUrl,
            getTeamInitial(teamNameInput.value)
        );

        avatarRemoveButton.hidden = false;
    });

    avatarRemoveButton.addEventListener('click', () => {
        selectedAvatarFile = null;
        teamFileInput.value = '';

        revokePreviewUrl();

        if (currentAvatarUrl) {
            removeCurrentAvatar = true;
            currentAvatarUrl = null;
        } else {
            removeCurrentAvatar = false;
        }

        renderAvatarPreview(
            null,
            getTeamInitial(teamNameInput.value)
        );

        clearTeamFeedback();
    });

    teamNameInput.addEventListener('input', () => {
        teamNameInput.value = teamNameInput.value.replace(
            /[^a-zA-Z0-9 ]/g,
            ''
        );

        if (!selectedAvatarFile && !currentAvatarUrl) {
            renderAvatarPreview(
                null,
                getTeamInitial(teamNameInput.value)
            );
        }
    });

    async function uploadTeamAvatar(file) {
        const extensionByType = {
            'image/png': 'png',
            'image/jpeg': 'jpg',
            'image/webp': 'webp'
        };

        const extension = extensionByType[file.type];

        if (!extension) {
            throw new Error('Неподдерживаемый формат изображения.');
        }

        const filePath =
            `teams/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await db.storage
            .from(STORAGE_BUCKET)
            .upload(filePath, file, {
                cacheControl: '3600',
                contentType: file.type,
                upsert: false
            });

        if (uploadError) throw uploadError;

        const { data } = db.storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(filePath);

        if (!data?.publicUrl) {
            await db.storage.from(STORAGE_BUCKET).remove([filePath]);

            throw new Error(
                'Не удалось получить публичную ссылку на логотип.'
            );
        }

        return {
            url: data.publicUrl,
            path: filePath
        };
    }

    // =====================================
    // КОМАНДЫ: ЗАГРУЗКА СПИСКА
    // =====================================

    async function loadTeams() {
        teamsList.innerHTML =
            '<div class="admin-empty">Загрузка команд...</div>';

        teamsCount.textContent = 'Загрузка...';

        const { data, error } = await db
            .from('teams')
            .select('id, name, tag, pts, wins, losses, avatar_url, created_at')
            .order('pts', { ascending: false })
            .order('name', { ascending: true });

        if (error) {
            teamsLoaded = false;

            teamsList.innerHTML =
                '<div class="admin-empty">Не удалось загрузить команды.</div>';

            teamsCount.textContent = 'Ошибка';

            showTeamFeedback('error', error.message);
            return;
        }

        teamsCache = data || [];
        teamsLoaded = true;

        renderTeams();
    }

    function renderTeams() {
        teamsCount.textContent = `Всего команд: ${teamsCache.length}`;

        document.querySelector('#dashboard-team-count').textContent =
            teamsCache.length;

        if (teamsCache.length === 0) {
            teamsList.innerHTML = `
                <div class="admin-empty">
                    Команд пока нет. Добавь первую команду через форму выше.
                </div>
            `;
            return;
        }

        teamsList.innerHTML = teamsCache.map(team => {
            const avatar = team.avatar_url
                ? `<img src="${escapeHTML(team.avatar_url)}" alt="">`
                : escapeHTML(getTeamInitial(team.name));

            return `
                <article class="team-row">
                    <div class="team-row-main">
                        <div class="team-avatar">${avatar}</div>
                        <div>
                            <div class="team-name">${escapeHTML(team.name)}</div>
                            <div class="team-tag">TAG: ${escapeHTML(team.tag)}</div>
                            <div class="team-stats">
                                <span>RCP: <strong>${team.pts}</strong></span>
                                <span>W: <strong>${team.wins}</strong></span>
                                <span>L: <strong>${team.losses}</strong></span>
                            </div>
                        </div>
                    </div>
                    <div class="team-row-actions">
                        <button type="button" data-edit-team="${team.id}">
                            ИЗМЕНИТЬ
                        </button>
                        <button type="button" class="delete-team"
                                data-delete-team="${team.id}">
                            УДАЛИТЬ
                        </button>
                    </div>
                </article>
            `;
        }).join('');
    }

    // =====================================
    // КОМАНДЫ: СБРОС ФОРМЫ
    // =====================================

    function resetTeamForm() {
        teamForm.reset();

        teamIdInput.value = '';

        teamFormTitle.textContent = 'Добавить команду';
        teamSaveButton.textContent = 'ДОБАВИТЬ КОМАНДУ';
        teamCancelButton.hidden = true;

        resetAvatarSelection();
        clearTeamFeedback();
    }

    teamCancelButton.addEventListener('click', resetTeamForm);

    // =====================================
    // КОМАНДЫ: ТЕГ
    // =====================================

    teamTagInput.addEventListener('input', () => {
        teamTagInput.value = teamTagInput.value
            .replace(/[^a-zA-Z0-9]/g, '')
            .toUpperCase();
    });

    // =====================================
    // КОМАНДЫ: ДОБАВЛЕНИЕ И РЕДАКТИРОВАНИЕ
    // =====================================

    teamForm.addEventListener('submit', async event => {
        event.preventDefault();

        clearTeamFeedback();

        const id = teamIdInput.value;
        const name = teamNameInput.value.trim();
        const tag = teamTagInput.value.trim().toUpperCase();

        if (!/^[A-Za-z0-9 ]+$/.test(name)) {
            showTeamFeedback(
                'error',
                'Название команды может содержать только латинские буквы, цифры и пробелы.'
            );
            return;
        }

        if (!/^[A-Za-z0-9]+$/.test(tag)) {
            showTeamFeedback(
                'error',
                'Тег команды должен содержать хотя бы один символ: латинские буквы или цифры.'
            );
            return;
        }

        if (selectedAvatarFile) {
            if (!ALLOWED_AVATAR_TYPES.includes(selectedAvatarFile.type)) {
                showTeamFeedback('error', 'Неподдерживаемый формат изображения.');
                return;
            }

            if (selectedAvatarFile.size > MAX_AVATAR_SIZE) {
                showTeamFeedback('error', 'Размер изображения не должен превышать 5 МБ.');
                return;
            }
        }

        const existingTeam = id
            ? teamsCache.find(team => String(team.id) === String(id))
            : null;

        const oldAvatarUrl = existingTeam?.avatar_url || null;

        teamSaveButton.disabled = true;
        teamCancelButton.disabled = true;
        teamSaveButton.textContent = 'СОХРАНЕНИЕ...';

        let newlyUploadedAvatar = null;

        try {
            let avatarUrl = currentAvatarUrl;

            if (selectedAvatarFile) {
                showTeamFeedback(
                    'success',
                    'Загружаем логотип в Supabase Storage...'
                );

                newlyUploadedAvatar =
                    await uploadTeamAvatar(selectedAvatarFile);

                avatarUrl = newlyUploadedAvatar.url;
            }

            if (removeCurrentAvatar) {
                avatarUrl = null;
            }

            const payload = {
                name,
                tag,
                avatar_url: avatarUrl || null
            };

            let result;

            if (id) {
                result = await db
                    .from('teams')
                    .update(payload)
                    .eq('id', id);
            } else {
                result = await db
                    .from('teams')
                    .insert(payload);
            }

            if (result.error) throw result.error;

            const avatarWasChanged =
                oldAvatarUrl &&
                oldAvatarUrl !== avatarUrl;

            if (avatarWasChanged) {
                await deleteStorageFile(oldAvatarUrl);
            }

            resetTeamForm();

            showTeamFeedback(
                'success',
                id
                    ? 'Изменения команды сохранены.'
                    : 'Команда успешно добавлена.'
            );

            await loadTeams();
            await loadDashboardStats();

            if (matchesLoaded) {
                renderMatchTeamOptions();
            }

        } catch (error) {
            if (newlyUploadedAvatar?.path) {
                const { error: cleanupError } = await db.storage
                    .from(STORAGE_BUCKET)
                    .remove([newlyUploadedAvatar.path]);

                if (cleanupError) {
                    console.error(
                        'Не удалось удалить неиспользуемый логотип:',
                        cleanupError
                    );
                }
            }

            showTeamFeedback(
                'error',
                error.message || 'Не удалось сохранить команду.'
            );

        } finally {
            teamSaveButton.disabled = false;
            teamCancelButton.disabled = false;

            teamSaveButton.textContent = teamIdInput.value
                ? 'СОХРАНИТЬ ИЗМЕНЕНИЯ'
                : 'ДОБАВИТЬ КОМАНДУ';
        }
    });

    // =====================================
    // КОМАНДЫ: ДЕЙСТВИЯ В СПИСКЕ
    // =====================================

    teamsList.addEventListener('click', async event => {
        const editButton = event.target.closest('[data-edit-team]');
        const deleteButton = event.target.closest('[data-delete-team]');

        if (editButton) {
            const team = teamsCache.find(item =>
                String(item.id) === editButton.dataset.editTeam
            );

            if (!team) return;

            resetAvatarSelection();

            teamIdInput.value = team.id;
            teamNameInput.value = team.name;
            teamTagInput.value = team.tag;

            currentAvatarUrl = team.avatar_url || null;
            removeCurrentAvatar = false;

            renderAvatarPreview(
                currentAvatarUrl,
                getTeamInitial(team.name)
            );

            teamFormTitle.textContent = `Редактирование: ${team.name}`;
            teamSaveButton.textContent = 'СОХРАНИТЬ ИЗМЕНЕНИЯ';
            teamCancelButton.hidden = false;

            clearTeamFeedback();

            teamForm.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }

        if (deleteButton) {
            const team = teamsCache.find(item =>
                String(item.id) === deleteButton.dataset.deleteTeam
            );

            if (!team) return;

            const confirmed = confirm(
                `Удалить команду ${team.name}?\n\nЕсли команда уже участвует в матчах, удаление будет заблокировано.`
            );

            if (!confirmed) return;

            deleteButton.disabled = true;

            const { error } = await db
                .from('teams')
                .delete()
                .eq('id', team.id);

            if (error) {
                showTeamFeedback(
                    'error',
                    'Не удалось удалить команду. Возможно, она уже участвует в матчах. ' +
                    error.message
                );

                deleteButton.disabled = false;
                return;
            }

            if (team.avatar_url) {
                await deleteStorageFile(team.avatar_url);
            }

            resetTeamForm();

            showTeamFeedback('success', 'Команда удалена.');

            await loadTeams();
            await loadDashboardStats();
        }
    });

    // =====================================
    // MATCHES: СТИЛИ
    // =====================================

    function addMatchStyles() {
        if (document.querySelector('#rstv-match-admin-styles')) return;

        const style = document.createElement('style');
        style.id = 'rstv-match-admin-styles';

        style.textContent = `
            .match-admin-grid {
                display:grid;
                grid-template-columns:repeat(2,minmax(0,1fr));
                gap:16px;
            }

            .match-admin-field label {
                display:block;
                margin-bottom:9px;
                color:var(--gray);
                font-size:10px;
                font-weight:800;
                letter-spacing:1px;
            }

            .match-admin-field input,
            .match-admin-field select {
                width:100%;
                min-height:46px;
                padding:0 13px;
                color:var(--white);
                background:var(--dark);
                border:1px solid var(--border);
                border-radius:4px;
                outline:none;
                font-family:inherit;
                font-size:12px;
            }

            .match-admin-field input:focus,
            .match-admin-field select:focus {
                border-color:var(--yellow);
            }

            .match-admin-field select option {
                color:var(--white);
                background:var(--dark);
            }

            .match-score-fields {
                display:grid;
                grid-template-columns:1fr 1fr;
                gap:12px;
            }

            .match-score-fields[hidden] {
                display:none;
            }

            .match-form-note {
                margin-top:15px;
                color:var(--gray);
                font-size:10px;
                line-height:1.6;
            }

            .matches-admin-list {
                display:flex;
                flex-direction:column;
                gap:10px;
            }

            .match-admin-row {
                display:grid;
                grid-template-columns:minmax(0,1fr) auto;
                align-items:center;
                gap:15px;
                padding:17px;
                background:var(--dark);
                border:1px solid var(--border);
                border-radius:4px;
            }

            .match-admin-info {
                min-width:0;
            }

            .match-admin-teams {
                display:flex;
                align-items:center;
                flex-wrap:wrap;
                gap:9px;
                color:var(--white);
                font-size:13px;
                font-weight:900;
            }

            .match-admin-vs {
                color:var(--yellow);
                font-size:10px;
                font-weight:900;
            }

            .match-admin-score {
                color:var(--yellow);
                font-size:17px;
                font-weight:900;
            }

            .match-admin-meta {
                display:flex;
                flex-wrap:wrap;
                gap:12px;
                margin-top:9px;
                color:var(--gray);
                font-size:10px;
            }

            .match-admin-status {
                display:inline-flex;
                align-items:center;
                min-height:23px;
                padding:0 8px;
                border-radius:3px;

                font-size:9px;
                font-weight:900;
                letter-spacing:.5px;
            }

            .match-admin-status.upcoming {
                color:var(--yellow);
                background:rgba(245,208,0,.09);
            }

            .match-admin-status.completed {
                color:#7ee0a0;
                background:rgba(50,200,100,.09);
            }

            .match-admin-actions {
                display:flex;
                gap:7px;
                flex-wrap:wrap;
            }

            .match-admin-actions button {
                min-height:34px;
                padding:0 11px;
                color:var(--white);
                background:#252525;
                border:1px solid var(--border);
                border-radius:4px;
                font-family:inherit;
                font-size:10px;
                font-weight:800;
                cursor:pointer;
            }

            .match-admin-actions button:hover {
                border-color:var(--yellow);
            }

            .match-admin-actions .delete-match {
                color:#ff7777;
            }

            .match-list-toolbar {
                display:flex;
                align-items:center;
                justify-content:space-between;
                gap:12px;
                flex-wrap:wrap;
                margin-bottom:16px;
            }

            .match-filter-select {
                min-height:37px;
                padding:0 10px;
                color:var(--white);
                background:var(--dark);
                border:1px solid var(--border);
                border-radius:4px;
                font-family:inherit;
                font-size:10px;
            }

            @media(max-width:700px) {
                .match-admin-grid {
                    grid-template-columns:1fr;
                }

                .match-admin-row {
                    grid-template-columns:1fr;
                }

                .match-admin-actions {
                    justify-content:flex-start;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // =====================================
    // MATCHES: СОЗДАНИЕ РАЗДЕЛА
    // =====================================

    function buildMatchesSection() {
        const view = document.querySelector('#view-matches');

        if (!view || view.dataset.initialized === 'true') return;

        view.dataset.initialized = 'true';

        view.innerHTML = `
            <header class="dashboard-top">
                <div>
                    <div class="dashboard-eyebrow">RSTV DATABASE</div>
                    <h1 class="dashboard-title">Matches</h1>
                    <p class="dashboard-subtitle">
                        Создание матчей, внесение результатов и управление расписанием.
                    </p>
                </div>
                <div class="dashboard-status">
                    <span class="status-dot"></span> DATABASE CONNECTED
                </div>
            </header>

            <div class="admin-panel">
                <h2 class="admin-panel-title" id="match-form-title">
                    Добавить матч
                </h2>

                <form id="match-form">
                    <input type="hidden" id="match-id">

                    <div class="match-admin-grid">
                        <div class="match-admin-field">
                            <label for="match-team-one">ПЕРВАЯ КОМАНДА</label>
                            <select id="match-team-one" required>
                                <option value="">Загрузка команд...</option>
                            </select>
                        </div>

                        <div class="match-admin-field">
                            <label for="match-team-two">ВТОРАЯ КОМАНДА</label>
                            <select id="match-team-two" required>
                                <option value="">Загрузка команд...</option>
                            </select>
                        </div>

                        <div class="match-admin-field">
                            <label for="match-date">ДАТА И ВРЕМЯ</label>
                            <input id="match-date" type="datetime-local" required>
                        </div>

                        <div class="match-admin-field">
                            <label for="match-tournament">ТУРНИР</label>
                            <select id="match-tournament">
                                <option value="">Без турнира</option>
                            </select>
                        </div>

                        <div class="match-admin-field">
                            <label for="match-status">СТАТУС МАТЧА</label>
                            <select id="match-status" required>
                                <option value="upcoming">Предстоящий</option>
                                <option value="completed">Завершённый</option>
                            </select>
                        </div>

                        <div class="match-admin-field" id="match-score-wrapper" hidden>
                            <label>СЧЁТ МАТЧА</label>
                            <div class="match-score-fields">
                                <input
                                    id="match-score-one"
                                    type="number"
                                    min="0"
                                    step="1"
                                    placeholder="Счёт первой команды"
                                >
                                <input
                                    id="match-score-two"
                                    type="number"
                                    min="0"
                                    step="1"
                                    placeholder="Счёт второй команды"
                                >
                            </div>
                        </div>
                    </div>

                    <p class="match-form-note">
                        После завершения матча RCP начисляется автоматически по разнице счёта.
                        Повторное сохранение результата не дублирует начисление.
                    </p>

                    <div class="team-form-actions">
                        <button class="admin-action" id="match-save-button" type="submit">
                            ДОБАВИТЬ МАТЧ
                        </button>
                        <button class="admin-action secondary" id="match-cancel-button"
                                type="button" hidden>
                            ОТМЕНА
                        </button>
                    </div>

                    <div class="admin-feedback" id="match-feedback"
                         role="status" aria-live="polite"></div>
                </form>
            </div>

            <div class="admin-panel">
                <div class="match-list-toolbar">
                    <h2 class="admin-panel-title" style="margin:0">
                        Список матчей
                    </h2>

                    <select class="match-filter-select" id="match-filter">
                        <option value="all">Все матчи</option>
                        <option value="upcoming">Предстоящие</option>
                        <option value="completed">Завершённые</option>
                    </select>
                </div>

                <div class="matches-admin-list" id="matches-list">
                    <div class="admin-empty">Загрузка матчей...</div>
                </div>
            </div>
        `;

        addMatchStyles();

        document.querySelector('#match-status').addEventListener(
            'change',
            toggleMatchScoreFields
        );

        document.querySelector('#match-tournament').addEventListener(
            'change',
            () => {
                const teamOne = document.querySelector('#match-team-one').value;
                const teamTwo = document.querySelector('#match-team-two').value;
                renderMatchTeamOptions(teamOne, teamTwo);
            }
        );

        document.querySelector('#match-form').addEventListener(
            'submit',
            saveMatch
        );

        document.querySelector('#match-cancel-button').addEventListener(
            'click',
            resetMatchForm
        );

        document.querySelector('#match-filter').addEventListener(
            'change',
            renderMatches
        );

        document.querySelector('#matches-list').addEventListener(
            'click',
            handleMatchListActions
        );
    }

    function toggleMatchScoreFields() {
        const status = document.querySelector('#match-status').value;
        const wrapper = document.querySelector('#match-score-wrapper');
        const scoreOne = document.querySelector('#match-score-one');
        const scoreTwo = document.querySelector('#match-score-two');

        wrapper.hidden = status !== 'completed';

        scoreOne.required = status === 'completed';
        scoreTwo.required = status === 'completed';
    }

    // =====================================
    // MATCHES: ПОДГОТОВКА РАЗДЕЛА
    // =====================================

    async function prepareMatchesSection() {
        buildMatchesSection();

        if (!teamsLoaded) {
            await loadTeams();
        }

        await loadMatchTournaments();
        renderMatchTournamentOptions();
        renderMatchTeamOptions();

        if (!matchesLoaded) {
            await loadMatches();
        }
    }

    // =====================================
    // MATCHES: ЗАГРУЗКА ТУРНИРОВ И УЧАСТНИКОВ
    // =====================================

    async function loadMatchTournaments() {
        const tournamentSelect = document.querySelector('#match-tournament');
        if (!tournamentSelect) return;

        tournamentSelect.disabled = true;
        tournamentSelect.innerHTML = '<option value="">Загрузка турниров...</option>';

        try {
            const [tournamentsResult, participantsResult] = await Promise.all([
                db
                    .from('rstv_tournaments')
                    .select('id, name, status, created_at')
                    .order('created_at', { ascending: false }),
                db
                    .from('rstv_tournament_teams')
                    .select('tournament_id, team_id')
            ]);

            if (tournamentsResult.error) throw tournamentsResult.error;
            if (participantsResult.error) throw participantsResult.error;

            matchTournamentsCache = tournamentsResult.data || [];
            matchTournamentParticipants = participantsResult.data || [];
            matchTournamentsLoaded = true;
        } catch (error) {
            matchTournamentsCache = [];
            matchTournamentParticipants = [];
            matchTournamentsLoaded = false;

            tournamentSelect.innerHTML = '<option value="">Без турнира</option>';
            showMatchFeedback(
                'error',
                'Не удалось загрузить список турниров: ' +
                (error.message || 'неизвестная ошибка')
            );
        } finally {
            tournamentSelect.disabled = false;
        }
    }

    function renderMatchTournamentOptions(selectedTournament = '') {
        const select = document.querySelector('#match-tournament');
        if (!select) return;

        const options = matchTournamentsCache.map(tournament => {
            const statusLabel = tournament.status === 'live'
                ? ' · LIVE'
                : tournament.status === 'completed'
                    ? ' · ЗАВЕРШЁН'
                    : '';

            return `
                <option value="${escapeHTML(tournament.id)}">
                    ${escapeHTML(tournament.name)}${statusLabel}
                </option>
            `;
        }).join('');

        select.innerHTML = '<option value="">Без турнира</option>' + options;
        select.value = selectedTournament ? String(selectedTournament) : '';
    }

    function getMatchTournamentByValue(value) {
        if (!value) return null;

        return matchTournamentsCache.find(
            tournament => String(tournament.id) === String(value)
        ) || null;
    }

    function getMatchTournamentTeamIds(tournamentId) {
        if (!tournamentId) return null;

        return matchTournamentParticipants
            .filter(item => String(item.tournament_id) === String(tournamentId))
            .map(item => String(item.team_id));
    }

    function renderMatchTeamOptions(selectedOne = '', selectedTwo = '') {
        const selectOne = document.querySelector('#match-team-one');
        const selectTwo = document.querySelector('#match-team-two');
        const tournamentSelect = document.querySelector('#match-tournament');

        if (!selectOne || !selectTwo) return;

        const tournamentId = tournamentSelect?.value || '';
        const tournamentTeamIds = getMatchTournamentTeamIds(tournamentId);

        const availableTeams = tournamentTeamIds === null
            ? teamsCache
            : teamsCache.filter(team =>
                tournamentTeamIds.includes(String(team.id))
            );

        if (availableTeams.length === 0) {
            const emptyMessage = tournamentId
                ? 'В этом турнире пока нет зарегистрированных команд'
                : 'Сначала добавь команды';

            selectOne.innerHTML = `<option value="">${emptyMessage}</option>`;
            selectTwo.innerHTML = `<option value="">${emptyMessage}</option>`;
            return;
        }

        const options = availableTeams.map(team => `
            <option value="${team.id}">
                ${escapeHTML(team.name)} (${escapeHTML(team.tag)})
            </option>
        `).join('');

        selectOne.innerHTML = '<option value="">Выбери команду</option>' + options;
        selectTwo.innerHTML = '<option value="">Выбери команду</option>' + options;

        selectOne.value = selectedOne ? String(selectedOne) : '';
        selectTwo.value = selectedTwo ? String(selectedTwo) : '';
    }

    // =====================================
    // MATCHES: ЗАГРУЗКА
    // =====================================

    async function loadMatches() {
        const list = document.querySelector('#matches-list');

        if (!list) return;

        list.innerHTML =
            '<div class="admin-empty">Загрузка матчей...</div>';

        const { data, error } = await db
            .from('rstv_matches')
            .select(`
                id,
                team_one_id,
                team_two_id,
                match_date,
                status,
                score_one,
                score_two,
                tournament,
                created_at,
                updated_at
            `)
            .order('match_date', { ascending: false });

        if (error) {
            matchesLoaded = false;

            list.innerHTML = `
                <div class="admin-empty">
                    Не удалось загрузить матчи.<br><br>
                    ${escapeHTML(error.message)}
                </div>
            `;

            return;
        }

        matchesCache = data || [];
        matchesLoaded = true;

        renderMatches();
        await loadDashboardStats();
    }

    // =====================================
    // MATCHES: ОТОБРАЖЕНИЕ
    // =====================================

    function formatMatchDate(value) {
        if (!value) return 'Дата не указана';

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return 'Некорректная дата';
        }

        return new Intl.DateTimeFormat('ru-RU', {

            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    }

    function getTeamNameById(id) {
        const team = teamsCache.find(item => String(item.id) === String(id));

        return team
            ? team.name
            : `Команда #${id}`;
    }

    function renderMatches() {
        const list = document.querySelector('#matches-list');
        const filter = document.querySelector('#match-filter');

        if (!list || !filter) return;

        const filterValue = filter.value;

        let filteredMatches = [...matchesCache];

        if (filterValue !== 'all') {
            filteredMatches = filteredMatches.filter(
                match => match.status === filterValue
            );
        }

        filteredMatches.sort((a, b) => {
            return new Date(b.match_date) - new Date(a.match_date);
        });

        if (filteredMatches.length === 0) {
            list.innerHTML = `
                <div class="admin-empty">
                    ${filterValue === 'all'
                        ? 'Матчей пока нет. Добавь первый матч через форму выше.'
                        : 'В этой категории пока нет матчей.'}
                </div>
            `;
            return;
        }

        list.innerHTML = filteredMatches.map(match => {
            const teamOne = getTeamNameById(match.team_one_id);
            const teamTwo = getTeamNameById(match.team_two_id);

            const completed = match.status === 'completed';

            const score = completed
                ? `<span class="match-admin-score">${match.score_one} : ${match.score_two}</span>`
                : '<span class="match-admin-vs">VS</span>';

            const statusLabel = completed
                ? 'ЗАВЕРШЁН'
                : 'ПРЕДСТОЯЩИЙ';

            const tournament = match.tournament
                ? escapeHTML(match.tournament)
                : 'Без турнира';

            return `
                <article class="match-admin-row">
                    <div class="match-admin-info">
                        <div class="match-admin-teams">
                            <span>${escapeHTML(teamOne)}</span>
                            ${score}
                            <span>${escapeHTML(teamTwo)}</span>
                        </div>

                        <div class="match-admin-meta">
                            <span>${formatMatchDate(match.match_date)}</span>
                            <span>${tournament}</span>
                            <span class="match-admin-status ${completed ? 'completed' : 'upcoming'}">
                                ${statusLabel}
                            </span>
                        </div>
                    </div>

                    <div class="match-admin-actions">
                        <button type="button" data-edit-match="${escapeHTML(match.id)}">
                            ИЗМЕНИТЬ
                        </button>
                        <button type="button" class="delete-match"
                                data-delete-match="${escapeHTML(match.id)}">
                            УДАЛИТЬ
                        </button>
                    </div>
                </article>
            `;
        }).join('');
    }

    // =====================================
    // MATCHES: ДАТА ДЛЯ ФОРМЫ
    // =====================================

    function toLocalDateTimeInput(value) {
        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return '';

        const localDate = new Date(
            date.getTime() - date.getTimezoneOffset() * 60000
        );

        return localDate.toISOString().slice(0, 16);
    }

    // =====================================
    // MATCHES: СБРОС ФОРМЫ
    // =====================================

    function resetMatchForm() {
        const form = document.querySelector('#match-form');

        if (!form) return;

        form.reset();

        document.querySelector('#match-id').value = '';
        document.querySelector('#match-status').value = 'upcoming';
        document.querySelector('#match-form-title').textContent = 'Добавить матч';
        document.querySelector('#match-save-button').textContent = 'ДОБАВИТЬ МАТЧ';
        document.querySelector('#match-cancel-button').hidden = true;

        renderMatchTournamentOptions();
        renderMatchTeamOptions();
        toggleMatchScoreFields();
        clearMatchFeedback();
    }

    // =====================================
    // MATCHES: СОХРАНЕНИЕ
    // =====================================

    async function saveMatch(event) {
        event.preventDefault();

        clearMatchFeedback();

        const id = document.querySelector('#match-id').value;
        const teamOneId = document.querySelector('#match-team-one').value;
        const teamTwoId = document.querySelector('#match-team-two').value;
        const dateValue = document.querySelector('#match-date').value;
        const tournamentSelect = document.querySelector('#match-tournament');
        const tournamentValue = tournamentSelect.value;
        const selectedTournament = getMatchTournamentByValue(tournamentValue);
        const status = document.querySelector('#match-status').value;

        const scoreOneInput = document.querySelector('#match-score-one').value;
        const scoreTwoInput = document.querySelector('#match-score-two').value;

        if (!teamOneId || !teamTwoId) {
            showMatchFeedback('error', 'Выбери обе команды.');
            return;
        }

        if (teamOneId === teamTwoId) {
            showMatchFeedback('error', 'Нельзя создать матч между одной и той же командой.');
            return;
        }

        if (tournamentValue && !selectedTournament) {
            showMatchFeedback('error', 'Выбранный турнир не найден. Обнови список турниров.');
            return;
        }

        if (selectedTournament) {
            const tournamentTeamIds = getMatchTournamentTeamIds(selectedTournament.id) || [];

            if (
                !tournamentTeamIds.includes(String(teamOneId)) ||
                !tournamentTeamIds.includes(String(teamTwoId))
            ) {
                showMatchFeedback(
                    'error',
                    'Для матча турнира можно выбрать только команды, зарегистрированные в этом турнире.'
                );
                return;
            }
        }

        if (!dateValue) {
            showMatchFeedback('error', 'Укажи дату и время матча.');
            return;
        }

        const matchDate = new Date(dateValue);

        if (Number.isNaN(matchDate.getTime())) {
            showMatchFeedback('error', 'Указана некорректная дата.');
            return;
        }

        let scoreOne = null;
        let scoreTwo = null;

        if (status === 'completed') {
            if (scoreOneInput === '' || scoreTwoInput === '') {
                showMatchFeedback('error', 'Укажи счёт обеих команд.');
                return;
            }

            scoreOne = Number(scoreOneInput);
            scoreTwo = Number(scoreTwoInput);

            if (
                !Number.isInteger(scoreOne) ||
                !Number.isInteger(scoreTwo) ||
                scoreOne < 0 ||
                scoreTwo < 0
            ) {
                showMatchFeedback('error', 'Счёт должен быть целыми неотрицательными числами.');
                return;
            }

            if (scoreOne === scoreTwo) {
                showMatchFeedback('error', 'Ничья запрещена. Укажи итоговый счёт с победителем.');
                return;
            }
        }

        const saveButton = document.querySelector('#match-save-button');
        const cancelButton = document.querySelector('#match-cancel-button');

        saveButton.disabled = true;
        cancelButton.disabled = true;
        saveButton.textContent = 'СОХРАНЕНИЕ...';

        const payload = {
            team_one_id: teamOneId,
            team_two_id: teamTwoId,
            match_date: matchDate.toISOString(),
            status,
            score_one: scoreOne,
            score_two: scoreTwo,
            tournament: selectedTournament?.name || null,
            updated_at: new Date().toISOString()
        };

        try {
            let result;

            if (id) {
                result = await db
                    .from('rstv_matches')
                    .update(payload)
                    .eq('id', id);
            } else {
                result = await db
                    .from('rstv_matches')
                    .insert(payload);
            }

            if (result.error) throw result.error;

            resetMatchForm();

            showMatchFeedback(
                'success',
                id
                    ? 'Изменения матча сохранены.'
                    : 'Матч успешно добавлен.'
            );

            await loadMatches();

        } catch (error) {
            showMatchFeedback(
                'error',
                error.message || 'Не удалось сохранить матч.'
            );

        } finally {
            saveButton.disabled = false;
            cancelButton.disabled = false;

            saveButton.textContent =
                document.querySelector('#match-id').value
                    ? 'СОХРАНИТЬ ИЗМЕНЕНИЯ'
                    : 'ДОБАВИТЬ МАТЧ';
        }
    }

    // =====================================
    // MATCHES: РЕДАКТИРОВАНИЕ И УДАЛЕНИЕ
    // =====================================

    async function handleMatchListActions(event) {
        const editButton = event.target.closest('[data-edit-match]');
        const deleteButton = event.target.closest('[data-delete-match]');

        if (editButton) {
            const match = matchesCache.find(item =>
                String(item.id) === editButton.dataset.editMatch
            );

            if (!match) return;

            document.querySelector('#match-id').value = match.id;

            const existingTournament = matchTournamentsCache.find(
                tournament => tournament.name === match.tournament
            );

            renderMatchTournamentOptions(existingTournament?.id || '');
            renderMatchTeamOptions(
                match.team_one_id,
                match.team_two_id
            );

            document.querySelector('#match-date').value =
                toLocalDateTimeInput(match.match_date);

            document.querySelector('#match-status').value =
                match.status;

            document.querySelector('#match-score-one').value =
                match.score_one ?? '';

            document.querySelector('#match-score-two').value =
                match.score_two ?? '';

            document.querySelector('#match-form-title').textContent =
                'Редактирование матча';

            document.querySelector('#match-save-button').textContent =
                'СОХРАНИТЬ ИЗМЕНЕНИЯ';

            document.querySelector('#match-cancel-button').hidden = false;

            toggleMatchScoreFields();
            clearMatchFeedback();

            document.querySelector('#match-form').scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }

        if (deleteButton) {
            const match = matchesCache.find(item =>
                String(item.id) === deleteButton.dataset.deleteMatch
            );

            if (!match) return;

            const teamOne = getTeamNameById(match.team_one_id);
            const teamTwo = getTeamNameById(match.team_two_id);

            const confirmed = confirm(
                `Удалить матч ${teamOne} — ${teamTwo}?\n\n` +
                'Если матч завершён, связанные с ним изменения рейтинга, побед и поражений будут автоматически отменены.'
            );

            if (!confirmed) return;

            deleteButton.disabled = true;

            const { error } = await db
                .from('rstv_matches')
                .delete()
                .eq('id', match.id);

            if (error) {
                showMatchFeedback(
                    'error',
                    'Не удалось удалить матч: ' + error.message
                );

                deleteButton.disabled = false;
                return;
            }

            resetMatchForm();

            showMatchFeedback('success', 'Матч удалён.');

            await loadMatches();
        }
    }


    // =====================================
    // ВЫХОД
    // =====================================

    logoutButton.addEventListener('click', async () => {
        logoutButton.disabled = true;

        try {
            const { error } = await db.auth.signOut();

            if (error) throw error;

            dashboard.classList.remove('active');
            loginPage.style.display = 'flex';

            loginForm.reset();

            loginMessage.className = 'admin-message';
            loginMessage.textContent = '';

            resetTeamForm();

            if (document.querySelector('#match-form')) {
                resetMatchForm();
            }

            openSection('dashboard');

        } catch (error) {
            alert('Не удалось выйти: ' + error.message);

        } finally {
            logoutButton.disabled = false;
        }
    });

    // =====================================
    // ЗАПУСК
    // =====================================

    if (db) {
        restoreSession();
    } else {
        showLoginMessage(
            'error',
            'Supabase не подключён. Проверь js/supabase.js.'
        );
    }
});
