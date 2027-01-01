const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const source = ['seasons', 'ranking'].map(file =>
  readFileSync(require.resolve('../js/' + file + '.js'), 'utf8')).join('\n');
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
  for (const [rounds, count] of [[previous, 25], [planned, 22]]) {
    const matches = Array.from(rounds).flatMap(round => round.matches);
    assert.deepEqual(matches.map(match => match.number).sort((a,b) => a-b), Array.from({ length: count }, (_, i) => i + 1));
  }
  for (const [index, size] of [5, 4].entries()) {
    const group = planned[index];
    assert.equal(group.names.length, size);
    assert.equal(new Set(group.matches.map(match => match.pairing.slice().sort().join('/'))).size, size * (size - 1) / 2);
    for (const name of group.names) {
      const appearances = group.matches.filter(match => match.pairing.includes(name));
      assert.equal(appearances.length, size - 1);
    }
  }
  assert.equal(previous.at(-1).matches[0].number, 25);
  assert.equal(planned.at(-1).matches.at(-1).number, 22);
});

test('Die jeweils aktive Phase steht erst nach dem letzten Ergebnis der vorherigen Phase oben', () => {
  const { displayRounds, upcoming, archive, matchLabel } = runInNewContext(source + '\n({displayRounds, upcoming, archive, matchLabel})');
  const results = {};
  const plan = { ...upcoming, results };
  const phases = () => Array.from(displayRounds(plan), r => r.phase);
  const groupFirst = ['group', 'group', 'semifinal', 'placement', 'final'];
  assert.deepEqual(phases(), groupFirst);
  for (let n = 1; n <= 15; n++) results[n] = [2, 0];
  assert.deepEqual(phases(), groupFirst);
  results[16] = [0, 1];
  assert.deepEqual(phases(), groupFirst);
  results[16] = [0, 2];
  results[17] = [3, 0];
  results[18] = [0, 2];
  assert.deepEqual(phases(), ['semifinal', 'placement', 'final', 'group', 'group']);
  results[18] = [0, 3];
  assert.deepEqual(phases(), ['final', 'placement', 'semifinal', 'group', 'group']);
  assert.equal(displayRounds(archive)[0].phase, 'final');
  const matches = displayRounds(plan).flatMap(r => r.matches);
  const label = number => matchLabel(matches.find(m => m.number === number));
  assert.equal(label(1), 'Partie 1');
  assert.equal(label(2), 'Partie 2');
  assert.deepEqual([17,18,19,20,21,22].map(label),
    ['Halbfinale 1', 'Halbfinale 2', 'Spiel um Platz 7', 'Spiel um Platz 5', 'Spiel um Platz 3', 'Finale']);
  delete results[2];
  assert.deepEqual(phases(), groupFirst);
});

test('Zwischen zwei Gruppenspielen hat jeder mindestens zwei Partien Pause', () => {
  const games = runInNewContext(source + '\nmatchesInOrder(scheduleFor(upcoming)).filter(match => match.group)');
  assert.equal(games.length, 16);
  games.forEach((game, i) => assert.equal(game.number, i + 1));
  for (let i = 0; i <= 13; i++) {
    assert.equal(new Set(games.slice(i, i + 3).flatMap(game => game.pairing)).size, 6);
  }
});

test('Gruppenwertung mit geteilten Plätzen, Legdifferenz, gewonnenen Legs und unvollständigen Partien', () => {
  const { groupStandings, sortedRows } = runInNewContext(source + '\n({groupStandings, sortedRows})');
  const names = ['A','B','C','D'];
  const group = (...games) => Array.from(groupStandings({names,
    matches:games.map(pairing => ({pairing, winsNeeded:2}))}));
  assert.deepEqual(group().map(r => r.rank),[1,1,1,1]);
  const rows = group(['A','B',2,0],['C','D',2,0],['A','C',1,0]);
  assert.deepEqual(rows.map(r => [r.points,r.rank]),[[3,1],[3,1],[0,3],[0,3]]);
  const close = group(['A','B',2,1]);
  assert.deepEqual(close.map(r=>r.points),[3,0,0,0]);
  const wins = group(['A','B',2,1],['A','C',2,0],['D','B',0,2]);
  assert.deepEqual(wins.map(r => [r.name, r.points]), [['A',6],['B',3],['C',0],['D',0]]);
  const tied = [{points:4,diff:1,won:4},{points:4,diff:2,won:3},{points:4,diff:1,won:5}];
  assert.deepEqual(Array.from(sortedRows(tied,'points','points'),r=>r.won),[3,5,4]);
});

test('Banner folgt der Spielnummer auch beim Wechsel der Turnierphase', () => {
  const { matchWindow, displayRounds, upcoming } = runInNewContext(source + '\n({matchWindow, displayRounds, upcoming})');
  const results = {};
  const view = () => matchWindow(displayRounds({ ...upcoming, results }));
  const numbers = () => Array.from(view(), slot => slot.match.number);
  assert.deepEqual(numbers(), [1, 2, 3]);
  assert.equal(view()[0].title, 'Zum Auftakt');
  for (let n = 1; n <= 22; n++) {
    results[n] = [n === 17 || n === 18 || n === 22 ? 3 : 2, 0];
    assert.deepEqual(numbers(), [n, n + 1, n + 2, n + 3].filter(number => number <= 22));
    assert.deepEqual(Array.from(view().filter(slot => slot.current), slot => slot.match.number), n < 22 ? [n + 1] : []);
  }
});

test('2027 folgen auf die Überkreuz-Halbfinals die Plätze 7, 5, 3 und das Finale, Platz 9 bleibt ohne Spiel', () => {
  const { upcoming, displayRounds, matchesInOrder, finalOrderFor } = runInNewContext(
    source + '\n({upcoming, displayRounds, matchesInOrder, finalOrderFor})');
  const results = Object.fromEntries([
    [2,0], [1,2], [2,0], [2,0], [2,0], [2,0], [2,0], [2,0],
    [2,1], [2,0], [2,0], [2,1], [2,0], [2,1], [2,0], [2,0],
    [3,1], [3,2], [2,0], [2,1], [2,0]
  ].map((score, i) => [i + 1, score]));
  const event = { ...upcoming, results };
  const games = () => matchesInOrder(displayRounds(event));
  assert.deepEqual(Array.from(games().slice(16), m => Array.from(m.pairing.slice(0, 2))), [
    ['Spieler 1', 'Spieler 6'], ['Spieler 7', 'Spieler 2'],
    ['Spieler 4', 'Spieler 9'], ['Spieler 3', 'Spieler 8'],
    ['Spieler 6', 'Spieler 2'], ['Spieler 1', 'Spieler 7']
  ]);
  assert.equal(finalOrderFor(event, displayRounds(event)), undefined);
  results[22] = [1, 3];
  assert.deepEqual(Array.from(finalOrderFor(event, displayRounds(event))),
    [7, 1, 6, 2, 3, 8, 4, 9, 5].map(n => 'Spieler ' + n));
  assert.equal(matchesInOrder(displayRounds(upcoming))[16].pairing[0], 'Erster A');
});

test('Geteilte Gruppenplätze werden nicht willkürlich für die Finalrunde aufgelöst', () => {
  const games = runInNewContext(source + `
    const results = { 1:[2,0], 3:[2,0], 5:[2,0], 6:[2,0], 8:[2,0], 10:[0,2], 11:[2,0], 13:[2,0], 15:[2,0], 16:[2,0] };
    matchesInOrder(scheduleFor({ ...upcoming, results }))`);
  assert.equal(games[16].pairing[0], 'Erster A');
  assert.equal(games[17].pairing[1], 'Zweiter A');
  assert.equal(games[18].pairing[0], 'Spieler 4');
  assert.equal(games[19].pairing[0], 'Dritter A');
});
