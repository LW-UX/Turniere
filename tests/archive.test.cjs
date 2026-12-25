const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const source = readFileSync(require.resolve('../js/seasons.js'), 'utf8');
const { preliminaryOrder, finalOrder, rounds } = runInNewContext(source + '\narchive');

test('Jede Vorrundenpaarung kommt einmal vor und jede Partie endet beim Gewinnziel', () => {
  assert.equal(new Set(preliminaryOrder).size, 7);
  const pairs = new Set();
  for (const round of rounds) {
    for (const [a, b, x, y] of round.matches) {
      assert.ok(a !== b && preliminaryOrder.includes(a) && preliminaryOrder.includes(b));
      assert.ok(x !== y && [x, y].every(n => Number.isInteger(n) && n >= 0));
      assert.equal(Math.max(x, y), round.winsNeeded);
      if (round === rounds[0]) pairs.add([a, b].sort().join('/'));
    }
  }
  assert.equal(pairs.size, 21);
  assert.equal(rounds[0].matches.length, 21);
  assert.equal(rounds.flatMap(r => r.matches).reduce((sum, [, , x, y]) => sum + x + y, 0), 68);
});

test('Halbfinals, Platzierungsspiel und Finale stimmen mit den beiden Ranglisten überein', () => {
  const [, semi, bronze, final] = rounds;
  const outcome = ([a, b, x, y]) => x > y ? [a, b] : [b, a];
  const semifinalists = semi.matches.flatMap(m => m.slice(0, 2));
  assert.deepEqual(new Set(semifinalists), new Set(preliminaryOrder.slice(0, 4)));
  const [first, second] = semi.matches.map(outcome);
  for (const [index, round] of [final, bronze].entries()) {
    assert.deepEqual(new Set(round.matches[0].slice(0, 2)), new Set([first[index], second[index]]));
  }
  assert.deepEqual([...finalOrder], [...outcome(final.matches[0]), ...outcome(bronze.matches[0]), ...preliminaryOrder.slice(4)]);
});

test('Partienummern bleiben über Gruppen, Finalrunde und gefilterte Ansichten hinweg eindeutig', () => {
  const { previous, planned } = runInNewContext(source + '\n({ previous: scheduleFor(archive), planned: scheduleFor(upcoming) })');
  for (const [rounds, count] of [[previous, 25], [planned, 18]]) {
    const matches = Array.from(rounds).flatMap(round => round.matches);
    assert.deepEqual(matches.map(match => match.number).sort((a,b) => a-b), Array.from({ length: count }, (_, i) => i + 1));
  }
  for (const group of planned.slice(0, 2)) {
    assert.equal(new Set(group.matches.map(match => match.pairing.slice().sort().join('/'))).size, 6);
    for (const name of group.names) {
      const appearances = group.matches.filter(match => match.pairing.includes(name));
      assert.equal(appearances.length, 3);
    }
  }
  assert.equal(previous.at(-1).matches[0].number, 25);
  assert.equal(planned.at(-1).matches.at(-1).number, 18);
});

test('Die jeweils aktive Phase steht erst nach dem letzten Ergebnis der vorherigen Phase oben', () => {
  const { displayRounds, upcoming, archive, matchLabel } = runInNewContext(source + '\n({displayRounds, upcoming, archive, matchLabel})');
  const results = {};
  const plan = { ...upcoming, results };
  const phases = () => Array.from(displayRounds(plan), r => r.phase);
  const groupFirst = ['group', 'group', 'semifinal', 'placement', 'final'];
  assert.deepEqual(phases(), groupFirst);
  for (let n = 1; n <= 11; n++) results[n] = [2, 0];
  assert.deepEqual(phases(), groupFirst);
  results[12] = [0, 1];
  assert.deepEqual(phases(), groupFirst);
  results[12] = [0, 2];
  results[13] = [3, 0];
  results[14] = [0, 2];
  assert.deepEqual(phases(), ['semifinal', 'placement', 'final', 'group', 'group']);
  results[14] = [0, 3];
  assert.deepEqual(phases(), ['final', 'placement', 'semifinal', 'group', 'group']);
  assert.equal(displayRounds(archive)[0].phase, 'final');
  const matches = displayRounds(plan).flatMap(r => r.matches);
  const label = number => matchLabel(matches.find(m => m.number === number));
  assert.equal(label(1), 'Partie 1');
  assert.equal(label(2), 'Partie 2');
  assert.deepEqual([13,14,15,16,17,18].map(label),
    ['Halbfinale 1', 'Halbfinale 2', 'Spiel um Platz 7', 'Spiel um Platz 5', 'Spiel um Platz 3', 'Finale']);
  delete results[2];
  assert.deepEqual(phases(), groupFirst);
});

test('Spielplan wechselt zwischen A und B und setzt jeden Spieler einmal pro Durchgang ein', () => {
  const games = runInNewContext(source + '\nmatchesInOrder(scheduleFor(upcoming)).filter(match => match.group)');
  assert.equal(games.length, 12);
  games.forEach((game, i) => {
    assert.equal(game.number, i + 1);
    assert.equal(game.group, i % 2 ? 'B' : 'A');
  });
  for (let i = 0; i < 12; i += 4) {
    assert.equal(new Set(games.slice(i, i + 4).flatMap(game => game.pairing)).size, 8);
  }
});

test('Gruppenwertung mit geteilten Plätzen, Legdifferenz, gewonnenen Legs und unvollständigen Partien', () => {
  const ranking = readFileSync(require.resolve('../js/ranking.js'), 'utf8');
  const { groupStandings, sortedRows } = runInNewContext(source + ranking + '\n({groupStandings, sortedRows})');
  const names = ['A','B','C','D'];
  const group = (...games) => Array.from(groupStandings({names,
    matches:games.map(pairing => ({pairing, winsNeeded:2}))}));
  assert.deepEqual(group().map(r => r.rank),[1,1,1,1]);
  const rows = group(['A','B',2,0],['C','D',2,0],['A','C',1,0]);
  assert.deepEqual(rows.map(r => [r.points,r.rank]),[[3,1],[3,1],[0,3],[0,3]]);
  const close = group(['A','B',2,1]);
  assert.deepEqual(close.map(r=>r.points),[2,1,0,0]);
  const tied = [{points:4,diff:1,won:4},{points:4,diff:2,won:3},{points:4,diff:1,won:5}];
  assert.deepEqual(Array.from(sortedRows(tied,'points','points'),r=>r.won),[3,5,4]);
});

test('Startseite folgt der Spielnummer auch beim Wechsel der Turnierphase', () => {
  const { matchWindow, displayRounds, upcoming } = runInNewContext(source + '\n({matchWindow, displayRounds, upcoming})');
  const results = {};
  const view = () => matchWindow(displayRounds({ ...upcoming, results }));
  const numbers = () => Array.from(view(), slot => slot.match.number);
  assert.deepEqual(numbers(), [1, 2, 3]);
  assert.equal(view()[0].title, 'Zum Auftakt');
  for (let n = 1; n <= 18; n++) {
    results[n] = [n === 13 || n === 14 || n === 18 ? 3 : 2, 0];
    assert.deepEqual(numbers(), [n, n + 1, n + 2, n + 3].filter(number => number <= 18));
    assert.deepEqual(Array.from(view().filter(slot => slot.current), slot => slot.match.number), n < 18 ? [n + 1] : []);
  }
});
