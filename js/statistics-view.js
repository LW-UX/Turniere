function statisticsView({ element, section, widget, playerButton, participant, showProfile, table, matchStatisticsButton }) {
  const percent = value => value?.toLocaleString('de-DE', {
    style: 'percent', maximumFractionDigits: 1
  });
  const decimal = value => value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  const signed = value => value > 0 ? '+' + value : String(value);
  const count = value => value?.toLocaleString('de-DE');
  const average = value => value == null ? null : formatDartAverage(value);
  const missingValue = () => element('span', '—', 'stat-placeholder');

  function statValue(tag, value, className) {
    const node = element(tag, value ?? undefined, className);
    if (value == null) node.append(missingValue());
    return node;
  }

  function factList(items) {
    const list = element('dl', undefined, 'player-profile-stats');
    for (const [label, value] of items) {
      const pair = element('div', undefined, 'player-profile-stat stat-split-row');
      pair.append(element('dt', label, 'hint'), statValue('dd', value, 'player-profile-stat-value'));
      list.append(pair);
    }
    return list;
  }

  function facts(title, items, ...extra) {
    return widget(title, factList(items), ...extra);
  }

  function formChip(result) {
    const chip = element('span', result, result === 'S' ? 'form-chip form-win' : 'form-chip form-loss');
    chip.title = result === 'S' ? 'Sieg' : 'Niederlage';
    return chip;
  }

  function recentForm(row) {
    const form = element('div', undefined, 'stat-split-row');
    const chips = element('div', undefined, 'stat-form');
    chips.append(...row.form.map(formChip));
    form.append(element('h3', 'Letzte Partien'), chips);
    return form;
  }

  function matchHistory(event, name, title = 'Spielverlauf') {
    const list = element('div', undefined, 'player-profile-match-list');
    for (const match of matchesInOrder(displayRounds(event))) {
      const [a, b, x, y] = match.pairing;
      if (name !== a && name !== b) continue;
      const [opponent, won, lost] = name === a ? [b, x, y] : [a, y, x];
      const played = isPlayed(match);
      const entry = element('article', undefined, 'player-profile-match');
      const score = played ? matchStatisticsButton(event, match, won + ':' + lost, 'player-profile-match-score')
        : statValue('span', null, 'player-profile-match-score');
      entry.append(played ? formChip(won > lost ? 'S' : 'N') : element('span', 'vs.', 'hint'),
        participant(event, opponent), element('span', matchLabel(match), 'player-profile-match-date'), score);
      if (score.matches('button')) {
        entry.classList.add('has-dart-statistics');
        entry.onclick = e => { if (!e.target.closest('button')) score.click(); };
      }
      list.append(entry);
    }
    if (!list.childElementCount) list.append(element('p', 'Für diese Ausgabe sind keine Partien eingetragen.', 'hint'));
    return widget(title, list);
  }

  function profileViews(id, stats, history, selected = 'statistics') {
    const menu = element('div', undefined, 'site-nav player-profile-menu');
    menu.setAttribute('role', 'tablist');
    menu.setAttribute('aria-label', 'Spielerprofil');

    const tabs = [
      ['statistics', 'Statistik', stats],
      ['history', 'Spielverlauf', history]
    ].map(([key, title, parts]) => {
      const tab = element('button', title);
      tab.type = 'button';
      tab.dataset.profileView = key;
      tab.id = id + '-' + key + '-tab';
      tab.setAttribute('role', 'tab');
      const panel = element('div', undefined, 'player-profile-view');
      panel.id = id + '-' + key + '-panel';
      panel.tabIndex = 0;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      tab.setAttribute('aria-controls', panel.id);
      panel.append(...parts);
      tab.onclick = () => select(key);
      menu.append(tab);
      return { key, tab, panel };
    });

    function select(key) {
      for (const { key: view, tab, panel } of tabs) {
        const active = view === key;
        tab.classList.toggle('active', active);
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panel.hidden = !active;
      }
    }

    menu.addEventListener('keydown', e => {
      const index = tabs.findIndex(({ tab }) => tab === e.target);
      if (index < 0) return;
      const next = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      }[e.key];
      if (!Number.isInteger(next)) return;
      e.preventDefault();
      select(tabs[next].key);
      tabs[next].tab.focus();
    });
    select(selected);
    return [menu, ...tabs.map(({ panel }) => panel)];
  }

  function profileParts(event, row, id = 'season-profile', selected) {
    return profileViews(id, [playerStatistics(row, event.dartOut === 'double')], [matchHistory(event, row.name)], selected);
  }

  function profile(event, row) {
    const detail = row.rank ? ' · Platz ' + row.rank : row.played ? '' : ' · Platzhalter';
    showProfile(row.name, event.title + detail, ...profileParts(event, row));
  }

  function statsRow(...widgets) {
    const grid = element('div', undefined, 'stats-grid');
    grid.append(...widgets);
    return grid;
  }

  function dartOverview(darts, breakWidget) {
    const distribution = element('details', undefined, 'dart-stats-distribution');
    distribution.append(element('summary', 'Aufnahmeverteilung', 'secondary-button--dropdown'), factList(
      ['180', '160–179', '140–159', '100–139', '60–99', '1–59', '0'].map((label, i) => [label, count(darts?.bands[i])])
    ));
    const grid = statsRow(
      facts('Scoring', [
        ['3-Dart-Average', average(darts?.average)],
        ['First Nine Average', average(darts?.firstNineAverage)],
        ['Höchste Aufnahme', count(darts?.highScore)],
        ['180er', count(darts?.bands[0])],
        ['Aufnahmen 100+', count(darts?.scores100)],
        ['Aufnahmen bis 26', count(darts?.scores26OrLess)]
      ], distribution),
      facts('Finishing', [
        ['Höchstes Checkout', count(darts?.highestCheckout || null)],
        ['Ø Checkout-Punkte', average(darts?.checkoutAverage)],
        ['Checkout-Quote', darts?.checkoutRate == null ? null : formatDartCheckoutRate(darts)],
        ['Checkouts', count(darts?.checkouts)],
        ['Doppelversuche', count(darts?.missingDoubleAttempts ? null : darts?.doubleAttempts)],
        ['Schnellstes Leg (Darts)', count(darts?.bestLeg)]
      ]),
      breakWidget
    );
    grid.classList.add('dart-statistics-grid');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Wurfstatistik');
    return grid;
  }

  function overview({ played, legs, deciders, scores }) {
    const legsPerMatch = widget('Legs pro Partie',
      statValue('div', played ? decimal(legs / played) : null, 'stat-main'));
    const decidingLegs = widget('Entscheidungslegs',
      statValue('div', percent(played ? deciders / played : null), 'stat-main'));
    if (played) {
      const matches = played + (played === 1 ? ' Partie' : ' Partien');
      legsPerMatch.append(element('div', legs + ' Legs in ' + matches, 'stat-meta-line'));
      decidingLegs.append(element('div', deciders + ' von ' + matches, 'stat-meta-line'));
    }
    const bars = element('div', undefined, 'stat-bars');
    for (const [score, count] of [...scores].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
      const line = element('div');
      line.append(element('strong', score), bar(count / played), element('span', count), element('span', percent(count / played)));
      bars.append(line);
    }
    return statsRow(legsPerMatch, decidingLegs, widget('Ergebnisse', scores.size ? bars : missingValue()));
  }

  function bar(fraction) {
    const track = element('div', undefined, 'stat-track');
    track.style.setProperty('--share', fraction * 100 + '%');
    return track;
  }

  function rankedPlayer(event, row) {
    if (!row.history) return playerButton(event, row.name);
    const button = element('button', row.name, 'player-profile-link');
    button.onclick = () => careerProfile(row);
    return button;
  }

  function breakRanking(event, players) {
    const qualified = players.filter(row => row.legsWithThrowData && row.darts?.legsAgainstThrow > 0)
      .map(row => ({ ...row, breakRate: row.darts.legsAgainstThrow / row.legsWithThrowData }));
    if (!qualified.length) return missingValue();

    const list = element('ol', undefined, 'mini-rank-list');
    list.setAttribute('aria-label', 'Spieler mit Legs gegen den Anwurf');
    for (const row of leaders(qualified, 'breakRate')) {
      const item = element('li', undefined, 'mini-rank-row r' + row.position);
      const names = element('div', undefined, 'mini-rank-name');
      const entry = element('span');
      entry.append(rankedPlayer(event, row),
        element('small', count(row.darts.legsAgainstThrow) + '/' + count(row.legsWithThrowData), 'hint'));
      names.append(entry);
      item.append(element('span', row.position, 'rank-position'), names,
        element('span', percent(row.breakRate), 'rank-score'), bar(row.breakRate));
      list.append(item);
    }
    return list;
  }

  function rankedHighlights(event, players) {
    return function list(title, key, detail, format = value => value, ascending = false) {
      const places = rankGroups(players, key, ascending);
      if (!places.size) return widget(title, missingValue());
      const ranking = element('ol', undefined, 'mini-rank-list');
      const remaining = element('ol', undefined, 'mini-rank-list');
      for (const [position, rows] of places) {
        const value = rows[0][key];
        const item = element('li', undefined, 'mini-rank-row r' + position);
        const names = element('div', undefined, 'mini-rank-name');
        for (const row of rows) {
          const entry = element('span');
          entry.append(rankedPlayer(event, row));
          if (detail) entry.append(element('small', detail(row), 'hint'));
          names.append(entry);
        }
        item.append(element('span', position, 'rank-position'), names);
        const score = element('span', format(value), 'rank-score');
        item.append(score);
        if (key.endsWith('Rate')) {
          score.textContent = percent(value);
          item.append(bar(value));
        } else if (key === 'longest') {
          const streak = element('span', undefined, 'win-streak');
          streak.setAttribute('aria-hidden', 'true');
          for (let i = 0; i < value; i++) streak.append(formChip('S'));
          score.prepend(streak);
        } else if (key === 'diff') {
          score.textContent = signed(value);
          score.classList.add(value > 0 ? 'pos' : value < 0 ? 'neg' : 'neu');
        }
        (position <= 3 ? ranking : remaining).append(item);
      }

      const block = widget(title, ranking);
      if (!remaining.childElementCount) return block;

      const toggle = element('button', title, 'secondary-button--dropdown stat-ranking-toggle');
      const panel = element('div', undefined, 'stat-ranking-more');
      const clip = element('div', undefined, 'stat-ranking-clip');
      panel.id = 'stat-ranking-' + key;
      panel.inert = true;
      panel.setAttribute('aria-hidden', 'true');
      toggle.type = 'button';
      toggle.setAttribute('aria-controls', panel.id);
      toggle.setAttribute('aria-expanded', 'false');
      toggle.onclick = () => {
        const expanded = panel.inert;
        panel.inert = !expanded;
        panel.setAttribute('aria-hidden', String(!expanded));
        toggle.setAttribute('aria-expanded', String(expanded));
      };
      clip.append(remaining);
      panel.append(clip);
      block.querySelector('h3').replaceChildren(toggle);
      block.append(panel);
      return block;
    };
  }

  function highlightRows(list, showDartStats) {
    const matchRows = [
      statsRow(
        list('Siege', 'wins'),
        list('Siegquote', 'winRate', row => row.wins + '/' + row.played),
        list('Längste Siegesserie', 'longest')),
      statsRow(
        list('Gewonnene Legs', 'won'),
        list('Leggewinnquote', 'legRate', row => row.won + '/' + (row.won + row.lost)),
        list('Legdifferenz', 'diff', null, signed)),
      statsRow(
        list('Gewonnene Entscheidungslegs', 'closeWins'),
        list('Quote im Entscheidungsleg', 'closeRate', row => row.closeWins + '/' + row.close),
        list('Siege zu null', 'shutouts'))
    ];
    const dartRows = showDartStats ? [
      statsRow(
        list('3-Dart-Average', 'dartAverage', null, formatDartAverage),
        list('First Nine Average', 'firstNineAverage', null, formatDartAverage),
        list('180er', 'maximums')),
      statsRow(
        list('Höchstes Checkout', 'highestCheckout'),
        list('Checkout-Quote', 'checkoutRate', row => row.darts.checkouts + '/' + row.darts.doubleAttempts),
        list('Schnellstes Leg (Darts)', 'bestLeg', null, count, true))
    ] : [];
    return { matchRows, dartRows };
  }

  function playerMetrics(row) {
    const { darts } = row;
    return darts ? {
      ...row, dartAverage: darts.average, firstNineAverage: darts.firstNineAverage,
      highestCheckout: darts.highestCheckout || null, checkoutRate: darts.checkoutRate,
      bestLeg: darts.bestLeg, maximums: darts.bands[0] || null
    } : row;
  }

  function playerStatistics(row, showDartStats) {
    const player = playerMetrics(row);
    function metric(title, key, detail, format = count) {
      const value = player.played ? player[key] : null;
      const rate = key.endsWith('Rate');
      const block = widget(title, statValue('div', value == null ? null : rate ? percent(value) : format(value), 'stat-main'));
      if (value != null && detail) block.append(element('div', detail(player), 'stat-meta-line'));
      if (value != null && rate) block.append(bar(value));
      return block;
    }

    const breakRate = row.legsWithThrowData ? row.darts.legsAgainstThrow / row.legsWithThrowData : null;
    const breakWidget = widget('Legs gegen den Anwurf',
      statValue('div', percent(breakRate), 'stat-main'));
    if (breakRate != null) {
      breakWidget.append(element('div', row.darts.legsAgainstThrow + '/' + row.legsWithThrowData, 'stat-meta-line'), bar(breakRate));
    }
    const { matchRows, dartRows } = highlightRows(metric, showDartStats);
    const root = element('div', undefined, 'stats player-statistics');
    if (row.played) root.append(recentForm(row));
    root.append(section('Spiel- und Legbilanz', ...matchRows));
    if (showDartStats) root.append(section('Wurfstatistik', dartOverview(row.darts, breakWidget), ...dartRows));
    return root;
  }

  function careerProfile(row) {
    const places = row.history.map(entry => entry.rank);
    const history = element('div', undefined, 'stat-history');
    for (const { event, rank } of row.history) {
      const button = playerButton(event, row.name);
      button.className = 'secondary-button';
      button.textContent = event.title + ' · Platz ' + rank;
      history.append(button);
    }
    const record = facts('Turnierbilanz', [
      ['Teilnahmen', places.length], ['Titel', row.titles],
      ['Halbfinalteilnahmen', row.semifinals], ['Finalteilnahmen', row.finals],
      ['Podestplätze', row.podiums], ['Bester Platz', Math.min(...places)],
      ['Ø Platz', decimal(places.reduce((sum, n) => sum + n, 0) / places.length)]
    ]);
    showProfile(row.name, 'Ewige Tabelle · Platz ' + row.rank, ...profileViews('career-profile',
      [record, playerStatistics(row, true), widget('Saisonprofile', history)],
      row.history.map(({ event }) => matchHistory(event, row.name, event.title))));
  }

  function page(event, seasons, mode) {
    const root = element('div', undefined, 'stats');
    const allTime = mode === 'all-time';
    const showDartStats = allTime || event.dartOut === 'double';
    const stats = allTime ? allTimeStats(seasons) : tournamentStats(event);
    const darts = stats.dartMatches ? combineDartStats(stats.players.map(row => row.darts)) : undefined;
    const { matchRows, dartRows } = highlightRows(rankedHighlights(event, stats.players.map(playerMetrics)), showDartStats);
    root.append(overview(stats), section('Spiel- und Legbilanz', ...matchRows));
    if (showDartStats) root.append(section('Wurfstatistik', dartOverview(darts,
      widget('Legs gegen den Anwurf', breakRanking(event, stats.players))), ...dartRows));
    if (allTime) {
      root.append(section('Ewige Tabelle',
        table(event, 'Ewige Tabelle', stats.players, { careerProfile }),
        stats.players.length
          ? element('p', 'Alle abgeschlossenen Ausgaben · Titel, Finalteilnahmen, Podestplätze, Siege und Legdifferenz', 'sh-meta table-note')
          : missingValue()));
    }
    return root;
  }
  return { page, profile, profileParts };
}
