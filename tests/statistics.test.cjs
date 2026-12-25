const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = ['seasons', 'ranking', 'statistics'].map(file =>
  readFileSync(require.resolve('../js/' + file + '.js'), 'utf8')).join('\n');
const { archive, upcoming, tournamentStats, leaders, topThree, allTimeRows, sortedRows } = runInNewContext(
  source + '\n({ archive, upcoming, tournamentStats, leaders, topThree, allTimeRows, sortedRows })'
);

test('WM 2026 zählt Partien und Legs jeweils einmal, unabhängig vom Anwurf oder der Spielerseite', () => {
  const { played, legs, deciders, scores, players } = tournamentStats(archive);
  assert.deepEqual([played, legs, deciders], [25, 68, 12]);
  assert.deepEqual(Object.fromEntries(scores), { '2:0': 11, '2:1': 11, '3:1': 2, '3:2': 1 });
  assert.equal(players.reduce((sum, row) => sum + row.won, 0), legs);
  assert.equal(players.reduce((sum, row) => sum + row.closeWins, 0), deciders);
  assert.deepEqual(Array.from(allTimeRows([archive, upcoming]), row => row.semifinals), [1,1,1,1,0,0,0]);
});

test('Plätze stammen vom Spielzettel, Form und Siegesserien folgen der Spielnummer', () => {
  const { players } = tournamentStats(archive);
  const [champion, runnerUp] = players;
  assert.equal(champion.name, 'Niggl');
  assert.equal(champion.rank, 1);
  assert.deepEqual([champion.winRate, champion.legRate, champion.diff], [0.75, 2/3, 8]);
  assert.equal(champion.form.join(''), 'NSNSS');
  assert.equal(runnerUp.longest, 4);
  assert.equal(runnerUp.closeWins, 4);
  assert.deepEqual(Array.from(leaders(players, 'shutouts').slice(0, 3), row => [row.name, row.position]),
    [['Ele', 1], ['Jona', 1], ['Jonas', 3]]);
  assert.deepEqual(Array.from(leaders(players, 'closeRate').slice(0, 2), row => [row.name, row.position, row.close]),
    [['Nick', 1, 4], ['Sarhani', 1, 2]]);
  assert.deepEqual(players.map(row => row.name), archive.finalOrder);
});

test('Offene Partien, fehlende Quoten und Platzhalter erzeugen keine Rekorde', () => {
  const plan = tournamentStats(upcoming);
  assert.equal(plan.played, 0);
  assert.equal(leaders(plan.players, 'wins').length, 0);
  const event = { ...upcoming, results: { 1: [2,0], 2: [1,1], 13: [2,1] } };
  const partial = tournamentStats(event);
  assert.equal(partial.played, 1);
  assert.equal(partial.players[0].shutouts, 1);
  assert.equal(partial.players[0].closeRate, null);
  assert.equal(leaders(partial.players, 'closeRate').length, 0);
  assert.equal(leaders(partial.players, 'wins').length, 2);
  assert.equal(allTimeRows([event]).length, 0);
});

test('Ewige Tabelle fasst nur abgeschlossene Ausgaben zusammen und vergibt geteilte Ränge', () => {
  const event = (a, b) => ({
    finalOrder: [a, b],
    rounds: [{ phase: 'final', winsNeeded: 2, matches: [[a, b, 2, 1]] }]
  });
  const rows = allTimeRows([upcoming, event('A', 'B'), event('B', 'A'), event('C', 'D')]);
  assert.equal(rows[0].semifinals, 0);
  assert.deepEqual(Array.from(rows, r => [r.name, r.rank, r.titles, r.finals, r.podiums, r.history.length]),
    [['A',1,1,2,2,2], ['B',1,1,2,2,2], ['C',3,1,1,1,1], ['D',4,0,1,1,1]]);
  assert.deepEqual([rows[0].played, rows[0].wins, rows[0].won, rows[0].lost, rows[0].diff], [2,1,3,3,0]);
});

test('Top 3 enthalten alle geteilten dritten Plätze, aber keine weiteren Ränge', () => {
  const { players } = tournamentStats(archive);
  const names = key => Array.from(topThree(players, key), ([rank, rows]) =>
    [rank, Array.from(rows, row => row.name)]);
  assert.deepEqual(names('won'), [[1, ['Niggl']], [2, ['Ele']], [3, ['Jona', 'Nick']]]);
  assert.deepEqual(names('closeRate'), [[1, ['Nick', 'Sarhani']], [3, ['Ele', 'Niggl']]]);
  assert.equal(topThree(tournamentStats(upcoming).players, 'wins').size, 0);
});

test('Sortieren der ewigen Tabelle erhält die regulären Plätze und verwendet Zahlenwerte', () => {
  const rows = allTimeRows([upcoming, archive]);
  const order = key => Array.from(sortedRows(rows, key, 'rank'), row => row.name);
  assert.deepEqual(order('name'), ['Ele', 'Felix', 'Jona', 'Jonas', 'Nick', 'Niggl', 'Sarhani']);
  assert.deepEqual(order('legs'), ['Niggl', 'Ele', 'Jona', 'Nick', 'Jonas', 'Sarhani', 'Felix']);
  assert.deepEqual(order('winRate'), ['Niggl', 'Nick', 'Ele', 'Jona', 'Jonas', 'Sarhani', 'Felix']);
  assert.equal(sortedRows(rows, 'diff', 'rank')[1].regularRank, 3);
  assert.deepEqual(order('rank'), [...archive.finalOrder]);
  assert.deepEqual(Array.from(rows, row => row.name), [...archive.finalOrder]);
});
