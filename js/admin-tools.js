/* RSTV — OWNER SETTINGS & ADMIN MANAGEMENT */
(() => {
    const db = window.rstvSupabase;
    if (!db) return;

    const start = () => {
        if (document.querySelector('#rstv-owner-settings')) return;

        const nav = document.querySelector('.sidebar-menu');
        const main = document.querySelector('.dashboard-main');
        if (!nav || !main) {
            // admin.js may still be constructing the dashboard.
            document.addEventListener('DOMContentLoaded', start, { once: true });
            return;
        }

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'sidebar-link';
        button.dataset.rstvOwnerSettingsButton = 'true';
        button.hidden = true;
        button.innerHTML = '<span class="sidebar-icon">⚙</span> Настройки';
        nav.appendChild(button);

        const view = document.createElement('section');
        view.className = 'admin-view';
        view.id = 'rstv-owner-settings';
        view.innerHTML = `
            <header class="dashboard-top">
                <div>
                    <div class="dashboard-eyebrow">RSTV CONTROL CENTER</div>
                    <h1 class="dashboard-title">Настройки</h1>
                    <p class="dashboard-subtitle">Название сезона и управление доступом команды RSTV.</p>
                </div>
            </header>

            <div class="admin-panel">
                <h2 class="admin-panel-title">Название сезона</h2>
                <form id="rstv-season-form">
                    <div class="team-field">
                        <label for="rstv-season-name">НАЗВАНИЕ ТЕКУЩЕГО СЕЗОНА</label>
                        <input class="team-input" id="rstv-season-name" type="text"
                            maxlength="80" placeholder="Например: SEASON 01" required>
                    </div>
                    <div class="team-form-actions">
                        <button class="admin-action" type="submit" id="rstv-season-save">СОХРАНИТЬ СЕЗОН</button>
                    </div>
                    <div class="admin-feedback" id="rstv-season-feedback" role="status" aria-live="polite"></div>
                </form>
            </div>

            <div class="admin-panel">
                <h2 class="admin-panel-title">Добавить администратора</h2>
                <p class="dashboard-subtitle" style="margin:0 0 16px">
                    Сначала создай аккаунт пользователя в Supabase → Authentication → Users.
                    Затем добавь его по email здесь. Пароль пользователя не требуется.
                </p>
                <form id="rstv-admin-form">
                    <div class="team-form-grid">
                        <div class="team-field">
                            <label for="rstv-admin-email">EMAIL АККАУНТА SUPABASE</label>
                            <input class="team-input" id="rstv-admin-email" type="email"
                                placeholder="admin@example.com" required>
                        </div>
                        <div class="team-field">
                            <label for="rstv-admin-role">РОЛЬ</label>
                            <select class="team-select" id="rstv-admin-role">
                                <option value="admin">Администратор</option>
                                <option value="moderator">Модератор</option>
                            </select>
                        </div>
                    </div>
                    <div class="team-form-actions">
                        <button class="admin-action" type="submit" id="rstv-admin-add">ДОБАВИТЬ ДОСТУП</button>
                    </div>
                    <div class="admin-feedback" id="rstv-admin-feedback" role="status" aria-live="polite"></div>
                </form>
            </div>

            <div class="admin-panel">
                <div class="teams-toolbar">
                    <h2 class="admin-panel-title" style="margin:0">Администраторы RSTV</h2>
                    <span class="teams-count" id="rstv-admin-count">—</span>
                </div>
                <div id="rstv-admin-list"><div class="admin-empty">Загрузка...</div></div>
            </div>
        `;
        main.appendChild(view);

        const $ = selector => view.querySelector(selector);
        const seasonForm = $('#rstv-season-form');
        const seasonInput = $('#rstv-season-name');
        const seasonButton = $('#rstv-season-save');
        const seasonFeedback = $('#rstv-season-feedback');
        const adminForm = $('#rstv-admin-form');
        const adminEmail = $('#rstv-admin-email');
        const adminRole = $('#rstv-admin-role');
        const adminButton = $('#rstv-admin-add');
        const adminFeedback = $('#rstv-admin-feedback');
        const adminList = $('#rstv-admin-list');
        const adminCount = $('#rstv-admin-count');

        const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
            '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;'
        })[ch]);
        const showFeedback = (node, type, message) => {
            node.className = `admin-feedback visible ${type}`;
            node.textContent = message;
        };

        let currentUserId = null;
        let isOwner = false;

        function openSettings() {
            if (!isOwner) return;
            document.querySelectorAll('.admin-view').forEach(section => {
                section.classList.toggle('active', section === view);
            });
            document.querySelectorAll('.sidebar-link').forEach(link => {
                link.classList.toggle('active', link === button);
            });
            loadSettings();
        }

        button.addEventListener('click', openSettings);

        async function loadSettings() {
            seasonFeedback.className = 'admin-feedback';
            const { data, error } = await db.from('rstv_settings')
                .select('value').eq('key', 'season_name').maybeSingle();
            if (error) {
                showFeedback(seasonFeedback, 'error', error.message);
            } else {
                seasonInput.value = data?.value || 'SEASON 01';
            }
            await loadAdmins();
        }

        seasonForm.addEventListener('submit', async event => {
            event.preventDefault();
            const value = seasonInput.value.trim();
            if (!value) {
                showFeedback(seasonFeedback, 'error', 'Укажи название сезона.');
                return;
            }
            seasonButton.disabled = true;
            seasonButton.textContent = 'СОХРАНЕНИЕ...';
            try {
                const { error } = await db.from('rstv_settings').upsert({
                    key: 'season_name',
                    value,
                    updated_at: new Date().toISOString(),
                    updated_by: currentUserId
                }, { onConflict: 'key' });
                if (error) throw error;
                showFeedback(seasonFeedback, 'success', 'Название сезона сохранено.');
            } catch (error) {
                showFeedback(seasonFeedback, 'error', error.message || 'Не удалось сохранить сезон.');
            } finally {
                seasonButton.disabled = false;
                seasonButton.textContent = 'СОХРАНИТЬ СЕЗОН';
            }
        });

        async function loadAdmins() {
            adminList.innerHTML = '<div class="admin-empty">Загрузка администраторов...</div>';
            try {
                const { data, error } = await db.rpc('rstv_list_admins');
                if (error) throw error;
                const rows = data || [];
                adminCount.textContent = `Всего: ${rows.length}`;
                adminList.innerHTML = rows.length ? rows.map(item => `
                    <article class="team-row">
                        <div class="team-row-main">
                            <div class="team-avatar">${item.role === 'owner' ? '★' : 'A'}</div>
                            <div>
                                <div class="team-name">${esc(item.email || item.user_id)}</div>
                                <div class="team-tag">${item.role === 'owner' ? 'ВЛАДЕЛЕЦ' : item.role === 'moderator' ? 'МОДЕРАТОР' : 'АДМИНИСТРАТОР'} · ${item.is_active ? 'АКТИВЕН' : 'ОТКЛЮЧЁН'}</div>
                            </div>
                        </div>
                        <div class="team-row-actions">
                            ${item.role === 'owner' ? '<span class="team-tag">ГЛАВНЫЙ ВЛАДЕЛЕЦ</span>' :
                                `<button type="button" class="delete-team" data-remove-rstv-admin="${esc(item.user_id)}" ${item.is_active ? '' : 'disabled'}>ОТКЛЮЧИТЬ</button>`}
                        </div>
                    </article>
                `).join('') : '<div class="admin-empty">Администраторы не найдены.</div>';
            } catch (error) {
                adminCount.textContent = 'Ошибка';
                adminList.innerHTML = `<div class="admin-empty">${esc(error.message || 'Не удалось загрузить список.')}</div>`;
            }
        }

        adminForm.addEventListener('submit', async event => {
            event.preventDefault();
            adminFeedback.className = 'admin-feedback';
            adminButton.disabled = true;
            adminButton.textContent = 'ДОБАВЛЕНИЕ...';
            try {
                const { error } = await db.rpc('rstv_add_admin_by_email', {
                    p_email: adminEmail.value.trim(),
                    p_role: adminRole.value
                });
                if (error) throw error;
                showFeedback(adminFeedback, 'success', 'Доступ администратора успешно добавлен.');
                adminForm.reset();
                await loadAdmins();
            } catch (error) {
                showFeedback(adminFeedback, 'error', error.message || 'Не удалось добавить администратора.');
            } finally {
                adminButton.disabled = false;
                adminButton.textContent = 'ДОБАВИТЬ ДОСТУП';
            }
        });

        adminList.addEventListener('click', async event => {
            const removeButton = event.target.closest('[data-remove-rstv-admin]');
            if (!removeButton) return;
            if (!confirm('Отключить доступ этого администратора?')) return;
            removeButton.disabled = true;
            try {
                const { error } = await db.rpc('rstv_remove_admin', {
                    p_user_id: removeButton.dataset.removeRstvAdmin
                });
                if (error) throw error;
                await loadAdmins();
            } catch (error) {
                alert(error.message || 'Не удалось отключить администратора.');
                removeButton.disabled = false;
            }
        });

        async function refreshAccess(user) {
            if (!user) {
                currentUserId = null;
                isOwner = false;
                button.hidden = true;
                button.style.display = 'none';
                return;
            }
            currentUserId = user.id;
            const { data, error } = await db.from('rstv_admins')
                .select('role,is_active')
                .eq('user_id', user.id)
                .maybeSingle();
            if (error) {
                console.error('RSTV owner settings access:', error);
                button.hidden = true;
                button.style.display = 'none';
                return;
            }
            isOwner = Boolean(data?.is_active && data.role === 'owner');
            button.hidden = !isOwner;
            button.style.display = isOwner ? 'flex' : 'none';
        }

        db.auth.onAuthStateChange((_event, session) => {
            Promise.resolve().then(() => refreshAccess(session?.user || null));
        });

        db.auth.getSession().then(({ data, error }) => {
            if (!error) refreshAccess(data.session?.user || null);
        });
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
        start();
    }
})();
