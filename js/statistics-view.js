function statisticsView({ element, section, widget, playerButton, participant, showProfile, table, matchStatisticsButton }) {
  const percent = value => value == null ? '—' : value.toLocaleString('de-DE', {
    style: 'percent', maximumFractionDigits: 1
  });
  const decimal = value => value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
  const signed = value => value > 0 ? '+' + value : String(value);
  const count = value => value == null ? '—' : value.toLocaleString('de-DE');
  const missingValue = () => element('span', '—', 'hint');

  function factList(items) {
    const list = element('dl', undefined, 'player-profile-stats');
    for (const [label, value] of items) {
      const pair = element('div', undefined, 'player-profile-stat stat-split-row');
      pair.append(element('dt', label, 'hint'), element('dd', value, 'player-profile-stat-value'));
      list.append(pair);
    }
    return list;
  }

  function facts(title, items, ...extra) {
    return widget(title, factList(items), ...extra);
  }

  function balance(row) {
    const matches = [
      ['Partien', row.played], ['Siege', row.wins], ['Niederlagen', row.played - row.wins],
      ['Siegquote', percent(row.winRate)]
    ];
    const legs = [
      ['Legs', row.won + ':' + row.lost], ['Legdifferenz', signed(row.diff)],
      ['Leggewinnquote', percent(row.won + row.lost ? row.won / (row.won + row.lost) : null)]
    ];
    matches.push(['Siege zu null', row.shutouts], ['Längste Siegesserie', row.longest]);
    legs.push(['Entscheidungslegs', row.close ? row.closeWins + '/' + row.close + ' · ' + percent(row.closeRate) : '—']);
    return [facts('Spielbilanz', matches), facts('Legbilanz', legs)];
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

  function matchHistory(event, name) {
    const list = element('div', undefined, 'player-profile-match-list');
    for (const match of matchesInOrder(displayRounds(event))) {
      const [a, b, x, y] = match.pairing;
      if (name !== a && name !== b) continue;
      const [opponent, won, lost] = name === a ? [b, x, y] : [a, y, x];
      const played = isPlayed(match);
      const entry = element('article', undefined, 'player-profile-match');
      const score = played ? matchStatisticsButton(event, match, won + ':' + lost, 'player-profile-match-score')
        : element('span', '—', 'player-profile-match-score');
      entry.append(played ? formChip(won > lost ? 'S' : 'N') : element('span', 'vs.', 'hint'),
        participant(event, opponent), element('span', matchLabel(match), 'player-profile-match-date'), score);
      if (score.matches('button')) {
        entry.classList.add('has-dart-statistics');
        entry.onclick = e => { if (!e.target.closest('button')) score.click(); };
      }
      list.append(entry);
    }
    return widget('Spielverlauf', list);
  }

  function profileParts(event, row) {
    const parts = row.played ? [recentForm(row), ...balance(row)] : [];
    if (row.played && event.dartOut === 'double') parts.push(dartOverview(row.darts));
    return [...parts, matchHistory(event, row.name)];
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

  function dartOverview(darts) {
    const distribution = element('details', undefined, 'dart-stats-distribution');
    distribution.append(element('summary', 'Aufnahmeverteilung', 'secondary-button--dropdown'), factList(
      ['180', '160–179', '140–159', '100–139', '60–99', '1–59', '0'].map((label, i) => [label, count(darts?.bands[i])])
    ));
    const grid = statsRow(
      facts('Scoring', [
        ['3-Dart-Average', formatDartAverage(darts?.average)],
        ['First Nine Average', formatDartAverage(darts?.firstNineAverage)],
        ['Höchste Aufnahme', count(darts?.highScore)],
        ['180er', count(darts?.bands[0])],
        ['Aufnahmen 140+', count(darts?.scores140)],
        ['Aufnahmen 100+', count(darts?.scores100)],
        ['Aufnahmen bis 26', count(darts?.scores26OrLess)]
      ], distribution),
      facts('Finishing', [
        ['Höchstes Checkout', count(darts?.highestCheckout || null)],
        ['Ø Checkout-Punkte', formatDartAverage(darts?.checkoutAverage)],
        ['Checkout-Quote', darts ? formatDartCheckoutRate(darts) : '—'],
        ['Checkouts', count(darts?.checkouts)],
        ['Doppelversuche', count(darts?.missingDoubleAttempts ? null : darts?.doubleAttempts)],
        ['Schnellstes Leg (Darts)', count(darts?.bestLeg)]
      ])
    );
    grid.classList.add('dart-statistics-grid');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Wurfstatistik');
    return grid;
  }

  function overview({ played, legs, deciders, scores }) {
    const legsPerMatch = widget('Legs pro Partie',
      element('div', played ? decimal(legs / played) : '—', 'stat-main'));
    const decidingLegs = widget('Entscheidungslegs',
      element('div', percent(played ? deciders / played : null), 'stat-main'));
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

  function breaksWidget(event, { players, breakMatches }, allTime) {
    const rows = players.filter(row => row.played).map(row => {
      const total = row.won + row.lost;
      const breaks = row.legsWithThrowData ? row.darts.legsAgainstThrow : null;
      return { ...row, total, breaks, breakRate: row.legsWithThrowData === total ? breaks / total : null };
    });
    const ranking = element('ol', undefined, 'mini-rank-list');
    const unranked = rows.filter(row => row.breakRate == null).sort((a, b) => a.name.localeCompare(b.name, 'de'));
    for (const row of [...leaders(rows, 'breakRate'), ...unranked]) {
      const item = element('li', undefined, 'mini-rank-row');
      const names = element('div', undefined, 'mini-rank-name');
      const entry = element('span');
      entry.append(rankedPlayer(event, row), element('small', count(row.breaks) + '/' + count(row.total), 'hint'));
      names.append(entry);
      item.append(element('span', row.position ?? '—', 'rank-position'), names,
        element('span', percent(row.breakRate), 'rank-score'));
      if (row.breakRate != null) item.append(bar(row.breakRate));
      ranking.append(item);
    }

    const matches = element('ul', undefined, 'mini-rank-list');
    for (const { event: matchEvent, match, breaks } of breakMatches) {
      const [a, b, x, y] = match.pairing;
      const label = (allTime ? matchEvent.title + ' · ' : '') + matchLabel(match);
      const tally = [a, b].flatMap((name, i) => breaks[i] > 0 ? [name + ' ' + count(breaks[i])] : []);
      const item = element('li', undefined, 'player-profile-stat stat-split-row');
      const details = element('div');
      details.append(element('div', label, 'player-profile-match-date'), element('div', a + ' – ' + b),
        element('div', tally.join(' · '), 'hint'));
      item.append(details, matchStatisticsButton(matchEvent, match, x + ':' + y, 'player-profile-match-score'));
      matches.append(item);
    }

    const block = widget('Legs gegen den Anwurf',
      element('p', 'Gewonnen gegen den Anwurf / gespielte Legs', 'hint'),
      rows.length ? ranking : missingValue());
    if (rows.some(row => row.legsWithThrowData && row.legsWithThrowData < row.total)) {
      block.append(element('p', 'Legs gegen den Anwurf zählen aus Partien mit Wurfdaten.', 'hint'));
    }
    block.append(element('h4', 'Partien mit Legs gegen den Anwurf'), breakMatches.length ? matches : missingValue());
    return block;
  }

  function highlights(event, players, showDartStats) {
    function list(title, key, detail, format = value => value, ascending = false) {
      const places = topThree(players, key, ascending);
      if (!places.size) return widget(title, missingValue());
      const ranking = element('ol', undefined, 'mini-rank-list');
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
        ranking.append(item);
      }
      return widget(title, ranking);
    }

    const rows = [
      statsRow(
        list('Siege', 'wins'),
        list('Siegquote', 'winRate', row => row.wins + '/' + row.played),
        list('Längste Siegesserie', 'longest')),
      statsRow(
        list('Gewonnene Legs', 'won'),
        list('Leggewinnquote', 'legRate', row => row.won + '/' + (row.won + row.lost)),
        list('Legdifferenz', 'diff')),
      statsRow(
        list('Gewonnene Entscheidungslegs', 'closeWins'),
        list('Quote im Entscheidungsleg', 'closeRate', row => row.closeWins + '/' + row.close),
        list('Siege zu null', 'shutouts'))
    ];
    if (showDartStats) rows.push(
      statsRow(
        list('3-Dart-Average', 'dartAverage', null, formatDartAverage),
        list('First Nine Average', 'firstNineAverage', null, formatDartAverage),
        list('Höchstes Checkout', 'highestCheckout')),
      statsRow(
        list('Checkout-Quote', 'checkoutRate', row => row.darts.checkouts + '/' + row.darts.doubleAttempts),
        list('Schnellstes Leg (Darts)', 'bestLeg', null, count, true),
        list('180er', 'maximums'))
    );
    return rows;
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
    showProfile(row.name, 'Ewige Tabelle · Platz ' + row.rank,
      facts('Turnierbilanz', [
        ['Teilnahmen', places.length], ['Titel', row.titles],
        ['Halbfinalteilnahmen', row.semifinals], ['Finalteilnahmen', row.finals],
        ['Podestplätze', row.podiums], ['Bester Platz', Math.min(...places)],
        ['Ø Platz', decimal(places.reduce((sum, n) => sum + n, 0) / places.length)]
      ]), recentForm(row), ...balance(row), dartOverview(row.darts), widget('Saisonprofile', history));
  }

  function page(event, seasons, mode) {
    const root = element('div', undefined, 'stats');
    const allTime = mode === 'all-time';
    const showDartStats = allTime || event.dartOut === 'double';
    const stats = allTime ? allTimeStats(seasons) : tournamentStats(event);
    const darts = stats.dartMatches ? combineDartStats(stats.players.map(row => row.darts)) : undefined;
    const players = stats.players.map(row => row.darts ? {
      ...row, dartAverage: row.darts.average, firstNineAverage: row.darts.firstNineAverage,
      highestCheckout: row.darts.highestCheckout || null, checkoutRate: row.darts.checkoutRate,
      bestLeg: row.darts.bestLeg, maximums: row.darts.bands[0] || null
    } : row);
    root.append(overview(stats));
    if (showDartStats) root.append(dartOverview(darts), breaksWidget(event, stats, allTime));
    root.append(...highlights(event, players, showDartStats));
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
