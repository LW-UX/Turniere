(() => {
  const picker = document.querySelector('#season-picker');
  const toggle = picker.querySelector('[data-season-toggle]');
  const menu = picker.querySelector('#season-menu');
  const seasons = [upcoming, archive];
  let selected = archive;
  const nav = [...document.querySelectorAll('.site-nav a')];
  const content = document.querySelector('#content');
  const dialog = document.querySelector('dialog');
  const profile = document.querySelector('#profile');
  const statistics = statisticsView({ element, section, widget, playerButton, showProfile, table });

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

  function matchList(event, matches) {
    const names = event.finalOrder ?? event.groups.flatMap(group => group.placeholders);
    function participant(name, side, result) {
      const field = element('div', undefined, 'match-team mc-team-' + side);
      if (result) field.classList.add(result);
      field.append(names.includes(name) ? playerButton(event, name) : name);
      return field;
    }
    const list = element('div', undefined, 'matches');
    for (const match of matches) {
      const [a, b, x, y] = match.pairing;
      const played = isPlayed(match);
      const card = element('article', undefined, played ? 'mc match-card is-played' : 'mc match-card');
      card.append(element('div', matchLabel(match), 'match-meta'),
        participant(a, 1, played && (x > y ? 'is-winner' : 'is-loser')),
        played ? element('strong', x + ':' + y, 'mc-score score') : element('small', 'vs.', 'mc-score hint'),
        participant(b, 2, played && (y > x ? 'is-winner' : 'is-loser')));
      list.append(card);
    }
    return list;
  }

  function showProfile(name, meta, ...parts) {
    document.querySelector('#name').textContent = name;
    document.querySelector('#profile-meta').textContent = meta;
    profile.replaceChildren(...parts);
    if (!dialog.open) dialog.showModal();
    else dialog.querySelector('.modal-close-button').focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  function playerButton(event, name) {
    const button = element('button', name, 'player-profile-link');
    button.onclick = () => {
      const row = tournamentStats(event).players.find(player => player.name === name);
      statistics.profile(event, row);
    };
    return button;
  }

  function table(event, title, rows, { groupScoring = false, careerProfile } = {}) {
    const grid = element('table', undefined, groupScoring ? 'rt ranking-table with-points' : 'rt ranking-table');
    grid.setAttribute('aria-label', title);
    const header = grid.createTHead().insertRow();
    const body = grid.createTBody();
    const primary = groupScoring ? 'points' : 'rank';
    let sortKey;
    const columns = [
      ['rank', '#'], ['name', 'Spieler'],
      ...(careerProfile ? [
        ['entries', 'WM', 'Teilnahmen'], ['titles', 'Titel'], ['finals', 'Finals'], ['podiums', 'Top 3', 'Podestplätze']
      ] : []),
      ['played', 'Ptn', 'Partien'], ['wins', 'S', 'Siege'],
      ...(careerProfile ? [['winRate', 'Sieg-%', 'Siegquote']] : [['losses', 'N', 'Niederlagen']]),
      ...(groupScoring ? [['points', 'Pkt', 'Punkte']] : []),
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
      const button = element('button', undefined, 'ranking-sort-header');
      button.type = 'button';
      button.title = key === 'legs' ? 'Gewonnene Legs' : full;
      button.setAttribute('aria-label', 'Nach ' + button.title + ' sortieren');
      button.append(element('span', undefined, 'sort-chevron'), element('span', label, 'th-label-short'),
        element('span', full, 'th-label-full'));
      button.onclick = () => sort(key);
      th.append(button);
    }

    function sort(key) {
      if (key === sortKey) return;
      sortKey = key;
      for (const th of header.cells) th.removeAttribute('aria-sort');
      if (key !== 'rank') {
        header.querySelector('.col-' + key).setAttribute('aria-sort', key === 'name' ? 'ascending' : 'descending');
      }
      const previous = new Map(Array.from(body.rows, tr => [tr.dataset.player, tr.getBoundingClientRect().top]));
      body.replaceChildren();
      for (const row of sortedRows(rows, key, primary)) {
        const tr = body.insertRow();
        tr.dataset.player = row.name;
        tr.className = 'r' + row.rank;
        const rank = element('td', String(row.rank), 'col-rank rank-position');
        const player = element('td', undefined, 'col-name');
        if (careerProfile) {
          const button = element('button', row.name, 'player-profile-link');
          button.onclick = () => careerProfile({ ...row, rank: row.regularRank });
          tr.onclick = e => {
            if (!button.contains(e.target)) button.click();
          };
          player.append(button);
        } else {
          player.append(playerButton(event, row.name));
        }
        tr.append(rank, player);
        for (const [field] of columns.slice(2)) {
          let value = row[field];
          const cell = element('td', undefined, 'col-' + field);
          if (field === 'points' || field === 'titles') cell.classList.add('rank-score');
          if (field === 'legs') value = row.played ? row.won + ':' + row.lost : '—';
          if (field === 'winRate') value = value == null ? '—' : value.toLocaleString('de-DE', { style: 'percent', maximumFractionDigits: 1 });
          if (field === 'diff') {
            cell.classList.add(value > 0 ? 'pos' : value < 0 ? 'neg' : 'neu');
            value = !row.played ? '—' : value > 0 ? '+' + value : value;
          }
          cell.textContent = value;
          tr.append(cell);
        }
      }
      if (!previous.size || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      for (const tr of body.rows) {
        const dy = previous.get(tr.dataset.player) - tr.getBoundingClientRect().top;
        if (dy) tr.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }],
          { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    }
    sort(primary);
    const wrap = element('div', undefined, careerProfile ? 'ranking-wrap stat-careers' : 'ranking-wrap');
    wrap.append(grid);
    return wrap;
  }

  function roundTitle(round) {
    return round.names ? 'Vorrunde · ' + round.title : round.title;
  }

  function groupTable(event, round) {
    const rows = round.names ? groupStandings(round) : archivedRows(event.preliminaryOrder, [event.rounds[0]]);
    return table(event, roundTitle(round), rows, { groupScoring: Boolean(round.names) });
  }

  function finalTable(event) {
    const end = widget('Endstand', table(event, 'Endstand', archivedRows(event.finalOrder, event.rounds)));
    end.classList.add('final-standings');
    return end;
  }

  function renderSchedule(event, rounds) {
    const list = element('div', undefined, 'groups');
    const finals = event.finalOrder && rounds.filter(round => ['final', 'placement'].includes(round.phase));
    for (const round of rounds) {
      if (finals && finals.includes(round)) {
        if (round !== finals[0]) continue;
        const block = element('div', undefined, 'round-grid');
        const games = element('div', undefined, 'groups');
        for (const game of finals) games.append(widget(game.title, matchList(event, game.matches)));
        block.append(games, finalTable(event));
        list.append(block);
        continue;
      }
      const columns = element('div', undefined, 'round-grid');
      columns.append(matchList(event, round.matches));
      if (round.phase === 'group') columns.append(groupTable(event, round));
      list.append(widget(roundTitle(round), columns));
    }
    content.append(list);
  }

  function homeSchedule(event, rounds) {
    const list = element('div', undefined, 'groups home-schedule');
    if (event.finalOrder) {
      for (const round of rounds) {
        if (round.phase !== 'group') list.append(widget(round.title, matchList(event, round.matches)));
      }
      return list;
    }
    for (const { title, match, current } of matchWindow(rounds)) {
      const block = widget(title, matchList(event, [match]));
      if (current) block.classList.add('is-current');
      list.append(block);
    }
    return list;
  }

  function renderRounds(event, page, rounds) {
    if (page === '#statistik') {
      content.append(statistics.page(event, seasons));
      return;
    }
    if (page === '#partien') return renderSchedule(event, rounds);

    const standings = element('div', undefined, 'groups');
    if (event.finalOrder) {
      standings.append(finalTable(event));
    } else {
      for (const group of rounds.filter(round => round.phase === 'group')) {
        standings.append(widget(roundTitle(group), groupTable(event, group)));
      }
    }
    const ranking = section(event.finalOrder ? 'Rangliste' : 'Gruppen', standings);
    if (event.finalOrder) ranking.classList.add('final-standings');
    content.append(section('Partien', homeSchedule(event, rounds)), ranking);
  }

  function setMenuOpen(open) {
    picker.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) menu.querySelector('.active').focus({ preventScroll: true });
  }

  const options = seasons.map(season => {
    const option = document.querySelector('#season-option').content.firstElementChild.cloneNode(true);
    option.querySelector('.season-option-label').textContent = season.title;
    option.addEventListener('click', () => {
      setMenuOpen(false);
      toggle.focus({ preventScroll: true });
      if (season === selected) return;
      selected = season;
      render();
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

  function renderHeader(event, current, rounds) {
    setMenuOpen(false);
    document.querySelector('#season-picker-label').textContent = event.title;
    options.forEach((option, i) => {
      const active = seasons[i] === event;
      option.classList.toggle('active', active);
      option.setAttribute('aria-selected', String(active));
    });

    const home = current.hash === '#start';
    const title = current.textContent.trim();
    document.querySelector('.home-hero').hidden = !home;
    document.querySelector('.sh').hidden = home;
    document.querySelector('.hero-eyebrow').textContent = event.title + (event.finalOrder ? ' · Endergebnis' : ' · Beispielgruppen');
    document.querySelector('.page-title').textContent = title;
    const matches = rounds.flatMap(round => round.matches);
    const progress = matches.filter(isPlayed).length + '/' + matches.length;
    document.querySelector('.sh-meta').textContent = progress + (event.finalOrder ? '' : ' · Beispielgruppen');
    document.title = (home ? '' : title + ' · ') + 'Kapuziner-Dart-WM · ' + event.title;
  }

  function render() {
    const event = selected;
    const page = ['#rangliste', '#spieler'].includes(location.hash) ? '#partien' : location.hash.split('/')[0];
    const current = nav.find(a => a.hash === page) || nav[0];
    for (const a of nav) {
      a.classList.toggle('active', a === current);
      if (a === current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    dialog.close();
    profile.replaceChildren();
    document.querySelector('#name').textContent = '';
    content.replaceChildren();
    const rounds = displayRounds(event);
    renderHeader(event, current, rounds);
    renderRounds(event, current.hash, rounds);
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', render);
  render();
})();
