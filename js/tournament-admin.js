
document.addEventListener('DOMContentLoaded', () => {
    const db = window.rstvSupabase;
    const root = document.querySelector('#tournament-admin-root');

    if (!db || !root) return;

    let teams = [];
    let tournaments = [];
    let participants = [];
    let tournamentMatches = [];
    let bannerFile = null;
    let loading = false;

    const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

    // =====================================
    // СТИЛИ
    // =====================================

    const styles = document.createElement('style');

    styles.textContent = `
        .ta-grid {
            display:grid;
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:16px;
        }

        .ta-field label {
            display:block;
            margin-bottom:9px;
            color:var(--gray);
            font-size:10px;
            font-weight:800;
            letter-spacing:1px;
        }

        .ta-field input,
        .ta-field textarea,
        .ta-field select {
            width:100%;
            min-height:44px;
            padding:11px 13px;
            color:var(--white);
            background:var(--dark);
            border:1px solid var(--border);
            border-radius:4px;
            outline:none;
            font-family:inherit;
            font-size:12px;
        }

        .ta-field textarea {
            min-height:100px;
            resize:vertical;
        }

        .ta-field input:focus,
        .ta-field textarea:focus,
        .ta-field select:focus {
            border-color:var(--yellow);
        }

        .ta-full { grid-column:1/-1; }

        .ta-hint {
            margin-top:7px;
            color:var(--gray);
            font-size:10px;
            line-height:1.6;
        }

        .ta-banner {
            display:flex;
            align-items:center;
            gap:16px;
            padding:14px;
            background:var(--dark);
            border:1px solid var(--border);
            border-radius:4px;
            flex-wrap:wrap;
        }

        .ta-banner-preview {
            width:150px;
            height:85px;
            display:flex;
            align-items:center;
            justify-content:center;
            overflow:hidden;
            flex-shrink:0;
            color:var(--gray);
            background:#242424;
            border:1px solid var(--border);
            border-radius:4px;
            font-size:10px;
        }

        .ta-banner-preview img {
            width:100%;
            height:100%;
            object-fit:cover;
        }

        .ta-file { display:none; }

        .ta-file-button {
            display:inline-flex;
            align-items:center;
            justify-content:center;
            min-height:38px;
            padding:0 14px;
            color:var(--black);
            background:var(--yellow);
            border-radius:4px;
            font-size:10px;
            font-weight:900;
            cursor:pointer;
        }

        .ta-bracket-options {
            display:grid;
            grid-template-columns:repeat(3,minmax(0,1fr));
            gap:10px;
        }

        .ta-bracket-option {
            position:relative;
        }

        .ta-bracket-option input {
            position:absolute;
            opacity:0;
            pointer-events:none;
        }

        .ta-bracket-option span {
            min-height:75px;
            display:flex;
            flex-direction:column;
            align-items:center;
            justify-content:center;
            gap:7px;
            color:var(--gray);
            background:var(--dark);
            border:1px solid var(--border);
            border-radius:4px;
            cursor:pointer;
            transition:.2s;
        }

        .ta-bracket-option strong {
            color:var(--white);
            font-size:20px;
        }

        .ta-bracket-option small {
            font-size:9px;
        }

        .ta-bracket-option input:checked + span {
            color:var(--yellow);
            background:rgba(245,208,0,.06);
            border-color:var(--yellow);
        }

        .ta-team-toolbar {
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:12px;
            margin-bottom:13px;
            flex-wrap:wrap;
        }

        .ta-team-counter {
            color:var(--yellow);
            font-size:11px;
            font-weight:900;
        }

        .ta-team-list {
            display:grid;
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:8px;
            max-height:430px;
            overflow-y:auto;
        }

        .ta-team-option {
            display:flex;
            align-items:center;
            gap:11px;
            min-width:0;
            padding:11px;
            background:var(--dark);
            border:1px solid var(--border);
            border-radius:4px;
            cursor:pointer;
        }

        .ta-team-option:has(input:checked) {
            border-color:var(--yellow);
            background:rgba(245,208,0,.045);
        }

        .ta-team-option input {
            width:15px;
            height:15px;
            flex-shrink:0;
            accent-color:var(--yellow);
        }

        .ta-team-option img,
        .ta-team-placeholder {
            width:35px;
            height:35px;
            flex-shrink:0;
            object-fit:cover;
            border-radius:4px;
            background:#242424;
        }

        .ta-team-placeholder {
            display:flex;
            align-items:center;
            justify-content:center;
            color:var(--yellow);
            font-size:13px;
            font-weight:900;
        }

        .ta-team-info {
            min-width:0;
        }

        .ta-team-info strong {
            display:block;
            overflow:hidden;
            color:var(--white);
            font-size:11px;
            text-overflow:ellipsis;
            white-space:nowrap;
        }

        .ta-team-info small {
            display:block;
            margin-top:4px;
            color:var(--gray);
            font-size:9px;
        }

        .ta-list {
            display:flex;
            flex-direction:column;
            gap:10px;
        }

        .ta-tournament {
            padding:16px;
            background:var(--dark);
            border:1px solid var(--border);
            border-radius:4px;
        }

        .ta-tournament-top {
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:15px;
            flex-wrap:wrap;
        }

        .ta-tournament-info {
            min-width:0;
        }

        .ta-tournament-info strong {
            display:block;
            color:var(--white);
            font-size:13px;
            font-weight:900;
        }

        .ta-tournament-info small {
            display:block;
            margin-top:7px;
            color:var(--gray);
            font-size:10px;
            line-height:1.6;
        }

        .ta-tournament-actions {
            display:flex;
            align-items:center;
            gap:8px;
            flex-wrap:wrap;
        }

        .ta-status {
            min-height:32px;
            padding:0 9px;
            color:var(--white);
            background:#252525;
            border:1px solid var(--border);
            border-radius:4px;
            font-family:inherit;
            font-size:10px;
        }

        .ta-manage {
            margin-top:15px;
            padding-top:14px;
            border-top:1px solid var(--border);
        }

        .ta-manage summary {
            color:var(--yellow);
            font-size:10px;
            font-weight:900;
            cursor:pointer;
        }

        .ta-manage-content {
            margin-top:13px;
        }

        .ta-manage-content p {
            margin-bottom:10px;
            color:var(--gray);
            font-size:10px;
            line-height:1.6;
        }

        .ta-add-list {
            display:grid;
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:7px;
            max-height:260px;
            overflow-y:auto;
        }

        .ta-add-list .ta-team-option {
            padding:8px;
        }

        .ta-add-list .ta-team-option img,
        .ta-add-list .ta-team-placeholder {
            width:29px;
            height:29px;
        }

        .ta-add-button {
            margin-top:12px;
        }

        .ta-feedback {
            display:none;
            margin-top:15px;
            padding:13px;
            border-radius:4px;
            font-size:11px;
            line-height:1.6;
        }

        .ta-feedback.visible { display:block; }

        .ta-feedback.error {
            color:#ff7777;
            background:rgba(255,60,60,.08);
        }

        .ta-feedback.success {
            color:#7ee0a0;
            background:rgba(50,200,100,.08);
        }

        .ta-loading {
            padding:20px;
            color:var(--gray);
            font-size:11px;
            text-align:center;
        }

        /* Управление матчами */

        .ta-match-list {
            display:grid;
            gap:10px;
            margin-top:12px;
        }

        .ta-match-card {
            padding:13px;
            background:#151515;
            border:1px solid var(--border);
            border-radius:4px;
        }

        .ta-match-heading {
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:10px;
            margin-bottom:10px;
            color:var(--gray);
            font-size:9px;
            font-weight:800;
            letter-spacing:.7px;
        }

        .ta-match-status {
            color:var(--yellow);
        }

        .ta-match-status.completed {
            color:#7ee0a0;
        }

        .ta-match-teams {
            display:grid;
            grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);
            align-items:center;
            gap:10px;
            margin-bottom:12px;
        }

        .ta-match-team {
            min-width:0;
            color:var(--white);
            font-size:11px;
            font-weight:800;
            overflow-wrap:anywhere;
        }

        .ta-match-team:last-child {
            text-align:right;
        }

        .ta-match-vs {
            color:var(--gray);
            font-size:9px;
        }

        .ta-match-result {
            color:#7ee0a0;
            font-size:10px;
            margin-top:5px;
        }

        .ta-match-eliminated {
            color:#ff8585;
            font-size:10px;
            margin-top:3px;
        }

        .ta-match-form {
            display:grid;
            grid-template-columns:1fr 1fr minmax(150px,1.4fr) auto;
            gap:8px;
            align-items:end;
        }

        .ta-match-form label {
            display:block;
            margin-bottom:5px;
            color:var(--gray);
            font-size:9px;
            font-weight:800;
        }

        .ta-match-form input,
        .ta-match-form select {
            width:100%;
            min-width:0;
            height:38px;
            padding:7px 9px;
            color:var(--white);
            background:var(--dark);
            border:1px solid var(--border);
            border-radius:4px;
            font:inherit;
            font-size:11px;
        }

        .ta-match-form button {
            min-height:38px;
            white-space:nowrap;
        }

        .ta-match-note {
            color:var(--gray);
            font-size:10px;
            line-height:1.5;
            margin-top:8px;
        }

        @media(max-width:700px) {
            .ta-grid,
            .ta-team-list,
            .ta-add-list {
                grid-template-columns:1fr;
            }

            .ta-match-form {
                grid-template-columns:1fr 1fr;
            }

            .ta-match-form .ta-match-winner-field {
                grid-column:1/-1;
            }

            .ta-match-form button {
                grid-column:1/-1;
                width:100%;
            }
        }

        @media(max-width:380px) {
            .ta-bracket-options {
                gap:6px;
            }

            .ta-bracket-option span {
                min-height:65px;
            }
        }
    `;

    document.head.appendChild(styles);

    // =====================================
    // ИНТЕРФЕЙС
    // =====================================

    root.innerHTML = `
        <div class="admin-panel">
            <h2 class="admin-panel-title">Создать турнир</h2>

            <form id="ta-create-form">
                <div class="ta-grid">

                    <div class="ta-field ta-full">
                        <label for="ta-name">НАЗВАНИЕ ТУРНИРА</label>
                        <input id="ta-name" type="text" maxlength="80"
                            placeholder="Например: RSTV WINTER CUP" required>
                    </div>

                    <div class="ta-field ta-full">
                        <label for="ta-description">ОПИСАНИЕ</label>
                        <textarea id="ta-description" maxlength="2000"
                            placeholder="Информация о турнире..."></textarea>
                    </div>

                    <div class="ta-field ta-full">
                        <label>БАННЕР ТУРНИРА</label>
                        <div class="ta-banner">
                            <div class="ta-banner-preview" id="ta-banner-preview">
                                ПРЕДПРОСМОТР
                            </div>
                            <div>
                                <label class="ta-file-button" for="ta-banner-file">
                                    ВЫБРАТЬ БАННЕР
                                </label>
                                <input class="ta-file" id="ta-banner-file"
                                    type="file" accept="image/png,image/jpeg,image/webp">
                                <div class="ta-hint">PNG, JPG или WEBP. Максимум 5 МБ.</div>
                            </div>
                        </div>
                    </div>

                    <div class="ta-field ta-full">
                        <label>РАЗМЕР ТУРНИРНОЙ СЕТКИ</label>
                        <div class="ta-bracket-options">
                            ${[8, 16, 32].map((size, index) => `
                                <label class="ta-bracket-option">
                                    <input type="radio" name="ta-size"
                                        value="${size}" ${index === 0 ? 'checked' : ''}>
                                    <span>
                                        <strong>${size}</strong>
                                        <small>КОМАНД</small>
                                    </span>
                                </label>
                            `).join('')}
                        </div>
                        <div class="ta-hint">
                            Это максимальное количество участников.
                            Можно создать турнир даже с одной командой,
                            а остальных добавить позже.
                        </div>
                    </div>

                    <div class="ta-field">
                        <label for="ta-start-date">ДАТА НАЧАЛА</label>
                        <input id="ta-start-date" type="date">
                    </div>

                    <div class="ta-field">
                        <label for="ta-end-date">ДАТА ОКОНЧАНИЯ</label>
                        <input id="ta-end-date" type="date">
                    </div>

                    <div class="ta-field ta-full">
                        <div class="ta-team-toolbar">
                            <label style="margin:0">УЧАСТНИКИ ТУРНИРА</label>
                            <div class="ta-team-counter" id="ta-team-counter">
                                Выбрано: 0 / 8
                            </div>
                        </div>

                        <div class="ta-team-list" id="ta-team-list">
                            <div class="ta-loading">Загрузка команд...</div>
                        </div>

                        <div class="ta-hint">
                            Выбирай доступные команды. Посев будет автоматически
                            определяться по рейтингу RCP.
                        </div>
                    </div>
                </div>

                <div class="team-form-actions">
                    <button class="admin-action" id="ta-create-button" type="submit">
                        СОЗДАТЬ ТУРНИР И СЕТКУ
                    </button>
                </div>

                <div class="ta-feedback" id="ta-create-feedback"
                    role="status" aria-live="polite"></div>
            </form>
        </div>

        <div class="admin-panel">
            <h2 class="admin-panel-title">Созданные турниры</h2>
            <div class="ta-list" id="ta-tournament-list">
                <div class="ta-loading">Загрузка турниров...</div>
            </div>
            <div class="ta-feedback" id="ta-list-feedback"
                role="status" aria-live="polite"></div>
        </div>
    `;

    const $ = selector => root.querySelector(selector);

    // =====================================
    // ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
    // =====================================

    function showFeedback(element, message, type = 'success') {
        element.textContent = message;
        element.className = `ta-feedback visible ${type}`;
    }

    function hideFeedback(element) {
        element.textContent = '';
        element.className = 'ta-feedback';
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

    function getSelectedSize() {
        return Number(root.querySelector('input[name="ta-size"]:checked').value);
    }

    function sortTeams(list) {
        return [...list].sort((a, b) => {
            const difference = Number(b.pts || 0) - Number(a.pts || 0);
            return difference || String(a.name).localeCompare(String(b.name));
        });
    }

    function getSelectedTeams() {
        const ids = [...root.querySelectorAll('.ta-team-checkbox:checked')]
            .map(input => String(input.value));

        return sortTeams(teams.filter(team => ids.includes(String(team.id))));
    }

    function updateTeamCounter() {
        $('#ta-team-counter').textContent =
            `Выбрано: ${getSelectedTeams().length} / ${getSelectedSize()}`;
    }

    // Порядок мест в стандартной турнирной сетке.
    function getSeedOrder(size) {
        let order = [1, 4, 2, 3];

        while (order.length < size) {
            const nextSize = order.length * 2;

            order = order.flatMap(seed => [
                seed,
                nextSize + 1 - seed
            ]);
        }

        return order;
    }

    function getRounds(size) {
        const rounds = [];
        let matches = size / 2;
        let round = 1;

        while (matches >= 1) {
            rounds.push({
                round_number: round,
                match_count: matches
            });

            matches /= 2;
            round++;
        }

        return rounds;
    }

    function getFileExtension(file) {
        return {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp'
        }[file.type] || null;
    }

    function teamAvatar(team, small = false) {
        if (team.avatar_url) {
            return `<img src="${escapeHTML(team.avatar_url)}" alt="">`;
        }

        return `<span class="ta-team-placeholder">${escapeHTML(
            String(team.name || '?').charAt(0)
        )}</span>`;
    }

    // =====================================
    // ПРОВЕРКА АДМИНИСТРАТОРА
    // =====================================

    async function checkAdmin() {
        const { data: { user }, error } = await db.auth.getUser();

        if (error || !user) {
            throw new Error('Не удалось подтвердить вход администратора.');
        }

        const { data, error: adminError } = await db
            .from('rstv_admins')
            .select('user_id')
            .eq('user_id', user.id)
            .eq('is_active', true)
            .maybeSingle();

        if (adminError || !data) {
            throw new Error('У вас нет прав администратора.');
        }

        return user;
    }

    // =====================================
    // КОМАНДЫ
    // =====================================

    async function loadTeams() {
        const { data, error } = await db
            .from('teams')
            .select('id, name, tag, pts, wins, losses, avatar_url')
            .order('pts', { ascending: false });

        if (error) {
            $('#ta-team-list').innerHTML =
                '<div class="admin-empty">Не удалось загрузить команды.</div>';
            throw error;
        }

        teams = data || [];
        renderTeams();

        // Если список турниров загрузился раньше команд, обновляем карточки.
        if (tournaments.length) renderTournaments();
    }

    function renderTeams() {
        const list = $('#ta-team-list');

        if (!teams.length) {
            list.innerHTML = `
                <div class="admin-empty">Пока нет зарегистрированных команд.</div>
            `;

            updateTeamCounter();
            return;
        }

        list.innerHTML = sortTeams(teams).map(team => `
            <label class="ta-team-option">
                <input class="ta-team-checkbox" type="checkbox"
                    value="${String(team.id)}">
                ${teamAvatar(team)}
                <span class="ta-team-info">
                    <strong>${escapeHTML(team.name)}</strong>
                    <small>${escapeHTML(team.tag || '')} · ${Number(team.pts || 0)} RCP</small>
                </span>
            </label>
        `).join('');

        updateTeamCounter();
    }

    // =====================================
    // ЗАГРУЗКА ТУРНИРОВ И УЧАСТНИКОВ
    // =====================================

    async function loadTournaments() {
        const { data, error } = await db
            .from('rstv_tournaments')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;

        tournaments = data || [];

        const { data: participantData, error: participantError } = await db
            .from('rstv_tournament_teams')
            .select('id, tournament_id, team_id, seed');

        if (participantError) throw participantError;

        participants = participantData || [];

        const { data: matchData, error: matchError } = await db
            .from('rstv_tournament_matches')
            .select(`
                id,
                tournament_id,
                round_number,
                match_number,
                team1_id,
                team2_id,
                team1_score,
                team2_score,
                winner_id,
                status,
                next_match_id
            `)
            .order('round_number', { ascending: true })
            .order('match_number', { ascending: true });

        if (matchError) throw matchError;

        tournamentMatches = matchData || [];

        renderTournaments();
        updateDashboardCount();
    }

    function getTeamById(teamId) {
        if (teamId == null) return null;

        return teams.find(team =>
            String(team.id) === String(teamId)
        ) || null;
    }

    // =====================================
    // ОТОБРАЖЕНИЕ МАТЧЕЙ ТУРНИРА
    // =====================================

    function renderTournamentMatches(tournament) {
        const matches = tournamentMatches
            .filter(match =>
                String(match.tournament_id) === String(tournament.id)
            )
            .sort((a, b) =>
                Number(a.round_number) - Number(b.round_number) ||
                Number(a.match_number) - Number(b.match_number)
            );

        if (!matches.length) {
            return `
                <p class="ta-match-note">
                    Матчи для этого турнира ещё не созданы.
                </p>
            `;
        }

        return `
            <div class="ta-match-list">
                ${matches.map(match => {
                    const team1 = getTeamById(match.team1_id);
                    const team2 = getTeamById(match.team2_id);
                    const winner = getTeamById(match.winner_id);

                    const completed = match.status === 'completed';
                    const hasBothTeams = Boolean(match.team1_id && match.team2_id);

                    const team1Name = team1
                        ? team1.name
                        : 'Ожидает команду';

                    const team2Name = team2
                        ? team2.name
                        : 'Ожидает команду';

                    const statusText = completed
                        ? 'ЗАВЕРШЁН'
                        : match.status === 'live'
                            ? 'LIVE'
                            : 'ОЖИДАЕТСЯ';

                    const eliminated = completed
                        ? (
                            String(match.winner_id) === String(match.team1_id)
                                ? team2Name
                                : team1Name
                        )
                        : '';

                    return `
                        <div class="ta-match-card">

                            <div class="ta-match-heading">
                                <span>
                                    РАУНД ${Number(match.round_number)}
                                    · МАТЧ ${Number(match.match_number)}
                                </span>

                                <span class="ta-match-status ${completed ? 'completed' : ''}">
                                    ${statusText}
                                </span>
                            </div>

                            <div class="ta-match-teams">
                                <div class="ta-match-team">
                                    ${escapeHTML(team1Name)}
                                </div>

                                <div class="ta-match-vs">VS</div>

                                <div class="ta-match-team">
                                    ${escapeHTML(team2Name)}
                                </div>
                            </div>

                            ${completed ? `
                                <div class="ta-match-result">
                                    Победитель:
                                    ${escapeHTML(winner?.name || 'Не определён')}
                                    ·
                                    ${escapeHTML(match.team1_score)}
                                    :
                                    ${escapeHTML(match.team2_score)}
                                </div>

                                <div class="ta-match-eliminated">
                                    Выбыла: ${escapeHTML(eliminated || '—')}
                                </div>
                            ` : hasBothTeams ? `
                                <form class="ta-match-form"
                                    data-match-form="${String(match.id)}">

                                    <div>
                                        <label for="ta-score-a-${String(match.id)}">
                                            СЧЁТ ${escapeHTML(team1?.tag || team1Name)}
                                        </label>

                                        <input
                                            id="ta-score-a-${String(match.id)}"
                                            type="number"
                                            min="0"
                                            step="1"
                                            inputmode="numeric"
                                            required
                                            data-score-one>
                                    </div>

                                    <div>
                                        <label for="ta-score-b-${String(match.id)}">
                                            СЧЁТ ${escapeHTML(team2?.tag || team2Name)}
                                        </label>

                                        <input
                                            id="ta-score-b-${String(match.id)}"
                                            type="number"
                                            min="0"
                                            step="1"
                                            inputmode="numeric"
                                            required
                                            data-score-two>
                                    </div>

                                    <div class="ta-match-winner-field">
                                        <label for="ta-winner-${String(match.id)}">
                                            ПОБЕДИТЕЛЬ ПРИ НИЧЬЕ
                                        </label>

                                        <select
                                            id="ta-winner-${String(match.id)}"
                                            data-winner-select>

                                            <option value="">
                                                Определить по счёту
                                            </option>

                                            <option value="${String(match.team1_id)}">
                                                ${escapeHTML(team1Name)}
                                            </option>

                                            <option value="${String(match.team2_id)}">
                                                ${escapeHTML(team2Name)}
                                            </option>
                                        </select>
                                    </div>

                                    <button class="admin-action" type="submit">
                                        СОХРАНИТЬ
                                    </button>
                                </form>

                                <div class="ta-match-note">
                                    При равном счёте обязательно выбери победителя.
                                    После сохранения он автоматически попадёт
                                    в следующий раунд.
                                </div>
                            ` : `
                                <div class="ta-match-note">
                                    Ожидается заполнение обеих команд.
                                    Если одна команда проходит без матча,
                                    это нужно обработать отдельно.
                                </div>
                            `}

                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    // =====================================
    // ОТОБРАЖЕНИЕ ТУРНИРОВ
    // =====================================

    function renderTournaments() {
        const list = $('#ta-tournament-list');

        if (!tournaments.length) {
            list.innerHTML = `
                <div class="admin-empty">
                    Турниров пока нет. Создай первый турнир выше.
                </div>
            `;
            return;
        }

        const statusLabels = {
            upcoming: 'ОЖИДАЕТСЯ',
            live: 'ИДЁТ',
            completed: 'ЗАВЕРШЁН'
        };

        list.innerHTML = tournaments.map(tournament => {
            const tournamentParticipants = participants
                .filter(item =>
                    String(item.tournament_id) === String(tournament.id)
                );

            const participantIds = tournamentParticipants.map(item =>
                String(item.team_id)
            );

            const availableTeams = sortTeams(
                teams.filter(team =>
                    !participantIds.includes(String(team.id))
                )
            );

            const count = tournamentParticipants.length;
            const limit = Number(tournament.team_limit);
            const canAdd = tournament.status === 'upcoming' && count < limit;

            const currentTeams = [...tournamentParticipants]
                .sort((a, b) => Number(a.seed) - Number(b.seed))
                .map(item => {
                    const team = teams.find(t =>
                        String(t.id) === String(item.team_id)
                    );

                    return team
                        ? `<span class="ta-hint">
                            #${item.seed} — ${escapeHTML(team.name)}
                            (${Number(team.pts || 0)} RCP)
                           </span>`
                        : '';
                }).join('<br>');

            return `
                <div class="ta-tournament">

                    <div class="ta-tournament-top">
                        <div class="ta-tournament-info">
                            <strong>${escapeHTML(tournament.name)}</strong>

                            <small>
                                Сетка: ${limit} мест
                                · Участников: ${count}/${limit}
                                <br>
                                Статус:
                                ${statusLabels[tournament.status] || tournament.status}
                            </small>
                        </div>

                        <div class="ta-tournament-actions">
                            <select class="ta-status"
                                data-status-id="${String(tournament.id)}"
                                aria-label="Статус турнира">

                                <option value="upcoming"
                                    ${tournament.status === 'upcoming' ? 'selected' : ''}>
                                    Ожидается
                                </option>

                                <option value="live"
                                    ${tournament.status === 'live' ? 'selected' : ''}>
                                    Идёт
                                </option>

                                <option value="completed"
                                    ${tournament.status === 'completed' ? 'selected' : ''}>
                                    Завершён
                                </option>
                            </select>

                            <button class="admin-action danger" type="button"
                                data-delete-id="${String(tournament.id)}">
                                УДАЛИТЬ
                            </button>
                        </div>
                    </div>

                    <div class="ta-manage">
                        <details>
                            <summary>УЧАСТНИКИ И ДОБАВЛЕНИЕ КОМАНД</summary>

                            <div class="ta-manage-content">
                                <p>
                                    ${count
                                        ? 'Текущие участники по посеву:'
                                        : 'Пока нет участников.'}
                                    <br>
                                    ${currentTeams || ''}
                                </p>

                                ${canAdd ? `
                                    <p>
                                        Можно добавить ещё ${limit - count} команд.
                                        После добавления посев обновится по RCP.
                                    </p>

                                    ${availableTeams.length ? `
                                        <div class="ta-add-list">
                                            ${availableTeams.map(team => `
                                                <label class="ta-team-option">
                                                    <input class="ta-add-checkbox"
                                                        type="checkbox"
                                                        data-tournament-id="${String(tournament.id)}"
                                                        value="${String(team.id)}">

                                                    ${teamAvatar(team, true)}

                                                    <span class="ta-team-info">
                                                        <strong>
                                                            ${escapeHTML(team.name)}
                                                        </strong>

                                                        <small>
                                                            ${Number(team.pts || 0)} RCP
                                                        </small>
                                                    </span>
                                                </label>
                                            `).join('')}
                                        </div>

                                        <button class="admin-action ta-add-button"
                                            type="button"
                                            data-add-tournament="${String(tournament.id)}">
                                            ДОБАВИТЬ ВЫБРАННЫЕ КОМАНДЫ
                                        </button>
                                    ` : `
                                        <p>Нет доступных команд для добавления.</p>
                                    `}
                                ` : `
                                    <p>
                                        ${tournament.status !== 'upcoming'
                                            ? 'Регистрация закрыта: турнир уже начался или завершён.'
                                            : 'Все места в сетке заполнены.'}
                                    </p>
                                `}
                            </div>
                        </details>
                    </div>

                    <div class="ta-manage">
                        <details>
                            <summary>УПРАВЛЕНИЕ МАТЧАМИ И РЕЗУЛЬТАТАМИ</summary>

                            <div class="ta-manage-content">
                                <p>
                                    Введи счёт завершившегося матча.
                                    Победитель автоматически перейдёт
                                    в следующий раунд, проигравший выбывает.
                                </p>

                                ${renderTournamentMatches(tournament)}
                            </div>
                        </details>
                    </div>

                </div>
            `;
        }).join('');
    }

    async function updateDashboardCount() {
        const counter = document.querySelector('#dashboard-tournament-count');
        if (!counter) return;

        const { count, error } = await db
            .from('rstv_tournaments')
            .select('id', { count: 'exact', head: true });

        if (!error) counter.textContent = count ?? 0;
    }

    // =====================================
    // БАННЕР
    // =====================================

    $('#ta-banner-file').addEventListener('change', event => {
        const file = event.target.files[0];

        if (!file) {
            bannerFile = null;
            return;
        }

        if (!getFileExtension(file)) {
            alert('Выбери изображение PNG, JPG или WEBP.');
            event.target.value = '';
            bannerFile = null;
            return;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            alert('Размер изображения не должен превышать 5 МБ.');
            event.target.value = '';
            bannerFile = null;
            return;
        }

        bannerFile = file;

        const preview = $('#ta-banner-preview');
        preview.innerHTML = '';

        const image = document.createElement('img');
        image.src = URL.createObjectURL(file);
        image.alt = 'Баннер турнира';

        preview.appendChild(image);
    });

    async function uploadBanner() {
        if (!bannerFile) return null;

        const extension = getFileExtension(bannerFile);

        if (!extension) {
            throw new Error('Неподдерживаемый формат баннера.');
        }

        const fileName =
            `tournaments/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

        const { error } = await db.storage
            .from('tournament-banners')
            .upload(fileName, bannerFile, {
                cacheControl: '3600',
                upsert: false,
                contentType: bannerFile.type
            });

        if (error) throw error;

        const { data } = db.storage
            .from('tournament-banners')
            .getPublicUrl(fileName);

        return data.publicUrl;
    }

    // =====================================
    // СОЗДАНИЕ СЕТКИ
    // =====================================

    async function createBracket(tournamentId, size, selectedTeams) {
        const sortedTeams = sortTeams(selectedTeams);

        const participantRows = sortedTeams.map((team, index) => ({
            tournament_id: tournamentId,
            team_id: team.id,
            seed: index + 1
        }));

        if (participantRows.length) {
            const { error } = await db
                .from('rstv_tournament_teams')
                .insert(participantRows);

            if (error) throw error;
        }

        const rounds = getRounds(size);
        const seedOrder = getSeedOrder(size);
        const teamBySeed = {};

        sortedTeams.forEach((team, index) => {
            teamBySeed[index + 1] = team;
        });

        const allMatches = [];

        rounds.forEach(round => {
            for (let match = 1; match <= round.match_count; match++) {
                let team1 = null;
                let team2 = null;

                if (round.round_number === 1) {
                    const seed1 = seedOrder[(match - 1) * 2];
                    const seed2 = seedOrder[(match - 1) * 2 + 1];

                    team1 = teamBySeed[seed1]?.id ?? null;
                    team2 = teamBySeed[seed2]?.id ?? null;
                }

                allMatches.push({
                    tournament_id: tournamentId,
                    round_number: round.round_number,
                    match_number: match,
                    team1_id: team1,
                    team2_id: team2,
                    team1_score: null,
                    team2_score: null,
                    winner_id: null,
                    status: 'upcoming',
                    next_match_id: null
                });
            }
        });

        const { data: insertedMatches, error: matchError } = await db
            .from('rstv_tournament_matches')
            .insert(allMatches)
            .select('id, round_number, match_number');

        if (matchError) throw matchError;

        const matchMap = {};

        insertedMatches.forEach(match => {
            matchMap[`${match.round_number}-${match.match_number}`] = match.id;
        });

        for (const match of insertedMatches) {
            if (match.round_number >= rounds.length) continue;

            const nextMatchNumber = Math.ceil(match.match_number / 2);

            const nextMatchId =
                matchMap[`${match.round_number + 1}-${nextMatchNumber}`];

            const { error } = await db
                .from('rstv_tournament_matches')
                .update({ next_match_id: nextMatchId })
                .eq('id', match.id);

            if (error) throw error;
        }
    }

    // =====================================
    // ОБНОВЛЕНИЕ ПОСЕВА И ПЕРВОГО РАУНДА
    // =====================================

    async function refreshTournamentBracket(tournamentId, tournamentTeams) {
        const sorted = sortTeams(
            tournamentTeams.map(item => {
                const team = teams.find(t =>
                    String(t.id) === String(item.team_id)
                );

                return team
                    ? { ...team, participant_id: item.id }
                    : null;
            }).filter(Boolean)
        );

        for (let index = 0; index < sorted.length; index++) {
            const { error } = await db
                .from('rstv_tournament_teams')
                .update({ seed: index + 1 })
                .eq('id', sorted[index].participant_id);

            if (error) throw error;
        }

        const tournament = tournaments.find(
            item => String(item.id) === String(tournamentId)
        );

        const seedOrder = getSeedOrder(Number(tournament.team_limit));
        const teamBySeed = {};

        sorted.forEach((team, index) => {
            teamBySeed[index + 1] = team;
        });

        const firstRoundMatches = Number(tournament.team_limit) / 2;

        for (let match = 1; match <= firstRoundMatches; match++) {
            const seed1 = seedOrder[(match - 1) * 2];
            const seed2 = seedOrder[(match - 1) * 2 + 1];

            const { error } = await db
                .from('rstv_tournament_matches')
                .update({
                    team1_id: teamBySeed[seed1]?.id ?? null,
                    team2_id: teamBySeed[seed2]?.id ?? null,
                    team1_score: null,
                    team2_score: null,
                    winner_id: null,
                    status: 'upcoming'
                })
                .eq('tournament_id', tournamentId)
                .eq('round_number', 1)
                .eq('match_number', match);

            if (error) throw error;
        }
    }

    // =====================================
    // СОЗДАНИЕ ТУРНИРА
    // =====================================

    $('#ta-create-form').addEventListener('submit', async event => {
        event.preventDefault();

        if (loading) return;

        const feedback = $('#ta-create-feedback');
        const button = $('#ta-create-button');

        hideFeedback(feedback);

        const name = $('#ta-name').value.trim();
        const description = $('#ta-description').value.trim();
        const size = getSelectedSize();
        const selectedTeams = getSelectedTeams();
        const startDate = $('#ta-start-date').value || null;
        const endDate = $('#ta-end-date').value || null;

        if (!name) {
            showFeedback(feedback, 'Укажи название турнира.', 'error');
            return;
        }

        if (selectedTeams.length < 1) {
            showFeedback(feedback, 'Добавь хотя бы одну команду.', 'error');
            return;
        }

        if (selectedTeams.length > size) {
            showFeedback(
                feedback,
                `В сетку на ${size} мест нельзя добавить больше ${size} команд.`,
                'error'
            );
            return;
        }

        if (startDate && endDate && endDate < startDate) {
            showFeedback(
                feedback,
                'Дата окончания не может быть раньше даты начала.',
                'error'
            );
            return;
        }

        loading = true;
        button.disabled = true;
        button.textContent = 'СОЗДАНИЕ ТУРНИРА...';

        let tournamentId = null;
        let uploadedBannerURL = null;

        try {
            await checkAdmin();
            uploadedBannerURL = await uploadBanner();

            const { data: tournament, error } = await db
                .from('rstv_tournaments')
                .insert({
                    name,
                    description: description || null,
                    banner_url: uploadedBannerURL,
                    team_limit: size,
                    status: 'upcoming',
                    start_date: startDate,
                    end_date: endDate
                })
                .select('id')
                .single();

            if (error) throw error;

            tournamentId = tournament.id;

            await createBracket(tournamentId, size, selectedTeams);

            showFeedback(
                feedback,
                `Турнир «${name}» создан. Участников: ${selectedTeams.length}/${size}. Остальные команды можно добавить позже.`,
                'success'
            );

            $('#ta-create-form').reset();
            bannerFile = null;
            $('#ta-banner-preview').textContent = 'ПРЕДПРОСМОТР';

            renderTeams();
            await loadTournaments();

        } catch (error) {
            console.error('Tournament creation error:', error);

            if (tournamentId !== null) {
                const { error: rollbackError } = await db
                    .from('rstv_tournaments')
                    .delete()
                    .eq('id', tournamentId);

                if (rollbackError) {
                    console.error('Tournament rollback error:', rollbackError);
                }
            }

            if (uploadedBannerURL) {
                try {
                    const marker = '/tournament-banners/';
                    const path = uploadedBannerURL.split(marker)[1];

                    if (path) {
                        await db.storage
                            .from('tournament-banners')
                            .remove([decodeURIComponent(path)]);
                    }
                } catch (cleanupError) {
                    console.error('Banner cleanup error:', cleanupError);
                }
            }

            showFeedback(
                feedback,
                error.message || 'Не удалось создать турнир.',
                'error'
            );

        } finally {
            loading = false;
            button.disabled = false;
            button.textContent = 'СОЗДАТЬ ТУРНИР И СЕТКУ';
        }
    });

    // =====================================
    // ДОБАВЛЕНИЕ КОМАНД В СОЗДАННЫЙ ТУРНИР
    // =====================================

    $('#ta-tournament-list').addEventListener('click', async event => {
        const button = event.target.closest('[data-add-tournament]');
        if (!button) return;

        if (loading) return;

        const tournamentId = String(button.dataset.addTournament);

        const tournament = tournaments.find(
            item => String(item.id) === tournamentId
        );

        if (!tournament || tournament.status !== 'upcoming') return;

        const selectedIds = [
            ...root.querySelectorAll(
                `.ta-add-checkbox[data-tournament-id="${tournamentId}"]:checked`
            )
        ].map(input => String(input.value));

        if (!selectedIds.length) {
            showFeedback(
                $('#ta-list-feedback'),
                'Выбери хотя бы одну команду.',
                'error'
            );
            return;
        }

        const currentParticipants = participants.filter(
            item => String(item.tournament_id) === tournamentId
        );

        const limit = Number(tournament.team_limit);
        const remaining = limit - currentParticipants.length;

        if (selectedIds.length > remaining) {
            showFeedback(
                $('#ta-list-feedback'),
                `Можно добавить только ${remaining} команд.`,
                'error'
            );
            return;
        }

        button.disabled = true;
        button.textContent = 'ДОБАВЛЕНИЕ...';
        hideFeedback($('#ta-list-feedback'));

        try {
            await checkAdmin();

            const existingIds = currentParticipants.map(item =>
                String(item.team_id)
            );

            const newIds = selectedIds.filter(id =>
                !existingIds.includes(id)
            );

            if (!newIds.length) {
                throw new Error('Выбранные команды уже участвуют в турнире.');
            }

            const newRows = newIds.map(id => ({
                tournament_id: tournamentId,
                team_id: id,
                seed: 999
            }));

            const { error: insertError } = await db
                .from('rstv_tournament_teams')
                .insert(newRows);

            if (insertError) throw insertError;

            const { data: updatedParticipants, error: fetchError } = await db
                .from('rstv_tournament_teams')
                .select('id, tournament_id, team_id, seed')
                .eq('tournament_id', tournamentId);

            if (fetchError) throw fetchError;

            await refreshTournamentBracket(tournamentId, updatedParticipants);

            showFeedback(
                $('#ta-list-feedback'),
                'Команды добавлены. Посев и первый раунд обновлены по рейтингу RCP.',
                'success'
            );

            await loadTournaments();

        } catch (error) {
            console.error('Add tournament teams error:', error);

            showFeedback(
                $('#ta-list-feedback'),
                error.message || 'Не удалось добавить команды.',
                'error'
            );

            button.disabled = false;
            button.textContent = 'ДОБАВИТЬ ВЫБРАННЫЕ КОМАНДЫ';
        }
    });

    // =====================================
    // СОХРАНЕНИЕ РЕЗУЛЬТАТА МАТЧА
    // =====================================

    $('#ta-tournament-list').addEventListener('submit', async event => {
        const form = event.target.closest('[data-match-form]');
        if (!form) return;

        event.preventDefault();

        if (loading) return;

        const matchId = String(form.dataset.matchForm);

        const match = tournamentMatches.find(
            item => String(item.id) === matchId
        );

        if (!match || match.status === 'completed') return;

        const scoreOne = form.querySelector('[data-score-one]');
        const scoreTwo = form.querySelector('[data-score-two]');
        const winnerSelect = form.querySelector('[data-winner-select]');

        const score1 = Number(scoreOne.value);
        const score2 = Number(scoreTwo.value);

        if (
            !Number.isInteger(score1) ||
            !Number.isInteger(score2) ||
            score1 < 0 ||
            score2 < 0
        ) {
            showFeedback(
                $('#ta-list-feedback'),
                'Укажи корректный целочисленный счёт обеих команд.',
                'error'
            );
            return;
        }

        let winnerId = null;

        if (score1 > score2) {
            winnerId = String(match.team1_id);
        } else if (score2 > score1) {
            winnerId = String(match.team2_id);
        } else if (winnerSelect.value) {
            winnerId = String(winnerSelect.value);
        }

        if (!winnerId) {
            showFeedback(
                $('#ta-list-feedback'),
                'При равном счёте выбери победителя вручную.',
                'error'
            );
            return;
        }

        if (
            ![
                String(match.team1_id),
                String(match.team2_id)
            ].includes(winnerId)
        ) {
            showFeedback(
                $('#ta-list-feedback'),
                'Выбранная команда не участвует в этом матче.',
                'error'
            );
            return;
        }

        const tournament = tournaments.find(
            item => String(item.id) === String(match.tournament_id)
        );

        if (!tournament) return;

        const button = form.querySelector('button[type="submit"]');

        button.disabled = true;
        button.textContent = 'СОХРАНЕНИЕ...';

        hideFeedback($('#ta-list-feedback'));

        try {
            await checkAdmin();

            let nextMatch = null;
            let nextUpdate = null;

            if (match.next_match_id) {
                nextMatch = tournamentMatches.find(
                    item => String(item.id) === String(match.next_match_id)
                );

                if (!nextMatch) {
                    const { data, error } = await db
                        .from('rstv_tournament_matches')
                        .select(`
                            id,
                            tournament_id,
                            round_number,
                            match_number,
                            team1_id,
                            team2_id,
                            status
                        `)
                        .eq('id', match.next_match_id)
                        .maybeSingle();

                    if (error) throw error;

                    nextMatch = data;
                }

                if (!nextMatch) {
                    throw new Error(
                        'Следующий матч не найден. Проверь связи сетки.'
                    );
                }

                if (nextMatch.status === 'completed') {
                    throw new Error(
                        'Следующий матч уже завершён. Изменение результата этого матча заблокировано.'
                    );
                }

                // Матчи 1, 3, 5... идут в первый слот следующего матча.
                // Матчи 2, 4, 6... идут во второй слот.
                const targetField =
                    Number(match.match_number) % 2 === 1
                        ? 'team1_id'
                        : 'team2_id';

                const otherField =
                    targetField === 'team1_id'
                        ? 'team2_id'
                        : 'team1_id';

                const occupied = nextMatch[targetField];

                if (
                    occupied != null &&
                    String(occupied) !== winnerId
                ) {
                    throw new Error(
                        'Место победителя в следующем матче уже занято другой командой.'
                    );
                }

                nextUpdate = {
                    [targetField]: winnerId
                };

                if (nextMatch[otherField] != null) {
                    nextUpdate.status = 'upcoming';
                }
            }

            const { error: saveError } = await db
                .from('rstv_tournament_matches')
                .update({
                    team1_score: score1,
                    team2_score: score2,
                    winner_id: winnerId,
                    status: 'completed'
                })
                .eq('id', matchId)
                .neq('status', 'completed');

            if (saveError) throw saveError;

            if (nextMatch && nextUpdate) {
                const { error: advanceError } = await db
                    .from('rstv_tournament_matches')
                    .update(nextUpdate)
                    .eq('id', nextMatch.id);

                if (advanceError) throw advanceError;

            } else if (!match.next_match_id) {
                const finalRound = Math.log2(
                    Number(tournament.team_limit)
                );

                if (Number(match.round_number) === finalRound) {
                    const { error: finishError } = await db
                        .from('rstv_tournaments')
                        .update({ status: 'completed' })
                        .eq('id', tournament.id);

                    if (finishError) throw finishError;

                } else {
                    throw new Error(
                        'У матча не указан следующий матч. Проверь поле next_match_id в сетке.'
                    );
                }
            }

            showFeedback(
                $('#ta-list-feedback'),
                'Результат сохранён. Победитель продвинут дальше по сетке.',
                'success'
            );

            await loadTournaments();

        } catch (error) {
            console.error('Save tournament match error:', error);

            showFeedback(
                $('#ta-list-feedback'),
                error.message || 'Не удалось сохранить результат матча.',
                'error'
            );

            button.disabled = false;
            button.textContent = 'СОХРАНИТЬ';
        }
    });

    // =====================================
    // ВЫБОР КОМАНД
    // =====================================

    root.querySelectorAll('input[name="ta-size"]').forEach(input => {
        input.addEventListener('change', updateTeamCounter);
    });

    $('#ta-team-list').addEventListener('change', event => {
        if (event.target.classList.contains('ta-team-checkbox')) {
            updateTeamCounter();
        }
    });

    // =====================================
    // ИЗМЕНЕНИЕ СТАТУСА
    // =====================================

    $('#ta-tournament-list').addEventListener('change', async event => {
        const select = event.target.closest('[data-status-id]');
        if (!select) return;

        const tournamentId = String(select.dataset.statusId);
        const status = select.value;

        select.disabled = true;

        try {
            await checkAdmin();

            const { error } = await db
                .from('rstv_tournaments')
                .update({ status })
                .eq('id', tournamentId);

            if (error) throw error;

            const tournament = tournaments.find(
                item => String(item.id) === tournamentId
            );

            if (tournament) tournament.status = status;

            await loadTournaments();

        } catch (error) {
            console.error(error);

            showFeedback(
                $('#ta-list-feedback'),
                error.message || 'Не удалось изменить статус.',
                'error'
            );

            await loadTournaments();
        }
    });

    // =====================================
    // УДАЛЕНИЕ ТУРНИРА
    // =====================================

    $('#ta-tournament-list').addEventListener('click', async event => {
        const button = event.target.closest('[data-delete-id]');
        if (!button) return;

        const tournamentId = String(button.dataset.deleteId);

        const tournament = tournaments.find(
            item => String(item.id) === tournamentId
        );

        if (!tournament) return;

        const confirmed = confirm(
            `Удалить турнир «${tournament.name}»?\n\n` +
            'Все участники и матчи этого турнира также будут удалены. ' +
            'Это действие нельзя отменить.'
        );

        if (!confirmed) return;

        button.disabled = true;

        try {
            await checkAdmin();

            const { error } = await db
                .from('rstv_tournaments')
                .delete()
                .eq('id', tournamentId);

            if (error) throw error;

            showFeedback(
                $('#ta-list-feedback'),
                'Турнир успешно удалён.',
                'success'
            );

            await loadTournaments();

        } catch (error) {
            console.error(error);

            showFeedback(
                $('#ta-list-feedback'),
                error.message || 'Не удалось удалить турнир.',
                'error'
            );

            button.disabled = false;
        }
    });

    // =====================================
    // ЗАПУСК
    // =====================================

    async function init() {
        try {
            await Promise.all([
                loadTeams(),
                loadTournaments()
            ]);
        } catch (error) {
            console.error(
                'Tournament admin initialization error:',
                error
            );
        }
    }

    init();
});
