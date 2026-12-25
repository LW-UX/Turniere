// Nur für die Best-of-3-Gruppenphase gelten die Punkte der PadelLiga.
function playerTotals(names, pairings, scoreGroups) {
  const rows = names.map(name => ({
    name, played: 0, wins: 0, losses: 0, points: 0, won: 0, lost: 0, diff: 0
  }));
  const byName = new Map(rows.map(row => [row.name, row]));
  for (const [a, b, x, y] of pairings) {
    for (const [name, won, lost] of [[a, x, y], [b, y, x]]) {
      const row = byName.get(name);
      row.played++;
      if (won > lost) row.wins++;
      else row.losses++;
      row.won += won;
      row.lost += lost;
      row.diff += won - lost;
      if (scoreGroups) row.points += won === 2 ? 3 - lost : won;
    }
  }
  return rows;
}

// Der Spielzettel bleibt für die historische Reihenfolge maßgeblich.
function archivedRows(order, rounds) {
  return playerTotals(order, rounds.flatMap(round => round.matches), false)
    .map((row, i) => ({ ...row, rank: i + 1 }));
}

function groupStandings(round) {
  const completed = round.matches.filter(isPlayed).map(match => match.pairing);
  const rows = playerTotals(round.names, completed, true);
  return sortedRows(rows, 'points', 'points');
}

function sortedRows(rows, key, primary) {
  const normal = primary === 'rank'
    ? (a, b) => a.rank - b.rank
    : (a, b) => b.points - a.points || b.diff - a.diff || b.won - a.won;
  function compare(a, b) {
    if (key === primary || key === 'rank') return normal(a, b);
    if (key === 'name') return a.name.localeCompare(b.name, 'de', { numeric: true });
    if (['diff', 'legs', 'winRate'].includes(key) && (!a.played || !b.played)) {
      return Number(!!b.played) - Number(!!a.played) || normal(a, b);
    }
    if (key === 'legs') return b.won - a.won || a.lost - b.lost || normal(a, b);
    return b[key] - a[key] || normal(a, b);
  }
  const sorted = [...rows].sort(compare);
  let rank = 1;
  return sorted.map((row, index) => {
    if (index && compare(sorted[index - 1], row)) rank = index + 1;
    return { ...row, regularRank: row.rank ?? rank, rank };
  });
}
