// Die Spielnummer bestimmt die Reihenfolge, auch wenn im Spielplan das Finale oben steht.
function tournamentStats(event) {
  const rounds = scheduleFor(event);
  const games = matchesInOrder(rounds).filter(isPlayed);
  const names = event.finalOrder ?? rounds.flatMap(round => round.names ?? []);
  const semifinalists = new Set(rounds.filter(round => round.phase === 'semifinal')
    .flatMap(round => round.matches.filter(isPlayed).flatMap(match => match.pairing.slice(0, 2))));
  // Offene Zuordnungen wie „Sieger HF 1“ sind keine Spieler.
  const pairings = games.map(game => game.pairing).filter(([a, b]) => names.includes(a) && names.includes(b));
  const totals = playerTotals(names, pairings, false);
  const scores = new Map();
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
    const rank = event.finalOrder ? i + 1 : null;
    return {
      ...row, rank,
      semifinal: semifinalists.has(row.name),
      form: form.slice(-5), longest, shutouts, close, closeWins,
      winRate: row.played ? row.wins / row.played : null,
      legRate: row.played ? row.won / (row.won + row.lost) : null,
      closeRate: close ? closeWins / close : null
    };
  });
  return { players, played: games.length, legs, deciders, scores };
}

function leaders(players, key) {
  const sorted = players.filter(row => row.played && row[key] != null)
    .sort((a, b) => b[key] - a[key] || a.name.localeCompare(b.name, 'de'));
  let rank = 1;
  return sorted.map((row, i) => {
    if (i && sorted[i - 1][key] !== row[key]) rank = i + 1;
    return { ...row, position: rank };
  });
}

function topThree(players, key) {
  const places = new Map();
  for (const row of leaders(players, key)) {
    if (row.position > 3) break;
    if (!places.has(row.position)) places.set(row.position, []);
    places.get(row.position).push(row);
  }
  return places;
}

function allTimeRows(events) {
  const careers = new Map();
  for (const event of events) {
    if (!event.finalOrder) continue;
    for (const row of tournamentStats(event).players) {
      const career = careers.get(row.name) ?? {
        name: row.name, titles: 0, finals: 0, semifinals: 0, podiums: 0, played: 0, wins: 0,
        won: 0, lost: 0, diff: 0, history: []
      };
      if (row.rank === 1) career.titles++;
      if (row.rank <= 2) career.finals++;
      if (row.semifinal) career.semifinals++;
      if (row.rank <= 3) career.podiums++;
      for (const key of ['played', 'wins', 'won', 'lost', 'diff']) career[key] += row[key];
      career.history.push({ event, rank: row.rank });
      careers.set(row.name, career);
    }
  }
  const compare = (a, b) => b.titles - a.titles || b.finals - a.finals || b.podiums - a.podiums
    || b.wins - a.wins || b.diff - a.diff;
  const rows = [...careers.values()].sort((a, b) => compare(a, b) || a.name.localeCompare(b.name, 'de'));
  let rank = 1;
  return rows.map((row, i) => {
    if (i && compare(rows[i - 1], row)) rank = i + 1;
    return { ...row, rank, entries: row.history.length, winRate: row.played ? row.wins / row.played : null };
  });
}
