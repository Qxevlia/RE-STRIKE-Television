/* RSTV — TEAM PROFILE DATA */
document.addEventListener('DOMContentLoaded', async () => {
    const db = window.rstvSupabase;
    const $ = selector => document.querySelector(selector);
    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;'
    })[ch]);
    const date = value => {
        if (!value) return 'Дата не указана';
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? 'Дата не указана' :
            new Intl.DateTimeFormat('ru-RU', {
                day:'2-digit', month:'long', year:'numeric'
            }).format(d);
    };
    const empty = message => `<div class="team-profile-empty">${esc(message)}</div>`;
    const rcpDelta = (scoreOne, scoreTwo, isTeamOne) => {
        const one = Number(scoreOne), two = Number(scoreTwo);
        if (!Number.isFinite(one) || !Number.isFinite(two) || one === two) return 0;
        const margin = Math.abs(one - two);
        const winner = margin <= 2 ? 45 : margin <= 5 ? 48 : 50;
        const loser = margin <= 2 ? 30 : margin <= 5 ? 33 : 35;
        const teamOneWon = one > two;
        return isTeamOne ? (teamOneWon ? winner : -loser) : (teamOneWon ? -loser : winner);
    };
    const params = new URLSearchParams(location.search);
    const teamId = params.get('team') || params.get('id');

    if (!db) {
        $('#teamProfileHero').innerHTML = empty('Не удалось подключиться к базе данных.');
        return;
    }
    if (!teamId) {
        $('#teamProfileHero').innerHTML = empty('Команда не выбрана. Вернись в рейтинг и выбери команду.');
        return;
    }

    try {
        const [teamsResult, playersResult, matchesResult, settingsResult] = await Promise.all([
            db.from('teams').select('id,name,tag,pts,wins,losses,avatar_url,created_at'),
            db.from('team_players').select('id,team_id,nickname,game_id,is_substitute,is_captain,display_order').eq('team_id', teamId).order('is_substitute').order('display_order'),
            db.from('rstv_matches').select('id,team_one_id,team_two_id,match_date,status,score_one,score_two,tournament').or(`team_one_id.eq.${teamId},team_two_id.eq.${teamId}`).order('match_date', {ascending:false}),
            db.from('rstv_settings').select('key,value')
        ]);
        if (teamsResult.error) throw teamsResult.error;
        if (playersResult.error) throw playersResult.error;
        if (matchesResult.error) throw matchesResult.error;
        if (settingsResult.error) throw settingsResult.error;

        const teams = teamsResult.data || [];
        const team = teams.find(item => String(item.id) === String(teamId));
        if (!team) {
            $('#teamProfileHero').innerHTML = empty('Команда не найдена.');
            document.title = 'Команда не найдена — RSTV';
            return;
        }
        const teamMap = new Map(teams.map(item => [String(item.id), item]));
        const settings = Object.fromEntries((settingsResult.data || []).map(item => [item.key,item.value]));
        const wins = Number(team.wins || 0);
        const losses = Number(team.losses || 0);
        const games = wins + losses;
        const winRate = games ? Math.round(wins / games * 100) : 0;
        const sorted = [...teams].sort((a,b) => Number(b.pts ?? 1000) - Number(a.pts ?? 1000));
        const rank = sorted.findIndex(item => String(item.id) === String(team.id)) + 1;
        const logo = team.avatar_url
            ? `<img src="${esc(team.avatar_url)}" alt="${esc(team.name)}" onerror="this.style.display='none'">`
            : esc((team.tag || team.name || '?').slice(0,1).toUpperCase());

        document.title = `${team.name} — Профиль команды RSTV`;
        $('#teamProfileHero').innerHTML = `
            <div class="team-profile-logo">${logo}</div>
            <div>
                <div class="team-profile-tag">[${esc(team.tag || 'RSTV')}]</div>
                <h1 class="team-profile-name">${esc(team.name)}</h1>
                <div class="team-profile-season">${esc(settings.season_name || 'SEASON 01')} · ПРОФИЛЬ КОМАНДЫ</div>
            </div>
            <div class="team-profile-rank"><span>ПОЗИЦИЯ В РЕЙТИНГЕ</span><strong>#${rank || '—'}</strong></div>
        `;

        $('#teamProfileStats').innerHTML = [
            ['RCP', Number(team.pts ?? 1000).toLocaleString('ru-RU')],
            ['ПОБЕДЫ', wins],
            ['ПОРАЖЕНИЯ', losses],
            ['WIN RATE', `${winRate}%`]
        ].map(([label,value]) => `<div class="team-stat-card"><span>${label}</span><strong>${esc(value)}</strong></div>`).join('');

        const players = playersResult.data || [];
        const renderPlayers = (list, target, typeLabel) => {
            $(target).innerHTML = list.length ? list.map((player,index) => `
                <article class="team-player-card">
                    <span class="team-player-number">${String(index+1).padStart(2,'0')}</span>
                    <div>
                        <div class="team-player-name">${esc(player.nickname)}</div>
                        ${player.game_id ? `<div class="team-player-id">ID: ${esc(player.game_id)}</div>` : ''}
                    </div>
                    <span class="team-player-badge">${player.is_captain ? 'КАПИТАН' : typeLabel}</span>
                </article>
            `).join('') : empty('Игроки пока не добавлены.');
        };
        renderPlayers(players.filter(p => !p.is_substitute), '#mainRoster', 'ОСНОВА');
        renderPlayers(players.filter(p => p.is_substitute), '#reserveRoster', 'ЗАПАС');

        const matches = (matchesResult.data || [])
            .filter(m => ['completed','finished'].includes(String(m.status).toLowerCase()))
            .sort((a,b) => new Date(b.match_date || b.created_at || 0) - new Date(a.match_date || a.created_at || 0));
        $('#teamMatchHistory').innerHTML = matches.length ? matches.map(match => {
            const isOne = String(match.team_one_id) === String(team.id);
            const opponent = teamMap.get(String(isOne ? match.team_two_id : match.team_one_id));
            const ownScore = Number(isOne ? match.score_one : match.score_two);
            const enemyScore = Number(isOne ? match.score_two : match.score_one);
            const won = ownScore > enemyScore;
            const delta = rcpDelta(match.score_one, match.score_two, isOne);
            return `
                <article class="team-history-row">
                    <div class="team-history-opponent">${esc(team.name)}</div>
                    <div class="team-history-score"><span class="${won ? 'winner-score' : ''}">${esc(ownScore)}</span><i>:</i><span class="${!won ? 'winner-score' : ''}">${esc(enemyScore)}</span></div>
                    <div class="team-history-opponent">${esc(opponent?.name || 'Команда удалена')}</div>
                    <div class="team-history-meta">
                        <span>${esc(match.tournament || 'Матч RSTV')} · ${date(match.match_date)}</span>
                        <span class="team-history-result ${won ? 'win' : 'loss'}">${won ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ'}</span>
                        <strong class="team-history-rcp ${delta >= 0 ? 'positive' : 'negative'}">${delta > 0 ? '+' : ''}${delta} RCP</strong>
                    </div>
                </article>
            `;
        }).join('') : empty('Завершённых матчей пока нет.');
    } catch (error) {
        console.error('RSTV team profile error:', error);
        $('#teamProfileHero').innerHTML = empty(`Не удалось загрузить профиль: ${error.message}`);
    }
});
