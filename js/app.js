(() => {
  const picker = document.querySelector('#season-picker');
  const toggle = picker.querySelector('[data-season-toggle]');
  const menu = picker.querySelector('#season-menu');
  const seasons = [upcoming, archive];
  const base = new URL(location.protocol === 'file:' ? './index.html' : './', location.href);
  const assetBase = document.createElement('base');
  assetBase.href = new URL('./', base).href;
  document.head.prepend(assetBase);
  const manifestLink = document.querySelector('link[rel="manifest"]');
  const defaultManifest = manifestLink.href;
  const initialRoute = dartRoute(base);
  let page = initialRoute.page;
  let selected = initialRoute.archived ? archive : upcoming;
  // Partie oder Profil aus der Adresse, bis der Spielplan geladen ist, und Inhalt der geöffneten Fenster.
  let requestedMatch = initialRoute.match, openMatch = null;
  let requestedPlayer = initialRoute.player, openPlayer = null;
  const statsToggle = document.querySelector('#statistics-mode-toggle');
  const predictionNav = document.querySelector('#prediction-nav');
  const predictionLinks = [...predictionNav.querySelectorAll('a')];
  const pageTitle = document.querySelector('.page-title');
  const pageIdentity = document.querySelector('#page-identity');
  const profileTitleAction = document.querySelector('#profile-title-action');
  let statisticsMode = 'season';
  const nav = [...document.querySelectorAll('.site-app-bar .site-nav a')];
  const logo = document.querySelector('.app-bar-logo');
  const content = document.querySelector('#content');
  const dialog = document.querySelector('.player-profile-dialog');
  const counterDialog = document.querySelector('#dart-counter');
  const visitDistributionDialog = document.querySelector('#visit-distribution');
  const modals = [dialog, counterDialog, visitDistributionDialog];
  const profile = document.querySelector('#profile');
  const profileIdentity = dialog.querySelector('.player-profile-identity-row');
  const statistics = statisticsView({
    element, section, widget, playerButton, participant, showProfile, showVisitDistribution, table, matchStatisticsButton,
    profileSeasons: () => seasons.map(readSeason)
  });
  const accountApi = predictionApi();
  let viewerName;
  const predictions = predictionView({ element, participant, api: accountApi, linkTo });
  const account = playerAccountView({ element, api: accountApi, tournament: upcoming, profileContent: statistics.profileContent,
    setPageTitle });
  let liveData, liveWarning, playbillScores = [], pendingDartRender = false;
  const localFile = location.protocol === 'file:';
  const darts = dartsView({
    element,
    saveShared: (...args) => liveConnection.save(...args),
    onChange: () => void liveConnection.refresh(),
    counterAction: detailsCounterAction
  });
  const dartActionIcon = document.querySelector('#dart-action-icon');

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function section(title, ...children) {
    const section = element('section', undefined, 'widget-group');
    section.append(element('h2', title), ...children);
    return section;
  }

  function widget(title, ...children) {
    const block = element('section', undefined, 'widget');
    block.append(element('h3', title), ...children);
    return block;
  }

  function participantKnown(event, name) {
    if (event.finalOrder) return event.finalOrder.includes(name);
    return event.groups.some(group => group.placeholders.some((player, index) =>
      player === name && event.dartOnline?.slots[group.code + (index + 1)] === name));
  }

  function participant(event, name) {
    if (participantKnown(event, name)) return playerButton(event, name);
    const placeholder = element('span', name);
    const semifinal = name.match(/\bHF \d+$/);
    if (semifinal) {
      placeholder.replaceChildren(name.slice(0, semifinal.index),
        element('span', semifinal[0], 'semifinal-reference'));
    }
    return placeholder;
  }

  // An zwei Scheiben laufen höchstens zwei Partien, ein Spieler nur in einer davon.
  function withRunningMatch(event, rounds, tests) {
    return { ...event, runningMatches: [...matchesInOrder(rounds), ...tests].filter(isRunning) };
  }

  function canStart(event, match) {
    const running = event.runningMatches ?? [];
    return running.length < (event.dartOnline?.lives ? 2 : 1) && !running.some(game =>
      game.pairing.slice(0, 2).some(name => match.pairing.slice(0, 2).includes(name)));
  }

  function dartAction(event, match, prominent = false) {
    if (event.dartOut !== 'double') return null;
    const played = isPlayed(match);
    if (!played && (localFile || !match.fixture?.players.every(Boolean))) return null;
    if (!played && !isRunning(match) && (!canStart(event, match)
      || !match.test && !match.pairing.slice(0, 2).every(name => participantKnown(event, name)))) return null;
    const needsLogin = !played && event.dartOnline && !event.dartOnline.canWrite;
    const label = played ? 'Partiedetails' : needsLogin ? 'Zum Zählen anmelden'
      : match.dart ? 'Weiterzählen' : 'Dartzähler';
    const control = element('button', undefined, 'secondary-button dart-match-action' + (prominent && !played ? ' dart-primary' : ''));
    control.append(dartActionIcon.content.cloneNode(true));
    bindDartAction(control, event, match, label);
    if (needsLogin) {
      control.removeAttribute('aria-haspopup');
      control.onclick = () => navigate('profil');
    }
    return control;
  }

  // Derselbe Einstieg wie im Spielplan, in den Partiedetails über die ganze Breite und mit Beschriftung.
  function detailsCounterAction(event, match) {
    if (event.dartOnline && !event.dartOnline.canWrite) return null;
    const control = dartAction(withRunningMatch(event, displayRounds(event), dartTestMatches(event)), match, true);
    if (!control) return null;
    control.classList.replace('dart-match-action', 'dart-details-action');
    control.append(element('span', control.title));
    return control;
  }

  function hasMatchDetails(event, match) {
    return event.dartOut === 'double' && (isPlayed(match) || !!match.fixture?.players.every(Boolean));
  }

  function matchStatisticsButton(event, match, score, className) {
    if (!hasMatchDetails(event, match)) return element('span', score, className);
    const control = element('button', score, className + ' dart-statistics-action');
    return bindDartAction(control, event, match, 'Partiedetails', true);
  }

  function bindDartAction(control, event, match, label, details = false) {
    control.type = 'button';
    control.dataset.dartMatch = match.number;
    control.title = label;
    control.setAttribute('aria-haspopup', 'dialog');
    const description = label + ' · ' + matchLabel(match);
    control.setAttribute('aria-label', details ? description + ' · ' + match.pairing.slice(0, 2).join(' gegen ') : description);
    control.onclick = () => details ? showMatchDetails(event, match, control) : darts.open(event, match, control);
    return control;
  }

  function showMatchDetails(event, match, trigger) {
    darts.open(event, match, trigger, true);
    if (event.id !== upcoming.id || match.test) return;
    openMatch = match.number;
    addDetailsUrl({ match: match.number });
  }

  function addDetailsUrl(details, replace = false) {
    const url = dartPageUrl(base, { page: 'spielplan', archived: false, ...details });
    if (url.href === location.href) return;
    if (replace) history.replaceState(history.state, '', url.href);
    else history.pushState({ details: true }, '', url.href);
  }

  function leaveDetailsUrl() {
    if (history.state?.details) history.back();
    else normalizeRoute({ page: 'spielplan', archived: false });
  }

  function openRequestedDetails() {
    if (modals.some(modal => modal.open)) return;
    if (requestedPlayer && (liveData !== undefined || liveWarning)) {
      const name = dartProfiles.get(requestedPlayer);
      requestedPlayer = null;
      if (name) statistics.profile(readSeason(upcoming), name);
      else normalizeRoute({ page: 'spielplan', archived: false });
      return;
    }
    if (!requestedMatch || !liveData) return;
    const event = readSeason(upcoming);
    const match = matchesInOrder(displayRounds(event)).find(game => game.number === requestedMatch);
    requestedMatch = null;
    if (match && hasMatchDetails(event, match)) showMatchDetails(event, match);
    else normalizeRoute({ page: 'spielplan', archived: false });
  }

  function duel(event, match, current = [], layout = 'list') {
    const isCurrent = current.includes(match);
    const vertical = layout === 'bracket';
    const played = isPlayed(match);
    const card = element('article', undefined, 'match-card ' + (vertical ? 'tree-card' : 'mc'));
    card.classList.toggle('dart-match-row', !vertical && event.dartOut === 'double');
    card.classList.toggle('is-played', played);
    card.classList.toggle('is-current', isCurrent);
    card.classList.toggle('is-live', isRunning(match));
    if (isCurrent) card.setAttribute('aria-current', 'step');
    const meta = vertical ? matchStatisticsButton(event, match, matchLabel(match), 'match-meta')
      : element('div', matchLabel(match), 'match-meta');
    const header = vertical ? element('div', undefined, 'tree-card-header') : null;
    if (header) header.append(meta);
    card.append(header ?? meta);
    const [a, b, x, y] = match.pairing;
    for (const [index, name] of [a, b].entries()) {
      const field = element('div', undefined, 'match-team mc-team-' + (index + 1));
      const player = participant(event, name);
      if (layout !== 'queue' && player.classList.contains('player-profile-link')) markViewerName(player, name);
      field.append(player);
      if (played) {
        field.classList.add((index ? y > x : x > y) ? 'is-winner' : 'is-loser');
        if (vertical) field.append(element('strong', index ? y : x, 'score'));
      }
      card.append(field);
      if (!vertical && !index) {
        card.append(matchStatisticsButton(event, match, played ? x + ':' + y : 'vs.', played ? 'mc-score score' : 'mc-score hint'));
      }
    }
    const action = played ? null : dartAction(event, match);
    if (action) (header ?? card).append(action);
    const details = card.querySelector('.dart-statistics-action');
    if (details) {
      card.classList.add('has-dart-statistics');
      card.onclick = e => { if (!e.target.closest('button')) details.click(); };
    }
    return card;
  }

  function matchList(event, matches, current) {
    const list = element('div', undefined, 'matches');
    for (const match of matches) list.append(duel(event, match, current));
    return list;
  }

  function showPlayerIdentity(identity, name) {
    const avatar = identity.querySelector('.player-profile-avatar');
    const nickname = identity.querySelector('.player-nickname');
    avatar.textContent = name?.slice(0, 2) ?? '';
    avatar.hidden = !name;
    nickname.textContent = dartNicknames.get(name) ?? '';
    nickname.hidden = !nickname.textContent;
  }

  function showProfile(name, body) {
    profileIdentity.querySelector('h2').textContent = name;
    showPlayerIdentity(profileIdentity, name);
    profile.replaceChildren(body);
    const switching = dialog.open && !!openPlayer;
    const player = name.toLowerCase();
    openPlayer = dartProfiles.has(player) ? player : null;
    if (openPlayer) addDetailsUrl({ player }, switching);
    if (!dialog.open) dialog.showModal();
    else dialog.querySelector('.modal-close-button').focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  function showVisitDistribution(counts) {
    visitDistributionDialog.querySelector('#visit-distribution-counts').replaceChildren(counts);
    visitDistributionDialog.showModal();
    visitDistributionDialog.scrollTop = 0;
  }

  function playerButton(event, name) {
    const button = element('button', name, 'player-profile-link');
    button.onclick = () => statistics.profile(event, name);
    return button;
  }

  function markViewerName(node, name) {
    node.dataset.viewerName = name;
    node.classList.toggle('viewer-player', name === viewerName);
    return node;
  }

  function showViewerName(name) {
    viewerName = name;
    for (const node of content.querySelectorAll('[data-viewer-name]')) {
      node.classList.toggle('viewer-player', node.dataset.viewerName === viewerName);
    }
  }

  async function refreshViewer() {
    const token = accountApi?.tokenFor(upcoming.id);
    showViewerName(undefined);
    if (!token) return;
    try {
      const data = await accountApi.load(upcoming.id);
      if (accountApi.tokenFor(upcoming.id) === token) {
        showViewerName(data.players.find(player => player.id === data.viewer)?.name);
      }
    } catch {
      // The schedule remains available while the account service is unreachable.
    }
  }

  function table(event, title, rows, { sortable = true, places, careerProfile } = {}) {
    const grid = element('table', undefined, 'rt ranking-table');
    grid.setAttribute('aria-label', title);
    const header = grid.createTHead().insertRow();
    const body = grid.createTBody();
    let sortKey;
    const columns = [
      ['rank', '#'], ['name', 'Spieler'],
      ...(careerProfile ? [
        ['entries', 'WM', 'Teilnahmen'], ['titles', 'Titel'], ['finals', 'Finals'], ['podiums', 'Top 3', 'Podestplätze']
      ] : []),
      ['played', 'Ptn', 'Partien'], ['wins', 'S', 'Siege'],
      ...(careerProfile ? [['winRate', 'Sieg-%', 'Siegquote']] : [['losses', 'N', 'Niederlagen']]),
      ['legs', 'Legs'], ['diff', 'Diff', 'Legdifferenz']
    ];
    for (const [key, label, full = label] of columns) {
      const th = element('th', undefined, 'col-' + key);
      th.scope = 'col';
      header.append(th);
      if (key === 'rank') {
        th.textContent = label;
        continue;
      }
      const labels = [element('span', label, 'th-label-short'), element('span', full, 'th-label-full')];
      if (!sortable) {
        th.setAttribute('aria-label', full);
        th.append(...labels);
        continue;
      }
      const button = element('button', undefined, 'ranking-sort-header');
      button.type = 'button';
      button.title = key === 'legs' ? 'Gewonnene Legs' : full;
      button.setAttribute('aria-label', 'Nach ' + button.title + ' sortieren');
      button.append(element('span', undefined, 'sort-chevron'), ...labels);
      button.onclick = () => sort(key);
      th.append(button);
    }

    function renderRows(displayedRows) {
      body.replaceChildren();
      for (const row of displayedRows) {
        const tr = body.insertRow();
        tr.dataset.player = row.name;
        tr.className = 'r' + row.rank;
        if (places && rows[places].rank > places && row.rank <= places) {
          tr.classList.add('qualifier');
        }
        const rank = element('td', String(row.rank), 'col-rank rank-position');
        const player = element('td', undefined, 'col-name');
        if (careerProfile) {
          const button = element('button', row.name, 'player-profile-link');
          button.onclick = () => careerProfile({ ...row, rank: row.regularRank });
          tr.onclick = e => {
            if (!button.contains(e.target)) button.click();
          };
          player.append(markViewerName(button, row.name));
        } else {
          player.append(markViewerName(participant(event, row.name), row.name));
        }
        tr.append(rank, player);
        for (const [field] of columns.slice(2)) {
          let value = row[field];
          const cell = element('td', undefined, 'col-' + field);
          if (field === 'titles') cell.classList.add('rank-score');
          if (field === 'legs') value = row.played ? row.won + ':' + row.lost : '—';
          if (field === 'winRate') value = value == null ? '—' : value.toLocaleString('de-DE', { style: 'percent', maximumFractionDigits: 1 });
          if (field === 'diff') {
            cell.classList.add(value > 0 ? 'pos' : value < 0 ? 'neg' : 'neu');
            value = !row.played ? '—' : value > 0 ? '+' + value : value;
          }
          if (careerProfile && value === '—') cell.append(element('span', value, 'stat-placeholder'));
          else cell.textContent = value;
          tr.append(cell);
        }
      }
    }

    function sort(key) {
      if (key === sortKey) return;
      sortKey = key;
      for (const th of header.cells) th.removeAttribute('aria-sort');
      if (key !== 'rank') {
        header.querySelector('.col-' + key).setAttribute('aria-sort', key === 'name' ? 'ascending' : 'descending');
      }
      const previous = new Map(Array.from(body.rows, tr => [tr.dataset.player, tr.getBoundingClientRect().top]));
      renderRows(sortedRows(rows, key, 'rank'));
      if (!previous.size || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      for (const tr of body.rows) {
        const dy = previous.get(tr.dataset.player) - tr.getBoundingClientRect().top;
        if (dy) tr.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }],
          { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    }
    if (sortable) sort('rank');
    else renderRows(rows);
    const wrap = element('div', undefined, careerProfile ? 'ranking-wrap stat-careers' : 'ranking-wrap');
    wrap.append(grid);
    return wrap;
  }

  function trophy() {
    return document.querySelector('#winner-trophy').content.cloneNode(true);
  }

  function playbillPlayer(event, name) {
    const identity = element('div');
    const player = element('div', undefined, 'bill-name');
    player.append(participant(event, name));
    identity.append(player);
    const nickname = dartNicknames.get(name);
    if (nickname) identity.append(element('span', nickname, 'player-nickname'));
    return identity;
  }

  function playbill(event, rounds, slot) {
    const banner = element('section', undefined, 'arena');
    const ribbon = element('h2', undefined, 'ribbon');
    const caption = element('div', undefined, 'arena-caption');
    const center = element('div', undefined, 'duel');
    banner.append(ribbon, center, caption);
    if (!slot) {
      const final = rounds.find(round => round.phase === 'final').matches[0];
      const [winner, loser] = resultOrder(final);
      const [, , x, y] = final.pairing;
      if (!participantKnown(event, winner)) {
        ribbon.textContent = 'Finale';
        center.textContent = x + ':' + y;
        center.className = 'bill-name';
        caption.textContent = 'Platzierung noch offen';
        return banner;
      }
      center.className = 'champion';
      center.append(trophy(), playbillPlayer(event, winner));
      if (event.championPhoto) {
        banner.classList.add('arena--champion-photo');
        banner.style.setProperty('--champion-photo', `url("${event.championPhoto}")`);
      }
      ribbon.textContent = 'Weltmeister  /  ' + event.title;
      caption.append('Finale  ·  ' + Math.max(x, y) + ':' + Math.min(x, y) + ' gegen ', participant(event, loser));
      return banner;
    }

    const { match, title } = slot;
    const round = rounds.find(round => round.matches.includes(match));
    const showScore = dartLives(event.dartOnline).some(stand => stand.id === match.fixture?.id);
    const label = matchLabel(match);
    ribbon.textContent = title + '  /  ' + label;
    banner.classList.toggle('arena--live', showScore);
    const versus = matchStatisticsButton(event, match, 'vs.', 'versus');
    versus.replaceChildren(element('span', 'vs.'));
    const legScore = element('div', undefined, 'arena-leg-score');
    const legCounts = [element('span', undefined, 'score'), element('span', undefined, 'score')];
    if (showScore) {
      legScore.setAttribute('role', 'group');
      legScore.setAttribute('aria-label', 'Legstand');
      legScore.setAttribute('aria-live', 'polite');
      legScore.append(legCounts[0], versus, legCounts[1]);
    }
    const sides = match.pairing.slice(0, 2).map((name, i) => {
      if (i) center.append(showScore ? legScore : versus);
      const side = element('div', undefined, 'contender');
      const group = rounds.find(r => r.names?.includes(name));
      const player = playbillPlayer(event, name);
      if (group) {
        const rows = groupStandings(group);
        const row = rows.find(row => row.name === name);
        const place = rows.some(row => row.played) ? '  ·  Platz ' + row.rank : '';
        side.append(element('div', group.title + place, 'bill-group'), player);
        if (!showScore && round?.phase === 'group') {
          side.append(element('div', row.points + (row.points === 1 ? ' Punkt' : ' Punkte'), 'bill-stat'));
        }
      } else {
        side.append(player);
      }
      center.append(side);
      return side;
    });
    const captions = {
      group: 'Platz 1 und 2 führen ins Halbfinale.',
      semifinal: 'Der Sieger kommt ins Finale, der Verlierer spielt um Platz 3.',
      final: 'Wer drei Legs gewinnt, ist Weltmeister.'
    };
    const captionText = element('span', round?.phase === 'placement'
      ? 'Wer zwei Legs gewinnt, holt ' + match.label.replace('Spiel um ', '') + '.'
      : captions[round?.phase]);
    caption.append(captionText);
    if (showScore) {
      const marker = dartStarterMarker(element);
      const scores = sides.map(side => {
        const rest = element('strong', undefined, 'score arena-rest');
        const turn = element('span', 'Am Wurf', 'arena-turn');
        side.append(rest, turn);
        rest.setAttribute('aria-live', 'polite');
        return { rest, turn };
      });
      captionText.setAttribute('aria-live', 'polite');
      let previousScore;
      playbillScores.push(() => {
        const stand = dartLives(liveData).find(live => live.id === match.fixture.id);
        if (!stand) return;
        const starter = liveLegStarter(stand);
        const signature = JSON.stringify([stand.rest, stand.legs, stand.leg, stand.active, stand.finished, starter]);
        if (signature !== previousScore) {
          previousScore = signature;
          if (starter == null) {
            marker.remove();
          } else {
            sides[starter].querySelector('.bill-name').append(marker);
          }
          ribbon.replaceChildren(dartLiveLabel(stand), '  /  ' + label);
          scores.forEach(({ rest, turn }, i) => {
            rest.textContent = stand.rest[i];
            rest.setAttribute('aria-label', stand.rest[i] + ' Restpunkte');
            const count = String(stand.legs[i]);
            if (legCounts[i].textContent !== count) legCounts[i].textContent = count;
            turn.classList.toggle('arena-turn--active', stand.active === i);
            rest.classList.toggle('arena-rest--active', stand.active === i);
          });
          const confirm = !stand.finished && stand.active == null && match.dart?.state.finished;
          const captionLabel = 'Leg ' + stand.leg + (confirm ? '  ·  Ergebnis bestätigen' : '');
          if (captionText.textContent !== captionLabel) captionText.textContent = captionLabel;
        }
      });
    }
    const action = dartAction(event, match, true);
    if (action) caption.append(action);
    return banner;
  }

  function stage(event, rounds, slots, featured) {
    const block = element('div', undefined, 'stage');
    block.append(...featured.map(slot => playbill(event, rounds, slot)));
    if (!slots.some(slot => slot.current)) return block;

    const strip = element('div', undefined, 'queue');
    for (const { title, match, current } of slots.slice(0, 3)) {
      const item = duel(event, match, undefined, 'queue');
      const meta = item.querySelector('.match-meta');
      meta.replaceChildren(element('span', title), element('span', matchLabel(match)));
      if (current) meta.setAttribute('aria-current', 'step');
      strip.append(item);
    }
    block.append(strip);
    return block;
  }

  function groupColumn(title, hint, content) {
    const column = element('section', undefined, 'widget');
    const heading = element('header', undefined, 'heading-row heading-row--between group-column-heading');
    heading.append(element('h3', title), hint);
    column.append(heading, content);
    return column;
  }

  function groupSection(event, round, current) {
    const rows = round.names ? groupStandings(round) : archivedRows(event.preliminaryOrder, [event.rounds[0]]);
    const places = round.names ? 2 : 4;
    const played = round.matches.filter(isPlayed).length;
    const games = groupColumn('Spielplan', element('span', played + ' von ' + round.matches.length + ' Partien', 'hint'),
      matchList(event, round.matches, current));
    const ranking = groupColumn('Tabelle', element('span', places + ' Halbfinalplätze', 'hint qualifier-key'),
      table(event, round.title, rows, { sortable: false, places }));
    const block = element('div', undefined, 'round-grid');
    block.append(games, ranking);
    const group = section(round.title, block);
    group.classList.add('group-round', 'schedule-round');
    return group;
  }

  function finalSection(event, rounds, current) {
    const tree = element('div', undefined, 'bracket');
    const final = rounds.find(round => round.phase === 'final').matches[0];
    const decider = duel(event, final, current, 'bracket');
    decider.classList.add('decider');
    if (isPlayed(final)) decider.querySelector('.is-winner').append(trophy());
    tree.append(decider);
    for (const semi of rounds.find(round => round.phase === 'semifinal').matches) {
      tree.append(duel(event, semi, current, 'bracket'));
    }
    const placements = rounds.find(round => round.phase === 'placement').matches;
    const open = placements.filter(match => !isPlayed(match));
    const results = placements.filter(isPlayed).reverse();
    const games = element('div', undefined, 'final-games');
    games.append(tree, matchList(event, [...open, ...results], current));
    const block = element('div', undefined, 'round-grid final-round-grid');
    block.append(games);
    if (finalOrderFor(event, rounds)) {
      block.append(widget('Endstand', table(event, 'Endstand', tournamentStats(event).players)));
    }

    const finals = element('section', undefined, 'widget-group schedule-round');
    const heading = element('header', undefined, 'heading-row heading-row--center heading-row--between final-round-heading');
    heading.append(element('h2', 'Finalrunde'));
    finals.append(heading, block);
    return finals;
  }

  function renderSchedule(event, rounds) {
    if (!rounds) {
      const stage = element('div', undefined, 'stage');
      const banner = element('section', undefined, 'arena arena--status');
      const message = liveWarning || (liveData === null
        ? 'Der gemeinsame Spielplan ist gerade nicht erreichbar.' : 'Spielplan wird geladen …');
      const status = element('p', message);
      status.setAttribute('role', 'status');
      banner.append(status);
      stage.append(banner);
      content.append(stage);
      return;
    }
    const slots = matchWindow(rounds);
    const current = slots.filter(slot => slot.current).map(slot => slot.match);
    const tests = dartTestMatches(event);
    const games = [...matchesInOrder(rounds), ...tests];
    const featured = dartLives(event.dartOnline).flatMap(stand => {
      const match = games.find(game => game.fixture?.id === stand.id);
      return match ? [{ match, title: stand.finished ? 'Endstand' : 'Live' }] : [];
    });
    if (!featured.length) featured.push(slots.find(slot => slot.current));
    event = withRunningMatch(event, rounds, tests);
    const groups = rounds.filter(round => round.phase === 'group')
      .map(round => groupSection(event, round, current));
    const finals = finalSection(event, rounds, current);
    if (tests.length) content.append(section('Testpartien', matchList(event, tests, tests.filter(isRunning))));
    content.append(stage(event, rounds, slots, featured));
    if (event.dartOut === 'double' && liveWarning) content.append(element('p', liveWarning, 'hint'));
    if (!localFile && event.dartOnline && !event.dartOnline.canWrite
        && event.dartOnline.fixtures.some(match => match.players.every(Boolean))) {
      const login = element('a', 'Zum Zählen anmelden', 'hint');
      content.append(linkTo(login, 'profil'));
    }
    if (rounds[0].phase === 'group') {
      content.append(...groups, finals);
    } else {
      const jump = element('button', 'Zur Vorrunde', 'hint jump');
      groups[0].tabIndex = -1;
      jump.onclick = () => {
        groups[0].focus({ preventScroll: true });
        groups[0].scrollIntoView();
      };
      finals.querySelector('.final-round-heading').append(jump);
      content.append(finals, ...groups);
    }
  }

  function setMenuOpen(open) {
    picker.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector('.active').focus({ preventScroll: true });
  }

  function showRoute(route) {
    const season = route.archived ? archive : upcoming;
    if (page === route.page && selected === season) return;
    if (season !== selected) statisticsMode = 'season';
    page = route.page;
    selected = season;
    render();
  }

  function navigate(target, season = selected) {
    const route = { page: target, archived: season === archive };
    const url = dartPageUrl(base, route);
    if (url.href !== location.href) history.pushState(null, '', url.href);
    updateManifest(route);
    showRoute(route);
  }

  function linkTo(link, target, season = selected) {
    link.href = dartPageUrl(base, { page: target, archived: season === archive }).href;
    link.onclick = e => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(target, season);
    };
    return link;
  }

  function normalizeRoute(route) {
    const url = dartPageUrl(base, route);
    if (url.href !== location.href) history.replaceState(history.state, '', url.href);
    updateManifest(route);
  }

  function updateManifest({ page, archived }) {
    if (base.protocol === 'file:') return;
    const name = archived ? `wm26-${page}` : page;
    const href = name === 'spielplan' ? defaultManifest : new URL(`manifeste/${name}.webmanifest`, base).href;
    if (href !== manifestLink.href) manifestLink.href = href;
  }

  const options = seasons.map(season => {
    const option = document.querySelector('#season-option').content.firstElementChild.cloneNode(true);
    option.textContent = season.title;
    option.addEventListener('click', () => {
      setMenuOpen(false);
      toggle.focus({ preventScroll: true });
      navigate(page, season);
    });
    menu.append(option);
    return option;
  });

  toggle.addEventListener('click', () => setMenuOpen(!picker.classList.contains('open')));
  document.addEventListener('pointerdown', e => {
    if (!picker.contains(e.target)) setMenuOpen(false);
  });
  picker.addEventListener('focusout', e => {
    if (e.relatedTarget && !picker.contains(e.relatedTarget)) setMenuOpen(false);
  });
  picker.addEventListener('keydown', e => {
    if (e.key === 'Escape' && picker.classList.contains('open')) {
      e.preventDefault();
      setMenuOpen(false);
      toggle.focus();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    if (!picker.classList.contains('open')) {
      setMenuOpen(true);
      return;
    }
    const index = options.indexOf(document.activeElement);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1
      : (index + step + options.length) % options.length;
    options[next].focus();
  });

  function renderStatistics() {
    statsToggle.querySelector('[data-statistics-mode="season"]').textContent = selected.title;
    for (const button of statsToggle.querySelectorAll('button')) {
      const active = button.dataset.statisticsMode === statisticsMode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    }
    content.replaceChildren(statistics.page(readSeason(selected), seasons.map(readSeason), statisticsMode));
  }

  statsToggle.addEventListener('click', event => {
    const mode = event.target.closest('button')?.dataset.statisticsMode;
    if (!mode || mode === statisticsMode) return;
    statisticsMode = mode;
    renderStatistics();
  });

  function setPageTitle(title, action) {
    pageTitle.textContent = title;
    showPlayerIdentity(pageIdentity, action ? title : undefined);
    pageIdentity.parentElement.classList.toggle('account-profile-hero', !!action);
    profileTitleAction.replaceChildren(...(action ? [action] : []));
    profileTitleAction.hidden = !action;
  }

  function renderHeader(event, current, rounds) {
    setMenuOpen(false);
    document.querySelector('#season-picker-label').textContent = event.title;
    options.forEach((option, i) => {
      const active = seasons[i].id === event.id;
      option.classList.toggle('active', active);
      option.setAttribute('aria-selected', String(active));
    });

    const title = current.textContent.trim();
    setPageTitle(title);
    const matches = rounds ? matchesInOrder(rounds) : [];
    const played = matches.filter(isPlayed).length;
    const next = rounds && matchWindow(rounds).find(slot => slot.current)?.match;
    const phase = rounds?.find(round => round.matches.includes(next))?.phase;
    const phases = { group: 'Vorrunde', semifinal: 'Halbfinale', placement: 'Platzierungsspiele', final: 'Finale' };
    const schedule = current.dataset.section === 'spielplan' && !!rounds;
    document.querySelector('.phase').textContent = schedule ? phases[phase] ?? 'Endstand' : '';
    const progress = document.querySelector('.sh .sh-meta');
    progress.textContent = played + ' von ' + matches.length + ' Partien';
    progress.hidden = !schedule;
    statsToggle.hidden = current.dataset.section !== 'statistik';
    predictionNav.hidden = current.dataset.section !== 'tippspiel';
    document.title = title + ' · Kapuziner-Dart-WM · ' + event.title;
  }

  function readSeason(season) {
    return dartEvent(season, liveData);
  }

  function drawLiveScore() {
    for (const update of playbillScores) update();
  }

  function render(scroll = true) {
    pendingDartRender = false;
    const section = page === 'tippabgabe' ? 'tippspiel' : page;
    const current = nav.find(a => a.dataset.section === section) || nav[0];
    const event = readSeason(selected);
    linkTo(logo, 'spielplan');
    for (const a of nav) {
      linkTo(a, a.dataset.section);
      a.classList.toggle('active', a === current);
      if (a === current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    visitDistributionDialog.close();
    dialog.close();
    profile.replaceChildren();
    document.querySelector('#name').textContent = '';
    content.replaceChildren();
    const showLocalPlaceholders = localFile && (liveData === null || !!liveWarning);
    const waitingForSchedule = section === 'spielplan' && selected === upcoming && !liveData && !showLocalPlaceholders;
    const rounds = waitingForSchedule ? null : displayRounds(event);
    playbillScores = [];
    renderHeader(event, current, rounds);
    if (section === 'statistik') renderStatistics();
    else if (section === 'profil') account.render(content, event);
    else if (section === 'tippspiel') {
      const entry = page === 'tippabgabe';
      for (const link of predictionLinks) {
        const active = link.dataset.section === page;
        linkTo(link, link.dataset.section);
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      predictions.render(content, event, rounds, entry);
    } else renderSchedule(event, rounds);
    drawLiveScore();
    if (scroll) window.scrollTo(0, 0);
  }

  function readLocation() {
    const route = dartRoute(base);
    normalizeRoute(route);
    if (openMatch && openMatch !== route.match) {
      openMatch = null;
      counterDialog.close();
    }
    if (openPlayer && openPlayer !== route.player) {
      openPlayer = null;
      dialog.close();
    }
    // Solange ein Fenster offen bleibt, bleibt auch die Ansicht darunter stehen.
    if (!openMatch && !openPlayer) showRoute(route);
    requestedMatch = openMatch ? null : route.match;
    requestedPlayer = openPlayer ? null : route.player;
    openRequestedDetails();
  }

  counterDialog.addEventListener('close', () => {
    if (!openMatch || counterDialog.open) return;
    openMatch = null;
    if (dartRoute(base).match) leaveDetailsUrl();
  });
  dialog.addEventListener('close', () => {
    if (!openPlayer || dialog.open) return;
    openPlayer = null;
    if (dartRoute(base).player) leaveDetailsUrl();
  });

  window.addEventListener('popstate', readLocation);
  window.addEventListener('hashchange', readLocation);
  window.addEventListener('turniere-dart-session', refreshViewer);
  window.addEventListener('storage', e => {
    const accountVisible = page === 'profil';
    const sessionVisible = accountVisible || !predictionNav.hidden;
    if (e.key === null || e.key === predictionSessionKey(upcoming.id)) void refreshViewer();
    if (e.key === null || (sessionVisible && e.key === predictionSessionKey(upcoming.id))) {
      darts.refreshDetails(readSeason(selected));
      render(false);
    }
  });

  for (const modal of modals) {
    const closeButton = modal.querySelector('form[method="dialog"] > button');
    modal.addEventListener('close', flushDartRender);
    let pressedBackdrop = false;
    const isBackdrop = event => {
      if (event.target !== modal) return false;
      const { left, right, top, bottom } = modal.getBoundingClientRect();
      return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
    };
    modal.addEventListener('pointerdown', event => {
      pressedBackdrop = event.isPrimary && event.button === 0 && isBackdrop(event);
    });
    modal.addEventListener('pointercancel', () => { pressedBackdrop = false; });
    modal.addEventListener('click', event => {
      const dismiss = pressedBackdrop && isBackdrop(event);
      pressedBackdrop = false;
      if (dismiss) closeButton.click();
    });
  }

  function flushDartRender() {
    const allTime = page === 'statistik' && statisticsMode === 'all-time';
    if (!pendingDartRender || modals.some(modal => modal.open)) return;
    if (selected !== upcoming && page !== 'profil' && !allTime) return;
    pendingDartRender = false;
    if (page === 'profil') account.update(readSeason(selected));
    else render(false);
  }

  const liveConnection = dartLiveConnection(upcoming, (data, warning) => {
    if (localFile && data === null && !warning) warning = 'Der gemeinsame Spielplan ist gerade nicht erreichbar.';
    const changed = data === null && liveData === undefined || warning !== liveWarning ||
      JSON.stringify([data?.slots, data?.fixtures, data?.canWrite, dartLives(data).map(stand => stand.id)]) !==
      JSON.stringify([liveData?.slots, liveData?.fixtures, liveData?.canWrite, dartLives(liveData).map(stand => stand.id)]);
    if (liveData?.canWrite && data?.canWrite === false) void refreshViewer();
    liveData = data;
    liveWarning = warning;
    if (changed) pendingDartRender = true;
    if (data && selected === upcoming) darts.refreshDetails(readSeason(selected));
    flushDartRender();
    drawLiveScore();
    openRequestedDetails();
  }, () => accountApi?.tokenFor(upcoming.id) ?? null);
  normalizeRoute(initialRoute);
  render();
  void refreshViewer();
})();
