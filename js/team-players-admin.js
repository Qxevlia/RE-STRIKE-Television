
document.addEventListener('DOMContentLoaded', () => {
    const db = window.rstvSupabase;
    const teamsView = document.querySelector('#view-teams');

    if (!db || !teamsView) return;

    // Не создаём панель повторно
    if (document.querySelector('#team-players-admin')) return;

    // =====================================
    // СТИЛИ
    // =====================================

    const styles = document.createElement('style');

    styles.textContent = `
        #team-players-admin {
            width: 100%;
        }

        #team-players-admin .players-admin-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 16px;
        }

        #team-players-admin .players-admin-field label {
            display: block;
            margin-bottom: 9px;
            color: var(--gray);
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 1px;
        }

        #team-players-admin .players-admin-field input,
        #team-players-admin .players-admin-field select {
            width: 100%;
            min-height: 46px;
            padding: 0 13px;
            color: var(--white);
            background: var(--dark);
            border: 1px solid var(--border);
            border-radius: 4px;
            outline: none;
            font-family: inherit;
            font-size: 12px;
        }

        #team-players-admin .players-admin-field input:focus,
        #team-players-admin .players-admin-field select:focus {
            border-color: var(--yellow);
        }

        #team-players-admin .players-admin-field select option {
            background: var(--dark);
            color: var(--white);
        }

        #team-players-admin .players-section-label {
            margin: 20px 0 10px;
            color: var(--yellow);
            font-size: 11px;
            font-weight: 900;
            letter-spacing: 1px;
        }

        #team-players-admin .players-admin-list {
            display: flex;
            flex-direction: column;
            gap: 9px;
        }

        #team-players-admin .player-admin-card {
            display: grid;
            grid-template-columns: minmax(0, 1fr) auto;
            align-items: center;
            gap: 15px;
            padding: 15px;
            background: var(--dark);
            border: 1px solid var(--border);
            border-radius: 4px;
        }

        #team-players-admin .player-admin-name {
            color: var(--white);
            font-size: 13px;
            font-weight: 900;
            overflow-wrap: anywhere;
        }

        #team-players-admin .player-admin-id {
            margin-top: 6px;
            color: var(--gray);
            font-size: 10px;
            overflow-wrap: anywhere;
        }

        #team-players-admin .player-captain-label {
            color: var(--yellow);
            font-size: 10px;
            font-weight: 900;
        }

        #team-players-admin .player-admin-actions {
            display: flex !important;
            flex-wrap: wrap;
            align-items: center;
            justify-content: flex-end;
            gap: 7px;
        }

        #team-players-admin .player-admin-actions button {
            display: inline-flex !important;
            align-items: center;
            justify-content: center;
            min-height: 36px;
            padding: 0 11px;
            color: var(--white);
            background: #252525;
            border: 1px solid var(--border);
            border-radius: 4px;
            font-family: inherit;
            font-size: 9px;
            font-weight: 800;
            cursor: pointer;
            white-space: nowrap;
        }

        #team-players-admin .player-admin-actions button:hover {
            border-color: var(--yellow);
        }

        #team-players-admin .player-admin-actions button:disabled {
            opacity: .5;
            cursor: wait;
        }

        #team-players-admin .player-admin-actions .player-delete {
            display: inline-flex !important;
            color: #ff7777;
            border-color: rgba(255, 119, 119, .4);
            background: rgba(255, 60, 60, .08);
        }

        #team-players-admin .player-admin-actions .player-delete:hover {
            color: #ffffff;
            border-color: #ff7777;
            background: rgba(255, 60, 60, .2);
        }

        #team-players-admin .players-admin-feedback {
            display: none;
            margin-top: 15px;
            padding: 13px;
            border-radius: 4px;
            font-size: 11px;
            line-height: 1.6;
        }

        #team-players-admin .players-admin-feedback.visible {
            display: block;
        }

        #team-players-admin .players-admin-feedback.error {
            color: #ff7777;
            background: rgba(255, 60, 60, .08);
        }

        #team-players-admin .players-admin-feedback.success {
            color: #7ee0a0;
            background: rgba(50, 200, 100, .08);
        }

        @media(max-width: 700px) {
            #team-players-admin .players-admin-grid {
                grid-template-columns: 1fr;
            }

            #team-players-admin .player-admin-card {
                grid-template-columns: 1fr;
            }

            #team-players-admin .player-admin-actions {
                justify-content: flex-start;
            }
        }
    `;

    document.head.appendChild(styles);

    // =====================================
    // ИНТЕРФЕЙС
    // =====================================

    const playersSection = document.createElement('div');
    playersSection.id = 'team-players-admin';

    playersSection.innerHTML = `
        <div class="admin-panel">
            <h2 class="admin-panel-title">Управление составом</h2>

            <form id="player-form">
                <div class="players-admin-grid">

                    <div class="players-admin-field">
                        <label for="player-team">КОМАНДА</label>
                        <select id="player-team" required>
                            <option value="">Загрузка команд...</option>
                        </select>
                    </div>

                    <div class="players-admin-field">
                        <label for="player-nickname">ИГРОВОЙ НИК</label>
                        <input
                            id="player-nickname"
                            type="text"
                            maxlength="40"
                            placeholder="Nickname"
                            required
                        >
                    </div>

                    <div class="players-admin-field">
                        <label for="player-game-id">ИГРОВОЙ ID</label>
                        <input
                            id="player-game-id"
                            type="text"
                            maxlength="100"
                            placeholder="Game ID"
                            required
                        >
                    </div>

                    <div class="players-admin-field">
                        <label for="player-substitute">ТИП СОСТАВА</label>
                        <select id="player-substitute">
                            <option value="false">Основной состав</option>
                            <option value="true">Запасной</option>
                        </select>
                    </div>

                </div>

                <div class="team-form-actions">
                    <button
                        class="admin-action"
                        type="submit"
                        id="player-save-button"
                    >
                        ДОБАВИТЬ ИГРОКА
                    </button>
                </div>

                <div
                    class="players-admin-feedback"
                    id="player-feedback"
                    role="status"
                    aria-live="polite"
                ></div>
            </form>
        </div>

        <div class="admin-panel">
            <div class="teams-toolbar">
                <h2 class="admin-panel-title" style="margin:0">
                    Состав команды
                </h2>

                <div class="teams-count" id="players-count">
                    Выбери команду
                </div>
            </div>

            <div id="players-list">
                <div class="admin-empty">
                    Выбери команду, чтобы увидеть её игроков.
                </div>
            </div>
        </div>
    `;

    teamsView.appendChild(playersSection);

    // =====================================
    // ЭЛЕМЕНТЫ
    // =====================================

    const teamSelect = playersSection.querySelector('#player-team');
    const playerForm = playersSection.querySelector('#player-form');
    const nicknameInput = playersSection.querySelector('#player-nickname');
    const gameIdInput = playersSection.querySelector('#player-game-id');
    const substituteSelect = playersSection.querySelector('#player-substitute');
    const saveButton = playersSection.querySelector('#player-save-button');
    const feedback = playersSection.querySelector('#player-feedback');
    const playersList = playersSection.querySelector('#players-list');
    const playersCount = playersSection.querySelector('#players-count');

    let playersCache = [];
    let teamsCache = [];
    let requestNumber = 0;

    // =====================================
    // ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
    // =====================================

    function escapeHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        })[char]);
    }

    function showFeedback(type, message) {
        feedback.className = 'players-admin-feedback visible ' + type;
        feedback.textContent = message;
    }

    function clearFeedback() {
        feedback.className = 'players-admin-feedback';
        feedback.textContent = '';
    }

    // =====================================
    // ЗАГРУЗКА КОМАНД
    // =====================================

    async function loadTeams() {
        const { data, error } = await db
            .from('teams')
            .select('id, name, tag')
            .order('name', { ascending: true });

        if (error) {
            teamSelect.innerHTML =
                '<option value="">Ошибка загрузки команд</option>';

            showFeedback('error', error.message);
            return;
        }

        teamsCache = data || [];

        teamSelect.innerHTML =
            '<option value="">Выбери команду</option>' +
            teamsCache.map(team => `
                <option value="${team.id}">
                    ${escapeHTML(team.name)} (${escapeHTML(team.tag)})
                </option>
            `).join('');

        if (!teamsCache.length) {
            teamSelect.innerHTML =
                '<option value="">Команд пока нет</option>';
        }
    }

    // =====================================
    // ЗАГРУЗКА ИГРОКОВ
    // =====================================

    async function loadPlayers() {
        const teamId = teamSelect.value;
        const currentRequest = ++requestNumber;

        clearFeedback();

        if (!teamId) {
            playersCache = [];
            playersCount.textContent = 'Выбери команду';

            playersList.innerHTML = `
                <div class="admin-empty">
                    Выбери команду, чтобы увидеть её игроков.
                </div>
            `;

            return;
        }

        playersList.innerHTML =
            '<div class="admin-empty">Загрузка игроков...</div>';

        const { data, error } = await db
            .from('team_players')
            .select(`
                id,
                team_id,
                nickname,
                game_id,
                is_substitute,
                is_captain,
                display_order
            `)
            .eq('team_id', teamId)
            .order('display_order', { ascending: true })
            .order('id', { ascending: true });

        // Не показываем результат старого запроса
        if (currentRequest !== requestNumber) return;

        if (error) {
            playersList.innerHTML =
                '<div class="admin-empty">Ошибка загрузки игроков.</div>';

            showFeedback('error', error.message);
            return;
        }

        playersCache = data || [];

        renderPlayers();
    }

    // =====================================
    // КАРТОЧКА ИГРОКА
    // =====================================

    function createPlayerCard(player) {
        return `
            <article class="player-admin-card">

                <div>
                    <div class="player-admin-name">
                        ${escapeHTML(player.nickname)}

                        ${player.is_captain
                            ? '<span class="player-captain-label"> ★ КАПИТАН</span>'
                            : ''}
                    </div>

                    <div class="player-admin-id">
                        GAME ID: ${escapeHTML(player.game_id)}
                    </div>
                </div>

                <div class="player-admin-actions">

                    <button
                        type="button"
                        data-toggle-substitute="${player.id}"
                    >
                        ${player.is_substitute
                            ? 'В ОСНОВНОЙ'
                            : 'В ЗАПАС'}
                    </button>

                    <button
                        type="button"
                        data-toggle-captain="${player.id}"
                    >
                        ${player.is_captain
                            ? 'СНЯТЬ КАПИТАНА'
                            : 'КАПИТАН'}
                    </button>

                    <button
                        type="button"
                        class="player-delete"
                        data-delete-player="${player.id}"
                        title="Удалить игрока"
                    >
                        УДАЛИТЬ
                    </button>

                </div>
            </article>
        `;
    }

    // =====================================
    // ОТОБРАЖЕНИЕ ИГРОКОВ
    // =====================================

    function renderPlayers() {
        const activePlayers = playersCache.filter(
            player => !player.is_substitute
        );

        const substitutes = playersCache.filter(
            player => player.is_substitute
        );

        playersCount.textContent =
            `Основной состав: ${activePlayers.length} · Запасные: ${substitutes.length}`;

        playersList.innerHTML = `
            <div class="players-section-label">
                ОСНОВНОЙ СОСТАВ
            </div>

            <div class="players-admin-list">
                ${activePlayers.length
                    ? activePlayers.map(createPlayerCard).join('')
                    : '<div class="admin-empty">Основной состав пуст.</div>'}
            </div>

            <div class="players-section-label">
                ЗАПАСНЫЕ ИГРОКИ
            </div>

            <div class="players-admin-list">
                ${substitutes.length
                    ? substitutes.map(createPlayerCard).join('')
                    : '<div class="admin-empty">Запасных игроков пока нет.</div>'}
            </div>
        `;
    }

    // =====================================
    // ПЕРЕКЛЮЧЕНИЕ КОМАНД
    // =====================================

    teamSelect.addEventListener('change', () => {
        loadPlayers();
    });

    // =====================================
    // ДОБАВЛЕНИЕ ИГРОКА
    // =====================================

    playerForm.addEventListener('submit', async event => {
        event.preventDefault();

        clearFeedback();

        const teamId = teamSelect.value;
        const nickname = nicknameInput.value.trim();
        const gameId = gameIdInput.value.trim();
        const isSubstitute = substituteSelect.value === 'true';

        if (!teamId || !nickname || !gameId) {
            showFeedback('error', 'Заполни все поля.');
            return;
        }

        const selectedTeam = teamId;

        saveButton.disabled = true;
        saveButton.textContent = 'СОХРАНЕНИЕ...';

        try {
            const nextOrder = playersCache.length
                ? Math.max(
                    ...playersCache.map(player =>
                        Number(player.display_order) || 0
                    )
                ) + 1
                : 1;

            const { error } = await db
                .from('team_players')
                .insert({
                    team_id: teamId,
                    nickname,
                    game_id: gameId,
                    is_substitute: isSubstitute,
                    is_captain: false,
                    display_order: nextOrder
                });

            if (error) throw error;

            // Очищаем только поля игрока, сохраняя команду
            nicknameInput.value = '';
            gameIdInput.value = '';
            substituteSelect.value = 'false';

            teamSelect.value = selectedTeam;

            showFeedback('success', 'Игрок успешно добавлен.');

            await loadPlayers();

        } catch (error) {
            showFeedback('error', error.message);
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = 'ДОБАВИТЬ ИГРОКА';
        }
    });

    // =====================================
    // ДЕЙСТВИЯ С ИГРОКАМИ
    // =====================================

    playersList.addEventListener('click', async event => {
        const target = event.target;

        if (!(target instanceof Element)) return;

        const substituteButton =
            target.closest('[data-toggle-substitute]');

        const captainButton =
            target.closest('[data-toggle-captain]');

        const deleteButton =
            target.closest('[data-delete-player]');

        const button =
            substituteButton || captainButton || deleteButton;

        if (!button || button.disabled) return;

        const playerId =
            button.dataset.toggleSubstitute ||
            button.dataset.toggleCaptain ||
            button.dataset.deletePlayer;

        const player = playersCache.find(item =>
            String(item.id) === String(playerId)
        );

        if (!player) return;

        // УДАЛЕНИЕ
        if (deleteButton) {
            const confirmed = confirm(
                `Удалить игрока ${player.nickname}? Это действие нельзя отменить.`
            );

            if (!confirmed) return;
        }

        button.disabled = true;

        try {
            // Перевод в запас или основной состав
            if (substituteButton) {
                const { error } = await db
                    .from('team_players')
                    .update({
                        is_substitute: !player.is_substitute
                    })
                    .eq('id', player.id);

                if (error) throw error;

                showFeedback(
                    'success',
                    player.is_substitute
                        ? 'Игрок переведён в основной состав.'
                        : 'Игрок переведён в запас.'
                );
            }

            // Назначение или снятие капитана
            if (captainButton) {
                if (!player.is_captain) {
                    const { error: clearError } = await db
                        .from('team_players')
                        .update({ is_captain: false })
                        .eq('team_id', player.team_id);

                    if (clearError) throw clearError;
                }

                const { error } = await db
                    .from('team_players')
                    .update({
                        is_captain: !player.is_captain
                    })
                    .eq('id', player.id);

                if (error) throw error;

                showFeedback(
                    'success',
                    player.is_captain
                        ? 'Статус капитана снят.'
                        : 'Игрок назначен капитаном.'
                );
            }

            // Удаление игрока
            if (deleteButton) {
                const { error } = await db
                    .from('team_players')
                    .delete()
                    .eq('id', player.id);

                if (error) throw error;

                showFeedback('success', 'Игрок успешно удалён.');
            }

            await loadPlayers();

        } catch (error) {
            showFeedback('error', error.message);
            button.disabled = false;
        }
    });

    // =====================================
    // ЗАПУСК
    // =====================================

    loadTeams();
});
