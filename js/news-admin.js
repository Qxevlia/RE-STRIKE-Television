
document.addEventListener('DOMContentLoaded', () => {
    const db = window.rstvSupabase;
    const view = document.querySelector('#view-news');

    if (!db || !view) return;

    const BUCKET = 'news-images';
    const MAX_SIZE = 5 * 1024 * 1024;
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

    let newsCache = [];
    let selectedFile = null;
    let currentImageUrl = null;
    let removeCurrentImage = false;
    let previewUrl = null;
    let loaded = false;
    let loading = false;

    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        })[char]);
    }

    function validateNewsLink(value) {
        if (!value) return null;

        try {
            const url = new URL(value);
            if (!['http:', 'https:'].includes(url.protocol)) return null;
            return url.href;
        } catch {
            return null;
        }
    }

    function showFeedback(type, message) {
        const element = document.querySelector('#news-feedback');
        if (!element) return;

        element.className = `admin-feedback visible ${type}`;
        element.textContent = message;
    }

    function clearFeedback() {
        const element = document.querySelector('#news-feedback');
        if (!element) return;

        element.className = 'admin-feedback';
        element.textContent = '';
    }

    function revokePreview() {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            previewUrl = null;
        }
    }

    function getImagePath(url) {
        if (!url) return null;

        try {
            const parsed = new URL(url);
            const marker = `/storage/v1/object/public/${BUCKET}/`;
            const index = parsed.pathname.indexOf(marker);

            if (index === -1) return null;

            return decodeURIComponent(
                parsed.pathname.slice(index + marker.length)
            );
        } catch {
            return null;
        }
    }

    async function deleteImage(url) {
        const path = getImagePath(url);
        if (!path) return;

        const { error } = await db.storage.from(BUCKET).remove([path]);

        if (error) console.error('Ошибка удаления изображения:', error);
    }

    function renderPreview(url) {
        const preview = document.querySelector('#news-image-preview');
        const removeButton = document.querySelector('#news-image-remove');

        if (!preview || !removeButton) return;

        preview.innerHTML = '';

        if (url) {
            const image = document.createElement('img');
            image.src = url;
            image.alt = 'Обложка новости';
            preview.appendChild(image);
            removeButton.hidden = false;
        } else {
            preview.textContent = 'NO IMAGE';
            removeButton.hidden = true;
        }
    }

    function resetForm() {
        const form = document.querySelector('#news-form');
        if (!form) return;

        form.reset();

        document.querySelector('#news-id').value = '';
        document.querySelector('#news-form-title').textContent = 'Добавить новость';
        document.querySelector('#news-save-button').textContent = 'ОПУБЛИКОВАТЬ';
        document.querySelector('#news-cancel-button').hidden = true;
        document.querySelector('#news-image-file').value = '';

        selectedFile = null;
        currentImageUrl = null;
        removeCurrentImage = false;
        revokePreview();

        renderPreview(null);
        clearFeedback();
    }

    function formatDate(value) {
        if (!value) return '';

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';

        return new Intl.DateTimeFormat('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    }

    function buildNewsSection() {
        if (view.dataset.newsInitialized === 'true') return;

        view.dataset.newsInitialized = 'true';

        view.innerHTML = `
            <header class="dashboard-top">
                <div>
                    <div class="dashboard-eyebrow">RSTV DATABASE</div>
                    <h1 class="dashboard-title">News</h1>
                    <p class="dashboard-subtitle">
                        Публикация и управление новостями RSTV.
                    </p>
                </div>
                <div class="dashboard-status">
                    <span class="status-dot"></span> DATABASE CONNECTED
                </div>
            </header>

            <div class="admin-panel">
                <h2 class="admin-panel-title" id="news-form-title">
                    Добавить новость
                </h2>

                <form id="news-form">
                    <input type="hidden" id="news-id">

                    <div class="news-admin-field">
                        <label for="news-title">ЗАГОЛОВОК</label>
                        <input
                            class="team-input"
                            id="news-title"
                            type="text"
                            maxlength="150"
                            placeholder="Заголовок новости"
                            required
                        >
                    </div>

                    <div class="news-admin-field">
                        <label for="news-content">ТЕКСТ НОВОСТИ (НЕОБЯЗАТЕЛЬНО)</label>
                        <textarea
                            class="team-input"
                            id="news-content"
                            rows="8"
                            maxlength="20000"
                            placeholder="Напиши текст новости..."
                        ></textarea>
                    </div>

                    <div class="news-admin-field">
                        <label for="news-link">ССЫЛКА НА НОВОСТЬ (НЕОБЯЗАТЕЛЬНО)</label>
                        <input
                            class="team-input"
                            id="news-link"
                            type="url"
                            maxlength="2000"
                            placeholder="https://example.com/news"
                        >
                        <span class="avatar-upload-hint">
                            При нажатии на карточку пользователь перейдёт по этой ссылке.
                        </span>
                    </div>

                    <div class="news-admin-field">
                        <label>ОБЛОЖКА НОВОСТИ</label>

                        <div class="news-image-upload">
                            <div id="news-image-preview" class="news-image-preview">
                                NO IMAGE
                            </div>

                            <div class="news-image-controls">
                                <label
                                    for="news-image-file"
                                    class="avatar-upload-button"
                                >
                                    ВЫБРАТЬ ИЗОБРАЖЕНИЕ
                                </label>

                                <input
                                    type="file"
                                    id="news-image-file"
                                    class="avatar-file-input"
                                    accept="image/png,image/jpeg,image/webp"
                                >

                                <span class="avatar-upload-hint">
                                    PNG, JPG или WEBP. Максимум 5 МБ.
                                </span>

                                <button
                                    type="button"
                                    class="avatar-remove-button"
                                    id="news-image-remove"
                                    hidden
                                >
                                    УБРАТЬ ОБЛОЖКУ
                                </button>
                            </div>
                        </div>
                    </div>

                    <div class="team-form-actions">
                        <button
                            class="admin-action"
                            type="submit"
                            id="news-save-button"
                        >
                            ОПУБЛИКОВАТЬ
                        </button>

                        <button
                            class="admin-action secondary"
                            type="button"
                            id="news-cancel-button"
                            hidden
                        >
                            ОТМЕНА
                        </button>
                    </div>

                    <div
                        class="admin-feedback"
                        id="news-feedback"
                        role="status"
                        aria-live="polite"
                    ></div>
                </form>
            </div>

            <div class="admin-panel">
                <div class="teams-toolbar">
                    <h2 class="admin-panel-title" style="margin:0">
                        Опубликованные новости
                    </h2>
                    <div class="teams-count" id="news-count">
                        Загрузка...
                    </div>
                </div>

                <div class="news-admin-list" id="news-list">
                    <div class="admin-empty">Загрузка новостей...</div>
                </div>
            </div>
        `;

        addStyles();

        document.querySelector('#news-form').addEventListener('submit', saveNews);
        document.querySelector('#news-cancel-button').addEventListener('click', resetForm);
        document.querySelector('#news-image-file').addEventListener('change', handleFileSelection);
        document.querySelector('#news-image-remove').addEventListener('click', removeImage);
        document.querySelector('#news-list').addEventListener('click', handleListActions);
    }

    function addStyles() {
        if (document.querySelector('#rstv-news-admin-styles')) return;

        const style = document.createElement('style');
        style.id = 'rstv-news-admin-styles';

        style.textContent = `
            .news-admin-field { margin-bottom: 20px; }

            .news-admin-field > label {
                display: block;
                margin-bottom: 9px;
                color: var(--gray);
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 1px;
            }

            .news-admin-field textarea {
                display: block;
                min-height: 170px;
                padding: 13px;
                resize: vertical;
                line-height: 1.6;
            }

            .news-image-upload {
                display: flex;
                align-items: center;
                gap: 18px;
                flex-wrap: wrap;
                padding: 15px;
                background: var(--dark);
                border: 1px solid var(--border);
                border-radius: 4px;
            }

            .news-image-preview {
                width: 150px;
                height: 95px;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                overflow: hidden;
                color: var(--gray);
                background: #242424;
                border: 1px solid var(--border);
                border-radius: 4px;
                font-size: 10px;
                font-weight: 800;
            }

            .news-image-preview img {
                width: 100%;
                height: 100%;
                object-fit: cover;
            }

            .news-image-controls {
                display: flex;
                flex-direction: column;
                align-items: flex-start;
                gap: 9px;
            }

            .news-admin-list {
                display: flex;
                flex-direction: column;
                gap: 12px;
            }

            .news-admin-row {
                display: grid;
                grid-template-columns: 130px minmax(0, 1fr) auto;
                align-items: center;
                gap: 15px;
                padding: 14px;
                background: var(--dark);
                border: 1px solid var(--border);
                border-radius: 4px;
            }

            .news-admin-cover {
                width: 130px;
                height: 85px;
                overflow: hidden;
                background: #242424;
                border-radius: 4px;
            }

            .news-admin-cover img {
                width: 100%;
                height: 100%;
                object-fit: cover;
            }

            .news-admin-info { min-width: 0; }

            .news-admin-title {
                color: var(--white);
                font-size: 13px;
                font-weight: 900;
                overflow-wrap: anywhere;
            }

            .news-admin-date {
                margin-top: 8px;
                color: var(--gray);
                font-size: 10px;
            }

            .news-admin-link {
                margin-top: 7px;
                color: var(--yellow);
                font-size: 10px;
                overflow-wrap: anywhere;
            }

            .news-admin-actions {
                display: flex;
                flex-wrap: wrap;
                gap: 7px;
            }

            .news-admin-actions button {
                min-height: 34px;
                padding: 0 11px;
                color: var(--white);
                background: #252525;
                border: 1px solid var(--border);
                border-radius: 4px;
                font-family: inherit;
                font-size: 10px;
                font-weight: 800;
                cursor: pointer;
            }

            .news-admin-actions button:hover {
                border-color: var(--yellow);
            }

            .news-admin-actions .delete-news { color: #ff7777; }

            @media(max-width:700px) {
                .news-admin-row { grid-template-columns: 1fr; }
                .news-admin-cover {
                    width: 100%;
                    height: 160px;
                }
            }
        `;

        document.head.appendChild(style);
    }

    function handleFileSelection() {
        clearFeedback();

        const input = document.querySelector('#news-image-file');
        const file = input.files?.[0];

        if (!file) return;

        if (!ALLOWED_TYPES.includes(file.type)) {
            input.value = '';
            showFeedback('error', 'Поддерживаются только PNG, JPG и WEBP.');
            return;
        }

        if (file.size > MAX_SIZE) {
            input.value = '';
            showFeedback('error', 'Размер изображения не должен превышать 5 МБ.');
            return;
        }

        selectedFile = file;
        removeCurrentImage = false;

        revokePreview();
        previewUrl = URL.createObjectURL(file);

        renderPreview(previewUrl);
    }

    function removeImage() {
        selectedFile = null;
        document.querySelector('#news-image-file').value = '';
        revokePreview();

        if (currentImageUrl) {
            removeCurrentImage = true;
            currentImageUrl = null;
        }

        renderPreview(null);
        clearFeedback();
    }

    async function uploadImage(file) {
        const extensions = {
            'image/png': 'png',
            'image/jpeg': 'jpg',
            'image/webp': 'webp'
        };

        const extension = extensions[file.type];
        if (!extension) throw new Error('Неподдерживаемый формат изображения.');

        const path = `news/${crypto.randomUUID()}.${extension}`;

        const { error } = await db.storage.from(BUCKET).upload(path, file, {
            cacheControl: '3600',
            contentType: file.type,
            upsert: false
        });

        if (error) throw error;

        const { data } = db.storage.from(BUCKET).getPublicUrl(path);

        if (!data?.publicUrl) {
            await db.storage.from(BUCKET).remove([path]);
            throw new Error('Не удалось получить ссылку на изображение.');
        }

        return { url: data.publicUrl, path };
    }

    async function loadNews() {
        if (loading) return;
        loading = true;

        const list = document.querySelector('#news-list');
        const count = document.querySelector('#news-count');

        if (!list || !count) {
            loading = false;
            return;
        }

        list.innerHTML = '<div class="admin-empty">Загрузка новостей...</div>';

        const { data, error } = await db
            .from('rstv_news')
            .select('id, title, content, image_url, link, created_at, updated_at')
            .order('created_at', { ascending: false });

        loading = false;

        if (error) {
            loaded = false;
            list.innerHTML = `
                <div class="admin-empty">
                    Не удалось загрузить новости.<br><br>
                    ${escapeHTML(error.message)}
                </div>
            `;
            count.textContent = 'Ошибка';
            return;
        }

        newsCache = data || [];
        loaded = true;

        renderNews();
        updateDashboardNewsCount();
    }

    function updateDashboardNewsCount() {
        const element = document.querySelector('#dashboard-news-count');
        if (element) element.textContent = newsCache.length;
    }

    function renderNews() {
        const list = document.querySelector('#news-list');
        const count = document.querySelector('#news-count');

        if (!list || !count) return;

        count.textContent = `Всего новостей: ${newsCache.length}`;

        if (newsCache.length === 0) {
            list.innerHTML = `
                <div class="admin-empty">
                    Новостей пока нет. Добавь первую новость через форму выше.
                </div>
            `;
            return;
        }

        list.innerHTML = newsCache.map(news => {
            const cover = news.image_url
                ? `<img src="${escapeHTML(news.image_url)}" alt="">`
                : '';

            const link = news.link
                ? `<div class="news-admin-link">Ссылка: ${escapeHTML(news.link)}</div>`
                : '';

            return `
                <article class="news-admin-row">
                    <div class="news-admin-cover">${cover}</div>

                    <div class="news-admin-info">
                        <div class="news-admin-title">
                            ${escapeHTML(news.title)}
                        </div>
                        <div class="news-admin-date">
                            ${escapeHTML(formatDate(news.created_at))}
                        </div>
                        ${link}
                    </div>

                    <div class="news-admin-actions">
                        <button type="button" data-edit-news="${escapeHTML(news.id)}">
                            ИЗМЕНИТЬ
                        </button>

                        <button
                            type="button"
                            class="delete-news"
                            data-delete-news="${escapeHTML(news.id)}"
                        >
                            УДАЛИТЬ
                        </button>
                    </div>
                </article>
            `;
        }).join('');
    }

    async function saveNews(event) {
        event.preventDefault();
        clearFeedback();

        const id = document.querySelector('#news-id').value;
        const title = document.querySelector('#news-title').value.trim();

        // Пустой текст новости отправляем как '', а не null.
        const content = (document.querySelector('#news-content').value || '').trim();

        const rawLink = document.querySelector('#news-link').value.trim();

        if (!title) {
            showFeedback('error', 'Заполни заголовок новости.');
            return;
        }

        const link = validateNewsLink(rawLink);

        if (rawLink && !link) {
            showFeedback('error', 'Укажи корректную ссылку, начинающуюся с https:// или http://.');
            return;
        }

        const existing = id
            ? newsCache.find(item => String(item.id) === String(id))
            : null;

        const oldImageUrl = existing?.image_url || null;

        const saveButton = document.querySelector('#news-save-button');
        const cancelButton = document.querySelector('#news-cancel-button');

        saveButton.disabled = true;
        cancelButton.disabled = true;
        saveButton.textContent = 'СОХРАНЕНИЕ...';

        let uploaded = null;

        try {
            let imageUrl = currentImageUrl;

            if (selectedFile) {
                showFeedback('success', 'Загружаем обложку...');
                uploaded = await uploadImage(selectedFile);
                imageUrl = uploaded.url;
            }

            if (removeCurrentImage) imageUrl = null;

            const payload = {
                title,
                content: content,
                image_url: imageUrl || null,
                link,
                updated_at: new Date().toISOString()
            };

            let result;

            if (id) {
                result = await db.from('rstv_news').update(payload).eq('id', id);
            } else {
                result = await db.from('rstv_news').insert(payload);
            }

            if (result.error) throw result.error;

            if (oldImageUrl && oldImageUrl !== imageUrl) {
                await deleteImage(oldImageUrl);
            }

            resetForm();
            showFeedback('success', id ? 'Новость обновлена.' : 'Новость опубликована.');

            await loadNews();

        } catch (error) {
            if (uploaded?.path) {
                const { error: cleanupError } = await db.storage
                    .from(BUCKET)
                    .remove([uploaded.path]);

                if (cleanupError) {
                    console.error('Не удалось удалить загруженную обложку:', cleanupError);
                }
            }

            showFeedback('error', error.message || 'Не удалось сохранить новость.');

        } finally {
            saveButton.disabled = false;
            cancelButton.disabled = false;

            saveButton.textContent =
                document.querySelector('#news-id').value
                    ? 'СОХРАНИТЬ ИЗМЕНЕНИЯ'
                    : 'ОПУБЛИКОВАТЬ';
        }
    }

    async function handleListActions(event) {
        const editButton = event.target.closest('[data-edit-news]');
        const deleteButton = event.target.closest('[data-delete-news]');

        if (editButton) {
            const news = newsCache.find(item =>
                String(item.id) === editButton.dataset.editNews
            );

            if (!news) return;

            resetForm();

            document.querySelector('#news-id').value = news.id;
            document.querySelector('#news-title').value = news.title;
            document.querySelector('#news-content').value = news.content || '';
            document.querySelector('#news-link').value = news.link || '';

            currentImageUrl = news.image_url || null;
            removeCurrentImage = false;

            renderPreview(currentImageUrl);

            document.querySelector('#news-form-title').textContent = 'Редактирование новости';
            document.querySelector('#news-save-button').textContent = 'СОХРАНИТЬ ИЗМЕНЕНИЯ';
            document.querySelector('#news-cancel-button').hidden = false;

            document.querySelector('#news-form').scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }

        if (deleteButton) {
            const news = newsCache.find(item =>
                String(item.id) === deleteButton.dataset.deleteNews
            );

            if (!news) return;
            if (!confirm(`Удалить новость «${news.title}»?`)) return;

            deleteButton.disabled = true;

            const { error } = await db
                .from('rstv_news')
                .delete()
                .eq('id', news.id);

            if (error) {
                showFeedback('error', 'Не удалось удалить новость: ' + error.message);
                deleteButton.disabled = false;
                return;
            }

            if (news.image_url) await deleteImage(news.image_url);

            resetForm();
            showFeedback('success', 'Новость удалена.');

            await loadNews();
        }
    }

    async function initializeNews() {
        buildNewsSection();

        if (loaded) {
            renderNews();
            return;
        }

        const { data, error } = await db.auth.getUser();

        if (error || !data?.user) {
            showFeedback('error', 'Необходимо войти в аккаунт администратора.');
            return;
        }

        const { data: admin, error: adminError } = await db
            .from('rstv_admins')
            .select('user_id')
            .eq('user_id', data.user.id)
            .eq('is_active', true)
            .maybeSingle();

        if (adminError || !admin) {
            showFeedback('error', 'Доступ к управлению новостями запрещён.');
            return;
        }

        await loadNews();
    }

    document.addEventListener('click', event => {
        const trigger = event.target.closest('[data-view="news"]');
        if (trigger) initializeNews();
    });
});
