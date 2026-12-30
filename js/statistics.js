// Die Spielnummer bestimmt die Reihenfolge, auch wenn im Spielplan das Finale oben steht.
function tournamentStats(event) {
  const rounds = scheduleFor(event);
  const games = matchesInOrder(rounds).filter(isPlayed);
  const order = finalOrderFor(event, rounds);
  const names = order ?? rounds.flatMap(round => round.names ?? []);
  const semifinalists = new Set(rounds.filter(round => round.phase === 'semifinal')
    .flatMap(round => round.matches.filter(isPlayed).flatMap(match => match.pairing.slice(0, 2))));
  // Offene Zuordnungen wie „Sieger HF 1“ sind keine Spieler.
  const pairings = games.map(game => game.pairing).filter(([a, b]) => names.includes(a) && names.includes(b));
  const totals = playerTotals(names, pairings, false);
  const scores = new Map();
  const measuredGames = games.flatMap(match => {
    const stats = match.dart ? [0, 1].map(side => dartStats(match.dart.state.legs, side))
      : match.fixture?.statistics?.match;
    return stats ? [{ match, stats }] : [];
  });
  const legsWithThrowData = measuredGames.reduce((total, { match, stats }) =>
    stats.some(side => side?.legsAgainstThrow != null) ? total + match.pairing[2] + match.pairing[3] : total, 0);
  let legs = 0;
  let deciders = 0;
  for (const { pairing: [, , a, b] } of games) {
    legs += a + b;
    if (Math.abs(a - b) === 1) deciders++;
    const score = Math.max(a, b) + ':' + Math.min(a, b);
    scores.set(score, (scores.get(score) ?? 0) + 1);
  }

  const players = totals.map((row, i) => {
    const form = [];
    let streak = 0, longest = 0, shutouts = 0, close = 0, closeWins = 0;
    for (const [a, b, x, y] of pairings) {
      if (row.name !== a && row.name !== b) continue;
      const win = row.name === a ? x > y : y > x;
      form.push(win ? 'S' : 'N');
      streak = win ? streak + 1 : 0;
      longest = Math.max(longest, streak);
      if (win && Math.min(x, y) === 0) shutouts++;
      if (Math.abs(x - y) === 1) {
        close++;
        if (win) closeWins++;
      }
    }
    const rank = order ? i + 1 : null;
    const parts = [];
    let legsWithThrowData = 0;
    for (const { match, stats } of measuredGames) {
      const [a, b, x, y] = match.pairing;
      const side = a === row.name ? stats[0] : b === row.name ? stats[1] : null;
      if (!side) continue;
      parts.push(side);
      if (side.legsAgainstThrow != null) legsWithThrowData += x + y;
    }
    return {
      ...row, rank, legsWithThrowData,
      ...(parts.length ? { darts: combineDartStats(parts), dartMatches: parts.length } : {}),
      semifinal: semifinalists.has(row.name),
      form: form.slice(-5), longest, shutouts, close, closeWins,
      ...rates(row, close, closeWins)
    };
  });
  return { players, played: games.length, legs, deciders, scores, dartMatches: measuredGames.length, legsWithThrowData };
}

function rates(row, close, closeWins) {
  return {
    winRate: row.played ? row.wins / row.played : null,
    legRate: row.played ? row.won / (row.won + row.lost) : null,
    closeRate: close ? closeWins / close : null
  };
}

function leaders(players, key, ascending = false) {
  const sorted = players.filter(row => row.played && row[key] != null)
    .sort((a, b) => (ascending ? a[key] - b[key] : b[key] - a[key]) || a.name.localeCompare(b.name, 'de'));
  let rank = 1;
  return sorted.map((row, i) => {
    if (i && sorted[i - 1][key] !== row[key]) rank = i + 1;
    return { ...row, position: rank };
  });
}

function rankGroups(players, key, ascending = false) {
  const places = new Map();
  for (const row of leaders(players, key, ascending)) {
    if (!places.has(row.position)) places.set(row.position, []);
    places.get(row.position).push(row);
  }
  return places;
}

function allTimeStats(events) {
  const scores = new Map();
  let played = 0, legs = 0, deciders = 0, dartMatches = 0, legsWithThrowData = 0;
  const careers = new Map();
  const chronological = [...events].sort((a, b) => (a.id ?? '').localeCompare(b.id ?? ''));
  for (const event of chronological) {
    if (event.dartPreview) continue;
    const stats = tournamentStats(event);
    if (!event.dartOnline && !event.finalOrder && stats.players.every(row => /^Spieler \d+$/.test(row.name))) continue;
    played += stats.played;
    legs += stats.legs;
    deciders += stats.deciders;
    dartMatches += stats.dartMatches;
    legsWithThrowData += stats.legsWithThrowData;
    for (const [score, count] of stats.scores) scores.set(score, (scores.get(score) ?? 0) + count);
    for (const row of stats.players) {
      if (!row.rank && !row.played) continue;
      const career = careers.get(row.name) ?? {
        name: row.name, titles: 0, finals: 0, semifinals: 0, podiums: 0, played: 0, wins: 0,
        won: 0, lost: 0, diff: 0, close: 0, closeWins: 0, shutouts: 0, longest: 0,
        legsWithThrowData: 0, history: [], form: []
      };
      if (row.rank === 1) career.titles++;
      if (row.rank && row.rank <= 2) career.finals++;
      if (row.semifinal) career.semifinals++;
      if (row.rank && row.rank <= 3) career.podiums++;
      for (const key of ['played', 'wins', 'won', 'lost', 'diff', 'close', 'closeWins', 'shutouts', 'legsWithThrowData']) {
        career[key] += row[key];
      }
      career.longest = Math.max(career.longest, row.longest);
      career.form = [...career.form, ...row.form].slice(-5);
      if (row.darts) {
        career.darts = combineDartStats([career.darts, row.darts]);
        career.dartMatches = (career.dartMatches ?? 0) + row.dartMatches;
      }
      career.history.unshift({ event, rank: row.rank });
      careers.set(row.name, career);
    }
  }
  const compare = (a, b) => b.titles - a.titles || b.finals - a.finals || b.podiums - a.podiums
    || b.wins - a.wins || b.diff - a.diff;
  const rows = [...careers.values()].sort((a, b) => compare(a, b) || a.name.localeCompare(b.name, 'de'));
  let rank = 1;
  const players = rows.map((row, i) => {
    if (i && compare(rows[i - 1], row)) rank = i + 1;
    return { ...row, rank, entries: row.history.length, ...rates(row, row.close, row.closeWins) };
  });
  return { players, played, legs, deciders, scores, dartMatches, legsWithThrowData };
}
