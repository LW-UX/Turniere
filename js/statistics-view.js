function statisticsView({
  element, section, widget, playerButton, participant, showProfile, showVisitDistribution, table, matchStatisticsButton, profileSeasons
}) {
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

  function matchHistory(event, name) {
    const list = element('div', undefined, 'player-profile-match-list');
    for (const match of matchesInOrder(displayRounds(event))) {
      const [a, b, x, y] = match.pairing;
      if (name !== a && name !== b) continue;
      const [opponent, won, lost] = name === a ? [b, x, y] : [a, y, x];
      const played = isPlayed(match);
      const entry = element('article', undefined, 'player-profile-match');
      const score = played ? matchStatisticsButton(event, match, won + ':' + lost, 'player-profile-match-score')
        : statValue('span', null, 'player-profile-match-score');
      const rival = element('div', undefined, 'profile-opponent');
      rival.append(participant(event, opponent), element('span', matchLabel(match), 'player-profile-match-date'));
      entry.append(played ? formChip(won > lost ? 'S' : 'N') : element('span', 'vs.', 'form-chip form-upcoming'),
        rival, score);
      if (score.matches('button')) {
        entry.classList.add('has-dart-statistics');
        entry.onclick = e => { if (!e.target.closest('button')) score.click(); };
      }
      list.append(entry);
    }
    if (!list.childElementCount) list.append(element('p', 'Für diese Ausgabe sind keine Partien eingetragen.', 'hint'));
    return list;
  }

  function profile(event, name, careerRank, mode) {
    const view = profileContent(event, name, { mode, careerRank });
    showProfile(name, view.root);
  }

  function statsRow(...widgets) {
    const grid = element('div', undefined, 'stats-grid');
    grid.append(...widgets);
    return grid;
  }

  function visitCounts(darts) {
    return factList(dartVisitBands.map(([label, total]) => [label, count(total(darts))]));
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
    button.onclick = () => profile(event, row.name, row.rank);
    return button;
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

  function matchHighlights(list) {
    return [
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
  }

  function dartHighlights(list) {
    return [
      statsRow(
        list('Höchster Score', 'highScore', null, count),
        list('Höchstes Checkout', 'highestCheckout'),
        list('Schnellstes Leg (Darts)', 'bestLeg', null, count, true)),
      statsRow(
        list('3-Dart-Average', 'dartAverage', null, formatDartAverage),
        list('Checkout-Quote', 'checkoutRate', row => row.darts.checkouts + '/' + row.darts.doubleAttempts),
        list('Legs gegen den Anwurf', 'breakRate', row => count(row.darts.legsAgainstThrow) + '/' + count(row.legsWithThrowData)))
    ];
  }

  function playerMetrics(row) {
    const { darts } = row;
    return darts ? {
      ...row, dartAverage: darts.average, highScore: darts.highScore,
      highestCheckout: darts.highestCheckout || null, checkoutRate: darts.checkoutRate,
      bestLeg: darts.bestLeg,
      breakRate: row.legsWithThrowData && darts.legsAgainstThrow > 0 ? darts.legsAgainstThrow / row.legsWithThrowData : null
    } : row;
  }

  function profileRate(label, rate, wins, total) {
    const item = element('div', undefined, 'profile-rate');
    const ring = statValue('div', percent(rate), 'profile-rate-ring');
    if (rate != null) ring.style.setProperty('--share', rate * 100 + '%');
    const record = total ? count(wins) + ' von ' + count(total) : null;
    item.append(ring, element('span', label), statValue('span', record, 'hint'));
    return item;
  }

  function dartSummary(darts, legsWithThrowData, legFacts) {
    if (!darts) return element('p', 'Keine Wurfdaten für abgeschlossene Partien.', 'hint');

    function column(title, value, items) {
      return widget(title, statValue('div', value, 'stat-main'), factList(items));
    }
    const scoring = column('3-Dart-Average', average(darts.average), [
      ['First Nine Average', average(darts.firstNineAverage)],
      ['Höchste Aufnahme', count(darts.highScore)],
      ['180er', count(darts.bands[0])],
      ['Aufnahmen 100+', count(darts.scores100)],
      ['Aufnahmen bis 26', count(darts.scores26OrLess)]
    ]);
    const score = scoring.querySelector('.stat-main');
    const trigger = document.querySelector('#visit-distribution-trigger').content.firstElementChild.cloneNode(true);
    trigger.onclick = () => showVisitDistribution(visitCounts(darts));
    score.append(trigger);

    const breakRate = legsWithThrowData ? darts.legsAgainstThrow / legsWithThrowData : null;
    const grid = statsRow(
      scoring,
      column('Checkout-Quote', percent(darts.checkoutRate), [
        ['Checkouts', count(darts.checkouts)],
        ['Doppelversuche', count(darts.missingDoubleAttempts ? null : darts.doubleAttempts)],
        ['Höchstes Checkout', count(darts.highestCheckout || null)],
        ['Ø Checkout-Punkte', average(darts.checkoutAverage)],
        ['Checkouts ab 100', count(darts.checkouts100)]
      ]),
      column('Legs gegen den Anwurf', percent(breakRate), [
        ['Breaks', legsWithThrowData ? count(darts.legsAgainstThrow) : null],
        ['Legs mit Anwurfdaten', count(legsWithThrowData)],
        ['Schnellstes Leg (Darts)', count(darts.bestLeg)],
        ...legFacts
      ])
    );
    grid.classList.add('dart-summary');
    return grid;
  }

  function playerStatistics(row, history, showDartStats) {
    const rates = element('div', undefined, 'profile-rates');
    rates.append(
      profileRate('Partien', row.winRate, row.wins, row.played),
      profileRate('Legs', row.legRate, row.won, row.won + row.lost),
      profileRate('Entscheidungslegs', row.closeRate, row.closeWins, row.close)
    );
    const records = factList([
      ['Längste Siegesserie', row.played ? count(row.longest) : null],
      ['Siege zu null', row.played ? count(row.shutouts) : null],
      ['Legdifferenz', row.played ? signed(row.diff) : null]
    ]);
    const overview = element('div', undefined, 'profile-overview');
    overview.append(history, section('Siegquoten', rates, records));
    if (!showDartStats) return [overview];
    const darts = dartSummary(row.darts, row.legsWithThrowData, [
      ['Gewonnene Legs', count(row.won)],
      ['Verlorene Legs', count(row.lost)]
    ]);
    return [overview, section('Wurfstatistik', darts)];
  }

  function careerDetails(row, careerRank) {
    const places = row.history.map(entry => entry.rank).filter(rank => rank != null);
    const history = element('div', undefined, 'stat-history');
    for (const { event, rank } of row.history) {
      const button = element('button', undefined, 'secondary-button');
      button.type = 'button';
      button.onclick = () => profile(event, row.name, careerRank, event.id);
      button.textContent = rank ? event.title + ' · Platz ' + rank : event.title;
      history.append(button);
    }
    const grid = statsRow(facts('Turnierbilanz', [
      ...(careerRank ? [['Platz in der ewigen Tabelle', careerRank]] : []),
      ['Teilnahmen', row.history.length], ['Titel', row.titles],
      ['Halbfinalteilnahmen', row.semifinals], ['Finalteilnahmen', row.finals],
      ['Podestplätze', row.podiums], ['Bester Platz', places.length ? Math.min(...places) : null],
      ['Ø Platz', places.length ? decimal(places.reduce((sum, n) => sum + n, 0) / places.length) : null]
    ]), widget('Saisonprofile', history));
    grid.classList.add('dart-summary');
    return grid;
  }

  function profileContent(event, name, { mode, careerRank, emptyMessage } = {}) {
    const root = element('div', undefined, 'profile-statistics');
    const switcher = element('div', undefined, 'toggle profile-mode-toggle');
    switcher.setAttribute('role', 'group');
    switcher.setAttribute('aria-label', 'Statistikzeitraum auswählen');
    function orderedSeasons(selected) {
      return [selected, ...profileSeasons().filter(candidate => candidate.id !== selected.id)]
        .sort((a, b) => b.id.localeCompare(a.id));
    }
    const initialSeasons = orderedSeasons(event);
    mode ??= initialSeasons[0].id;
    const buttons = [
      ['all-time', element('button', 'All-Time')],
      ...initialSeasons.map(season => [season.id, element('button', season.title)])
    ];
    for (const [value, button] of buttons) {
      button.type = 'button';
      button.onclick = () => {
        if (value === mode) return;
        mode = value;
        render();
      };
      switcher.append(button);
    }
    const body = element('div', undefined, 'profile-statistics-body');
    root.append(switcher, body);
    let entries, profileKey;
    let historySeason;

    function careerHistory() {
      const block = section('Spielverlauf');
      const seasons = entries.filter(entry => entry.row);
      if (historySeason !== null && !seasons.some(({ event }) => event.id === historySeason)) {
        historySeason = seasons[0].event.id;
      }

      const panels = seasons.map(({ event: season, row }) => {
        const group = element('div', undefined, 'history-season');
        const heading = element('h3');
        const toggle = element('button', season.title, 'secondary-button--dropdown stat-ranking-toggle');
        toggle.type = 'button';
        toggle.append(element('span', row.wins + ' S · ' + row.losses + ' N', 'history-record'));
        toggle.setAttribute('aria-label', season.title + ', Siege: ' + row.wins + ', Niederlagen: ' + row.losses);
        const panel = element('div', undefined, 'stat-ranking-more');
        const clip = element('div', undefined, 'stat-ranking-clip');
        clip.append(matchHistory(season, name));
        panel.append(clip);
        heading.append(toggle);
        group.append(heading, panel);
        block.append(group);
        toggle.onclick = () => {
          historySeason = historySeason === season.id ? null : season.id;
          updatePanels();
        };
        return { id: season.id, toggle, panel };
      });

      function updatePanels() {
        for (const { id, toggle, panel } of panels) {
          const expanded = id === historySeason;
          toggle.setAttribute('aria-expanded', String(expanded));
          panel.inert = !expanded;
        }
      }
      updatePanels();
      return block;
    }

    function render() {
      for (const [value, button] of buttons) {
        button.classList.toggle('active', value === mode);
        button.setAttribute('aria-pressed', String(value === mode));
      }
      if (mode === 'all-time') {
        const row = allTimeStats(entries.map(entry => entry.event)).players
          .find(player => player.name === name);
        if (row) {
          body.replaceChildren(...playerStatistics(row, careerHistory(), true), careerDetails(row, careerRank));
          return;
        }
      }
      const current = entries.find(entry => entry.event.id === mode);
      if (!current?.row) {
        const message = mode === 'all-time' ? 'Noch keine abgeschlossenen Partien.'
          : emptyMessage?.(mode) ?? 'Für diese Ausgabe gibt es keine Spielstatistik.';
        body.replaceChildren(element('p', message, 'hint'));
        return;
      }
      const { event: season, row } = current;
      const parts = playerStatistics(row, section('Spielverlauf', matchHistory(season, name)), season.dartOut === 'double');
      if (row.rank) {
        const placement = element('p', undefined, 'profile-placement r' + row.rank);
        placement.append(element('span', row.rank + '. Platz', 'rank-position'));
        parts.unshift(placement);
      }
      body.replaceChildren(...parts);
    }

    function update(season, events = orderedSeasons(season)) {
      entries = events.map(candidate => {
        const row = tournamentStats(candidate).players.find(player => player.name === name);
        return { event: candidate, row };
      });
      const key = JSON.stringify([season.id, season.title, entries.map(({ event, row }) => [
        event.id, row, event.dartOnline?.fixtures.map(match => [match.names, match.legs])
      ])]);
      if (key === profileKey) return;
      profileKey = key;
      render();
    }

    update(event, initialSeasons);
    return { root, update };
  }

  function page(event, seasons, mode) {
    const root = element('div', undefined, 'stats');
    const allTime = mode === 'all-time';
    const showDartStats = allTime || event.dartOut === 'double';
    const stats = allTime ? allTimeStats(seasons) : tournamentStats(event);
    const darts = stats.dartMatches ? combineDartStats(stats.players.map(row => row.darts)) : undefined;
    const list = rankedHighlights(event, stats.players.map(playerMetrics));
    root.append(overview(stats), section('Spiel- und Legbilanz', ...matchHighlights(list)));
    if (showDartStats) {
      const summary = dartSummary(darts, stats.legsWithThrowData, [
        ['Partien mit Wurfdaten', count(stats.dartMatches)],
        ['Aufnahmen', count(darts?.visits)]
      ]);
      root.append(section('Wurfstatistik', summary, ...(darts ? dartHighlights(list) : [])));
    }
    if (allTime) {
      root.append(section('Ewige Tabelle',
        table(event, 'Ewige Tabelle', stats.players, { careerProfile: row => profile(event, row.name, row.rank) }),
        stats.players.length
          ? element('p', 'Alle abgeschlossenen Partien · Titel, Finalteilnahmen, Podestplätze, Siege und Legdifferenz', 'sh-meta table-note')
          : missingValue()));
    }
    return root;
  }
  return { page, profile, profileContent };
}
