/* RSTV — PUBLIC DATA
   All public pages are rendered from Supabase. No demo records are used. */
document.addEventListener('DOMContentLoaded', async () => {
    const db = window.rstvSupabase;
    if (!db) {
        showGlobalError('Не удалось подключиться к базе данных.');
        return;
    }

    const $ = (selector, root = document) => root.querySelector(selector);
    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
    })[ch]);
    const safeUrl = value => {
        if (!value) return '';
        try {
            const parsed = new URL(value, location.href);
            return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
        } catch {
            return '';
        }
    };
    const date = value => {
        if (!value) return 'Дата не указана';
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? 'Дата не указана' :
            new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
    };
    const statusText = status => ({
        upcoming: 'СКОРО',
        scheduled: 'СКОРО',
        live: 'LIVE',
        completed: 'ЗАВЕРШЁН',
        finished: 'ЗАВЕРШЁН',
        active: 'АКТИВНЫЙ',
        registration: 'РЕГИСТРАЦИЯ',
        cancelled: 'ОТМЕНЁН'
    }[String(status || '').toLowerCase()] || 'СКОРО');
    const statusClass = status => {
        const s = String(status || '').toLowerCase();
        return ['completed', 'finished'].includes(s) ? 'finished' :
            ['active', 'live'].includes(s) ? 'active' : 'upcoming';
    };
    const teamLogo = team => team?.avatar_url
        ? `<img src="${esc(team.avatar_url)}" alt="${esc(team.name)}" loading="lazy" onerror="this.style.display='none'">`
        : '';
    const teamBadge = team => `<div class="match-team-logo">${teamLogo(team)}<span>${esc((team?.tag || team?.name || '?').slice(0, 1).toUpperCase())}</span></div>`;
    const empty = (message, className = 'rstv-empty-state') =>
        `<div class="${className}"><p>${esc(message)}</p></div>`;

    async function query(table, columns = '*', orderColumn = 'created_at', ascending = false) {
        const result = await db.from(table).select(columns).order(orderColumn, { ascending });
        if (result.error) throw result.error;
        return result.data || [];
    }

    function showGlobalError(message) {
        document.querySelectorAll('[data-rstv-data]').forEach(node => {
            node.innerHTML = `<p class="rstv-data-error">${esc(message)}</p>`;
        });
    }

    try {
        const [teams, matches, tournaments, news, settingsResult] = await Promise.all([
            query('teams', 'id,name,tag,pts,wins,losses,avatar_url,created_at', 'pts'),
            query('rstv_matches', 'id,team_one_id,team_two_id,match_date,status,score_one,score_two,tournament,created_at', 'match_date'),
            query('rstv_tournaments', '*', 'created_at'),
            query('rstv_news', 'id,title,content,image_url,link,created_at', 'created_at'),
            db.from('rstv_settings').select('key,value')
        ]);

        if (settingsResult.error) throw settingsResult.error;
        const settings = Object.fromEntries((settingsResult.data || []).map(item => [item.key, item.value]));
        const seasonName = settings.season_name || 'SEASON 01';
        document.querySelectorAll('.ranking-hero .section-label').forEach(node => {
            node.textContent = `RSTV · ${seasonName}`;
        });
        document.querySelectorAll('.ranking-season-badge').forEach(node => {
            node.innerHTML = `<span></span>${esc(seasonName)}`;
        });
        document.querySelectorAll('.ranking-season h3').forEach(node => {
            node.textContent = seasonName;
        });
        document.querySelectorAll('[data-season-name]').forEach(node => {
            node.textContent = seasonName;
        });

        const isFinished = match => ['completed', 'finished'].includes(String(match?.status || '').toLowerCase());
        const matchDateValue = match => new Date(match.match_date || match.created_at || 0).getTime() || 0;
        const sortMatches = list => [...list].sort((a, b) => {
            const aUpcoming = !isFinished(a);
            const bUpcoming = !isFinished(b);
            if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
            return aUpcoming
                ? matchDateValue(a) - matchDateValue(b)
                : matchDateValue(b) - matchDateValue(a);
        });


        const teamMap = new Map(teams.map(team => [String(team.id), team]));
        const matchTeam = id => teamMap.get(String(id)) || null;

        renderHome();
        renderRanking();
        renderMatches();
        renderTournaments();
        renderTournamentDetails();

        function renderHome() {
            const latestMatches = $('#latestMatches');
            if (latestMatches) {
                const recent = sortMatches(matches).slice(0, 3);
                latestMatches.innerHTML = recent.length ? recent.map(match => {
                    const one = matchTeam(match.team_one_id), two = matchTeam(match.team_two_id);
                    const done = ['completed','finished'].includes(match.status);
                    return `<article class="match-card">
                        <div class="match-team">${teamBadge(one)}<span class="match-team-name">${esc(one?.name || 'Команда удалена')}</span></div>
                        <div class="match-center">
                            <div class="match-score"><span class="${done && Number(match.score_one) > Number(match.score_two) ? 'winner-score' : ''}">${done ? esc(match.score_one ?? '—') : '—'}</span><span class="match-score-divider">:</span><span class="${done && Number(match.score_two) > Number(match.score_one) ? 'winner-score' : ''}">${done ? esc(match.score_two ?? '—') : '—'}</span></div>
                            <span class="match-status">${statusText(match.status)}</span>
                            <div class="match-meta"><span>${date(match.match_date)}</span></div>
                            
                        </div>
                        <div class="match-team match-team-right"><span class="match-team-name">${esc(two?.name || 'Команда удалена')}</span>${teamBadge(two)}</div>
                    </article>`;
                }).join('') : empty('Матчей пока нет. Они появятся здесь после добавления в админ-панели.');
            }

            const topTeams = $('#topTeamsList');
            const rankingToggle = $('#rankingToggle');

            if (topTeams) {
                // На главной показываем первые 5 команд, а по кнопке раскрываем топ-10.
                // Сортируем по RCP, затем по количеству побед для стабильного порядка.
                const sorted = [...teams]
                    .sort((a, b) => {
                        const pointsDifference = Number(b.pts ?? 1000) - Number(a.pts ?? 1000);
                        if (pointsDifference !== 0) return pointsDifference;
                        return Number(b.wins ?? 0) - Number(a.wins ?? 0);
                    })
                    .slice(0, 10);

                topTeams.innerHTML = sorted.length ? sorted.map((team, index) => `
                    <a
                        href="team.html?team=${encodeURIComponent(team.id)}"
                        class="team-ranking-card${index >= 5 ? ' is-hidden' : ''}"
                        data-rank-item
                        data-rcp="${esc(team.pts ?? 1000)}"
                        aria-label="Открыть профиль команды ${esc(team.name)}"
                    >
                        <div class="team-rank-position">#${index + 1}</div>
                        <div class="team-ranking-avatar">
                            ${teamLogo(team)}
                            <span>${esc((team.tag || team.name || '?').slice(0, 1).toUpperCase())}</span>
                        </div>
                        <div class="team-ranking-info">
                            <h3>${esc(team.name)}</h3>
                            <div class="team-ranking-stats">
                                <span class="team-stat-win">W ${esc(team.wins ?? 0)}</span>
                                <span class="team-stat-loss">L ${esc(team.losses ?? 0)}</span>
                            </div>
                        </div>
                        <div class="team-ranking-points">
                            <strong>${esc(team.pts ?? 1000)}</strong>
                            <span>RCP</span>
                        </div>
                    </a>
                `).join('') : empty('Команды пока не добавлены.');

                if (rankingToggle) {
                    const hasTopTen = sorted.length > 5;
                    rankingToggle.hidden = !hasTopTen;
                    rankingToggle.setAttribute('aria-expanded', 'false');
                    rankingToggle.innerHTML = 'ПОКАЗАТЬ ТОП 10 <span aria-hidden="true">↓</span>';

                    // Обработчик привязывается после загрузки команд — не зависит от скорости Supabase.
                    if (!rankingToggle.dataset.initialized) {
                        rankingToggle.addEventListener('click', () => {
                            const expanded = rankingToggle.getAttribute('aria-expanded') === 'true';
                            const nextExpanded = !expanded;

                            topTeams.querySelectorAll('[data-rank-item]').forEach((card, index) => {
                                card.classList.toggle('is-hidden', !nextExpanded && index >= 5);
                            });

                            rankingToggle.setAttribute('aria-expanded', String(nextExpanded));
                            rankingToggle.innerHTML = nextExpanded
                                ? 'СВЕРНУТЬ ДО ТОП 5 <span aria-hidden="true">↑</span>'
                                : 'ПОКАЗАТЬ ТОП 10 <span aria-hidden="true">↓</span>';
                        });
                        rankingToggle.dataset.initialized = 'true';
                    }
                }
            }

            const newsTrack = $('#newsTrack');
            if (newsTrack) {
                newsTrack.innerHTML = news.length ? news.map((item, index) => {
                    const imageUrl = safeUrl(item.image_url);
                    const linkUrl = safeUrl(item.link);
                    const image = imageUrl
                        ? `<img class="news-image" src="${esc(imageUrl)}" alt="${esc(item.title)}" loading="lazy">`
                        : `<div class="news-placeholder"><span>RSTV NEWS</span></div>`;
                    const body = `<div class="news-info"><span class="news-category">НОВОСТИ RSTV</span><h3>${esc(item.title)}</h3><p>${esc(item.content || '')}</p></div>`;
                    const content = `${image}${body}`;
                    return `<article class="news-card">${linkUrl ? `<a href="${esc(linkUrl)}" target="_blank" rel="noopener noreferrer">${content}</a>` : content}</article>`;
                }).join('') : empty('Новостей пока нет. Добавь первую публикацию через админ-панель.');

                // Автоматическая карусель: две карточки на больших экранах,
                // одна на телефонах. Переключение каждые 5 секунд.
                if (news.length) setupNewsSlider(newsTrack);
            }

            const featured = $('.featured-tournament');
            if (featured) {
                const current = [...tournaments].sort((a,b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))[0];
                if (!current) {
                    featured.innerHTML = empty('Турниры пока не объявлены. Следи за обновлениями RSTV.');
                } else {
                    const title = current.name || current.title || 'Турнир RSTV';
                    const participants = teams.filter(t => true);
                    const bannerUrl = safeUrl(current.banner_url);
                    featured.innerHTML = `<article class="tournament-main tournament-card-new">
                        <div class="tournament-topline"><div class="tournament-topline-left"><span class="tournament-indicator"></span><span class="tournament-season">RSTV · COMPETITION</span></div><span class="tournament-status"><span></span>${statusText(current.status)}</span></div>
                        <div class="tournament-content"><div class="tournament-info"><span class="tournament-eyebrow">RSTV TOURNAMENT</span><h3>${esc(title)}</h3><p>${esc(current.description || 'Информация о турнире RSTV.')}</p>
                        <div class="tournament-details"><div class="tournament-detail"><span>ФОРМАТ</span><strong>${esc(current.format || 'Не указан')}</strong></div><div class="tournament-detail"><span>СЛОТЫ</span><strong>${esc(current.team_limit || '—')}</strong></div><div class="tournament-detail"><span>ДАТА</span><strong>${date(current.start_date)}</strong></div></div>
                        <a href="tournament.html?id=${encodeURIComponent(current.id)}" class="tournament-button">ПОДРОБНЕЕ <span>→</span></a></div>
                        <div class="tournament-visual" aria-hidden="true" ${bannerUrl ? `style="background-image:url('${esc(bannerUrl)}');background-size:cover;background-position:center"` : ''}><div class="tournament-visual-top">RS<span>TV</span></div><strong>${esc(title)}</strong><div class="tournament-visual-bottom">RE:STRIKE TELEVISION</div></div></div>
                        <div class="tournament-bottomline"><span>RE:STRIKE TELEVISION</span><span>${statusText(current.status)}</span></div></article>`;
                }
            }
        }

        function setupNewsSlider(track) {
            const slider = $('#newsSlider');
            const controls = $('#newsControls');
            const prev = $('#newsPrev');
            const next = $('#newsNext');
            const cards = Array.from(track.querySelectorAll('.news-card'));

            if (!slider || !controls || cards.length === 0) {
                if (controls) controls.hidden = true;
                return;
            }

            // Слайдеру нечего переключать, если все карточки помещаются на экране.
            const visibleCount = () =>
                window.matchMedia('(max-width: 650px)').matches ? 1 : 2;

            if (cards.length <= visibleCount()) {
                controls.hidden = true;
                track.style.transform = 'translateX(0)';
                return;
            }

            controls.hidden = false;

            let index = 0;
            let timer = null;
            let resizeTimer = null;
            let touchStartX = 0;
            let touchStartY = 0;

            let dots = controls.querySelector('.news-dots');
            if (!dots) {
                dots = document.createElement('div');
                dots.className = 'news-dots';
                dots.setAttribute('aria-label', 'Выбор новостей');

                const arrows = controls.querySelector('.news-arrows');
                controls.insertBefore(dots, arrows || null);
            }

            const maxIndex = () => Math.max(0, cards.length - visibleCount());

            function renderDots() {
                const total = maxIndex() + 1;
                index = Math.min(index, maxIndex());

                dots.innerHTML = '';

                for (let dotIndex = 0; dotIndex < total; dotIndex++) {
                    const dot = document.createElement('button');
                    dot.type = 'button';
                    dot.className = 'news-dot';
                    dot.setAttribute(
                        'aria-label',
                        `Показать новости, начиная с ${dotIndex + 1}`
                    );

                    dot.addEventListener('click', () => {
                        index = dotIndex;
                        update();
                        restartAutoPlay();
                    });

                    dots.appendChild(dot);
                }
            }

            function update() {
                index = Math.max(0, Math.min(index, maxIndex()));

                // offsetLeft учитывает фактическую ширину карточки и gap,
                // поэтому слайдер корректно работает и на мобильных экранах.
                const targetCard = cards[index];
                const offset = targetCard ? targetCard.offsetLeft : 0;

                track.style.transform = `translate3d(-${offset}px, 0, 0)`;

                dots.querySelectorAll('.news-dot').forEach((dot, dotIndex) => {
                    const active = dotIndex === index;
                    dot.classList.toggle('active', active);
                    dot.setAttribute('aria-current', active ? 'true' : 'false');
                });
            }

            function move(direction) {
                const lastIndex = maxIndex();

                if (direction > 0) {
                    index = index >= lastIndex ? 0 : index + 1;
                } else {
                    index = index <= 0 ? lastIndex : index - 1;
                }

                update();
            }

            function stopAutoPlay() {
                if (timer !== null) {
                    window.clearInterval(timer);
                    timer = null;
                }
            }

            function startAutoPlay() {
                stopAutoPlay();

                if (cards.length > visibleCount()) {
                    timer = window.setInterval(() => move(1), 5000);
                }
            }

            function restartAutoPlay() {
                startAutoPlay();
            }

            prev?.addEventListener('click', () => {
                move(-1);
                restartAutoPlay();
            });

            next?.addEventListener('click', () => {
                move(1);
                restartAutoPlay();
            });

            // Не переключаем новости, пока пользователь читает карточку.
            slider.addEventListener('mouseenter', stopAutoPlay);
            slider.addEventListener('mouseleave', startAutoPlay);
            slider.addEventListener('focusin', stopAutoPlay);
            slider.addEventListener('focusout', event => {
                if (!slider.contains(event.relatedTarget)) {
                    startAutoPlay();
                }
            });

            // Поддержка свайпа на телефонах.
            slider.addEventListener('touchstart', event => {
                const touch = event.changedTouches[0];
                touchStartX = touch.clientX;
                touchStartY = touch.clientY;
                stopAutoPlay();
            }, { passive: true });

            slider.addEventListener('touchend', event => {
                const touch = event.changedTouches[0];
                const deltaX = touchStartX - touch.clientX;
                const deltaY = touchStartY - touch.clientY;

                if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
                    move(deltaX > 0 ? 1 : -1);
                }

                startAutoPlay();
            }, { passive: true });

            window.addEventListener('resize', () => {
                window.clearTimeout(resizeTimer);

                resizeTimer = window.setTimeout(() => {
                    renderDots();
                    update();
                    startAutoPlay();
                }, 150);
            });

            renderDots();
            update();
            startAutoPlay();
        }


        function renderRanking() {
            const podium = $('#rankingPodium');
            const tbody = $('#rankingTableBody');
            const sorted = [...teams].sort((a,b) => Number(b.pts ?? 1000) - Number(a.pts ?? 1000));
            if (podium) {
                const podiumTeams = sorted.slice(0,3);
                const podiumOrder = podiumTeams.length >= 3
                    ? [{ team: podiumTeams[1], place: 2, className: 'second' }, { team: podiumTeams[0], place: 1, className: 'first' }, { team: podiumTeams[2], place: 3, className: 'third' }]
                    : podiumTeams.map((team,index) => ({ team, place: index + 1, className: ['first','second','third'][index] }));
                podium.innerHTML = sorted.length ? podiumOrder.map(({team,place,className}) => `<a href="team.html?team=${encodeURIComponent(team.id)}" class="podium-card podium-${className}" style="color:inherit;text-decoration:none">
                    <div class="podium-place"><span>${place}</span><small>${place === 1 ? 'CHAMPION' : 'PLACE'}</small></div>
                    <div class="podium-avatar">${teamLogo(team)}<span>${esc((team.tag || team.name || '?').slice(0,1).toUpperCase())}</span></div>
                    <h3>${esc(team.name)}</h3><div class="podium-points"><strong>${esc(team.pts ?? 1000)}</strong><span>RCP</span></div>
                    <div class="podium-stats"><span>W ${esc(team.wins ?? 0)}</span><span>L ${esc(team.losses ?? 0)}</span></div></a>`).join('') : empty('Рейтинг пока пуст. Добавь команды через админ-панель.');
            }
            if (tbody) {
                const renderRows = list => list.map((team,index) => `<tr data-team-row data-team-id="${esc(team.id)}" tabindex="0" role="link" aria-label="Открыть профиль ${esc(team.name)}"><td class="rank-col"><span class="table-rank rank-${index+1}">${index+1}</span></td><td><div class="table-team"><div class="table-team-avatar">${teamLogo(team)}<span>${esc((team.tag || team.name || '?').slice(0,1).toUpperCase())}</span></div><a class="ranking-team-link" style="color:inherit;text-decoration:none" href="team.html?team=${encodeURIComponent(team.id)}"><strong>${esc(team.name)}</strong></a></div></td><td><strong class="table-rcp">${esc(team.pts ?? 1000)}</strong></td><td><span class="table-wins">${esc(team.wins ?? 0)}</span></td><td><span class="table-losses">${esc(team.losses ?? 0)}</span></td><td class="winrate-col"><div class="table-winrate"><strong>${Number(team.wins || 0) + Number(team.losses || 0) ? Math.round(Number(team.wins || 0) / (Number(team.wins || 0) + Number(team.losses || 0)) * 100) : 0}%</strong><div class="winrate-bar"><span style="width:${Number(team.wins || 0) + Number(team.losses || 0) ? Math.round(Number(team.wins || 0) / (Number(team.wins || 0) + Number(team.losses || 0)) * 100) : 0}%"></span></div></div></td></tr>`).join('');
                tbody.innerHTML = sorted.length ? renderRows(sorted) : '<tr><td colspan="6" class="ranking-loading">Команд пока нет.</td></tr>';
                const count = $('#rankingTableCount');
                if (count) count.textContent = `${sorted.length} КОМАНД`;
                const results = $('#rankingResultsLabel');
                if (results) results.textContent = `Показано ${sorted.length} из ${sorted.length} команд`;
                tbody.addEventListener('click', event => {
                    if (event.target.closest('a')) return;
                    const row = event.target.closest('[data-team-id]');
                    if (row?.dataset.teamId) location.href = `team.html?team=${encodeURIComponent(row.dataset.teamId)}`;
                });
                tbody.addEventListener('keydown', event => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    const row = event.target.closest('[data-team-id]');
                    if (!row) return;
                    event.preventDefault();
                    location.href = `team.html?team=${encodeURIComponent(row.dataset.teamId)}`;
                });
                const search = $('#rankingSearch');
                search?.addEventListener('input', () => {
                    const q = search.value.trim().toLowerCase();
                    const filtered = sorted.filter(t => `${t.name} ${t.tag || ''}`.toLowerCase().includes(q));
                    tbody.innerHTML = filtered.length ? renderRows(filtered) : '<tr><td colspan="6">Команда не найдена.</td></tr>';
                    if (results) results.textContent = `Показано ${filtered.length} из ${sorted.length} команд`;
                });
            }
        }

        function renderMatches() {
            const list = $('#matchesList');
            if (!list) return;
            const search = $('#matchesSearch');
            const count = $('#matchesCount');
            const emptyNode = $('#matchesEmpty');
            const sorted = sortMatches(matches);
            const render = items => {
                list.innerHTML = items.length ? items.map(match => {
                    const one = matchTeam(match.team_one_id), two = matchTeam(match.team_two_id);
                    const done = ['completed','finished'].includes(match.status);
                    return `<article class="match-row" data-status="${done ? 'finished' : 'upcoming'}" data-teams="${esc(`${one?.name || ''} ${two?.name || ''}`.toLowerCase())}">
                        <div class="match-row-top"><span class="match-tournament">${esc(match.tournament || 'RSTV')}</span><span class="match-status ${done ? 'finished' : 'upcoming'}">${statusText(match.status)}</span></div>
                        <div class="match-row-main"><div class="match-team">${teamBadge(one)}<span class="match-team-name">${esc(one?.name || 'Команда удалена')}</span></div>
                        <div class="match-center"><strong class="match-score"><span class="${done && Number(match.score_one) > Number(match.score_two) ? 'winner-score' : ''}">${done ? esc(match.score_one ?? '—') : '—'}</span><span class="match-score-divider">:</span><span class="${done && Number(match.score_two) > Number(match.score_one) ? 'winner-score' : ''}">${done ? esc(match.score_two ?? '—') : '—'}</span></strong><small class="match-meta">${date(match.match_date)}</small></div>
                        <div class="match-team match-team-right"><span class="match-team-name">${esc(two?.name || 'Команда удалена')}</span>${teamBadge(two)}</div></div></article>`;
                }).join('') : empty('Матчей пока нет.', 'matches-empty-state');
                if (count) count.textContent = `${items.length} МАТЧЕЙ`;
                if (emptyNode) emptyNode.hidden = items.length > 0;
            };
            const apply = () => {
                const q = (search?.value || '').trim().toLowerCase();
                const filter = $('.match-filter.active')?.dataset.filter || 'all';
                render(sorted.filter(m => {
                    const status = ['completed','finished'].includes(m.status) ? 'finished' : 'upcoming';
                    const one = matchTeam(m.team_one_id), two = matchTeam(m.team_two_id);
                    const text = `${one?.name || ''} ${two?.name || ''} ${m.tournament || ''}`.toLowerCase();
                    return (filter === 'all' || filter === status) && (!q || text.includes(q));
                }));
            };
            search?.addEventListener('input', apply);
            document.querySelectorAll('.match-filter').forEach(button => button.addEventListener('click', () => {
                document.querySelectorAll('.match-filter').forEach(b => b.classList.toggle('active', b === button));
                apply();
            }));
            apply();
        }

        function renderTournaments() {
            const grid = $('#tournamentsGrid');
            if (!grid) return;
            const list = [...tournaments].sort((a,b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
            grid.innerHTML = list.length ? list.map(t => {
                const title = t.name || t.title || 'Турнир RSTV';
                const rawStatus = String(t.status || 'upcoming').toLowerCase();
                const filterStatus = ['completed', 'finished'].includes(rawStatus) ? 'finished' : (rawStatus === 'live' ? 'active' : rawStatus);
                return `<article class="tournament-card" data-status="${esc(filterStatus)}">
                    <a href="tournament.html?id=${encodeURIComponent(t.id)}">
                    <div class="tournament-banner ${safeUrl(t.banner_url) ? '' : 'tournament-banner-main'}" ${safeUrl(t.banner_url) ? `style="background-image:url('${esc(safeUrl(t.banner_url))}')"` : ''}><div class="tournament-banner-overlay"></div><span class="tournament-edition">RSTV COMPETITION</span><div class="tournament-banner-title"><span>RSTV</span><strong>${esc(title)}</strong></div><span class="tournament-status ${statusClass(t.status)}"><i></i>${statusText(t.status)}</span></div>
                    <div class="tournament-card-content"><div class="tournament-card-top"><span class="tournament-type">${esc(t.format || 'ТУРНИР')}</span><span class="tournament-date">${date(t.start_date)}</span></div><h3>${esc(title)}</h3><p>${esc(t.description || '')}</p><span class="tournament-card-link">ПОДРОБНЕЕ →</span></div></a></article>`;
            }).join('') : empty('Турниры пока не созданы.', 'tournaments-empty-state');
            const filters = document.querySelectorAll('.tournament-filter');
            filters.forEach(button => button.addEventListener('click', () => {
                filters.forEach(item => item.classList.toggle('active', item === button));
                const selected = button.dataset.filter || 'all';
                [...grid.querySelectorAll('.tournament-card')].forEach(card => {
                    const status = card.dataset.status || 'upcoming';
                    const normalized = ['completed','finished'].includes(status) ? 'finished' : status;
                    card.hidden = selected !== 'all' && normalized !== selected;
                });
                const visible = [...grid.querySelectorAll('.tournament-card')].filter(card => !card.hidden).length;
                const emptyNode = $('#tournamentsEmpty');
                if (emptyNode) emptyNode.hidden = visible > 0;
            }));
        }

        async function renderTournamentDetails() {
            if (!$('#bracketGrid') && !$('#participantsGrid')) return;
            const params = new URLSearchParams(location.search);
            const id = params.get('id');
            const root = $('.tournament-details') || document.querySelector('main');
            if (!id) {
                $('#tournamentTitle').textContent = 'Турнир не выбран';
                $('#tournamentDescription').textContent = 'Открой турнир из списка.';
                $('#participantsGrid').innerHTML = empty('Турнир не выбран.');
                $('#bracketGrid').innerHTML = '';
                return;
            }
            const tournament = tournaments.find(t => String(t.id) === String(id));
            if (!tournament) {
                $('#tournamentTitle').textContent = 'Турнир не найден';
                $('#tournamentDescription').textContent = 'Возможно, турнир был удалён.';
                $('#participantsGrid').innerHTML = empty('Нет данных о турнире.');
                $('#bracketGrid').innerHTML = '';
                return;
            }
            const title = tournament.name || tournament.title || 'Турнир RSTV';
            $('#tournamentTitle').textContent = title;
            $('#tournamentDescription').textContent = tournament.description || '';
            $('#tournamentStatus').textContent = statusText(tournament.status);
            $('#tournamentDate').textContent = date(tournament.start_date);
            $('#tournamentFormat').textContent = tournament.format || 'Не указан';
            $('#tournamentTeamsCount').textContent = tournament.team_limit || '—';
            $('#tournamentEdition').textContent = 'RSTV COMPETITION';
            $('#tournamentSeason').textContent = 'RSTV';
            const { data: participantRows, error: participantError } = await db.from('rstv_tournament_teams').select('id,tournament_id,team_id,seed').eq('tournament_id', id).order('seed');
            if (participantError && !/does not exist/i.test(participantError.message)) throw participantError;
            const participants = (participantRows || []).map(p => teamMap.get(String(p.team_id))).filter(Boolean);
            $('#participantsCount').textContent = String(participants.length);
            $('#participantsGrid').innerHTML = participants.length ? participants.map((team,index) => `<div class="participant-card"><span>#${esc(index+1)}</span>${teamBadge(team)}<strong>${esc(team.name)}</strong></div>`).join('') : empty('Участники пока не добавлены.');
            const bracket = $('#bracketGrid');
            if (bracket) {
                const { data: bracketRows, error: bracketError } = await db.from('rstv_tournament_matches').select('*').eq('tournament_id', id).order('round_number').order('match_number');
                if (bracketError && !/does not exist/i.test(bracketError.message)) throw bracketError;
                if (bracketRows?.length) {
                    const grouped = new Map();
                    bracketRows.forEach(m => {
                        const key = Number(m.round_number);
                        if (!grouped.has(key)) grouped.set(key, []);
                        grouped.get(key).push(m);
                    });
                    bracket.innerHTML = [...grouped.entries()].map(([round, rows]) => `<div class="bracket-round"><h3>${round === Math.max(...grouped.keys()) ? 'ФИНАЛ' : `РАУНД ${round}`}</h3>${rows.map(m => {
                        const a = teamMap.get(String(m.team1_id)), b = teamMap.get(String(m.team2_id));
                        return `<div class="bracket-match"><div>${esc(a?.name || 'Ожидание команды')} <b>${m.team1_score ?? '—'}</b></div><div>${esc(b?.name || 'Ожидание команды')} <b>${m.team2_score ?? '—'}</b></div></div>`;
                    }).join('')}</div>`).join('');
                } else bracket.innerHTML = empty('Сетка турнира появится после её формирования в админ-панели.');
            }
            const winner = tournament.winner_id ? teamMap.get(String(tournament.winner_id)) : null;
            const winnerSection = $('#tournamentWinner');
            if (winner && winnerSection) {
                winnerSection.hidden = false;
                $('#winnerName').textContent = winner.name;
                $('#winnerLogo').innerHTML = teamBadge(winner);
            } else if (winnerSection) winnerSection.hidden = true;
        }
    } catch (error) {
        console.error('RSTV public data error:', error);
        showGlobalError(`Не удалось загрузить данные: ${error.message}`);
    }
});
