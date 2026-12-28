const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = ['seasons', 'predictions'].map(file =>
  readFileSync(require.resolve('../js/' + file + '.js'), 'utf8')).join('\n');
const { isLegScore, predictionPoints, upcoming, onlinePredictionMatches, testPredictionMatches, scheduleFor, matchesInOrder, latestPredictionResult, automaticPrediction } =
  runInNewContext(source + '\n({ isLegScore, predictionPoints, upcoming, onlinePredictionMatches, testPredictionMatches, scheduleFor, matchesInOrder, latestPredictionResult, automaticPrediction })');

test('Leg-Tipps haben genau einen Sieger am Gewinnziel der Partie', () => {
  for (const [limit, count] of [[2, 4], [3, 6]]) {
    let valid = 0;
    for (let a = -1; a <= limit + 1; a++) {
      for (let b = -1; b <= limit + 1; b++) {
        if (isLegScore(limit, a, b)) valid++;
      }
    }
    assert.equal(valid, count);
    assert.equal(isLegScore(limit, limit, 0.5), false);
    assert.equal(isLegScore(limit, limit, NaN), false);
    assert.equal(isLegScore(limit, limit, limit), false);
  }
});

test('Die Wertung unterscheidet exakte Tipps, richtige Sieger und falsche Sieger', () => {
  const score = (match, tip) => predictionPoints(upcoming.predictionScoring, match, tip);
  for (const winsNeeded of [2, 3]) {
    for (const [a, b] of [[winsNeeded, 1], [1, winsNeeded]]) {
      const match = { winsNeeded, pairing: ['A', 'B', a, b] };
      assert.equal(score(match, [a, b]), 4);
      assert.equal(score(match, [a === 1 ? 0 : a, b === 1 ? 0 : b]), 2);
      assert.equal(score(match, [b, a]), 0);
      assert.equal(score(match, null), null);
    }
    const open = { winsNeeded, pairing: ['A', 'B'] };
    assert.equal(score(open, [winsNeeded, 0]), null);
  }
});

test('Gemeinsame Tipps behalten beim Wechsel zur chronologischen Anzeige die Supabase-Partie', () => {
  const scheduled = matchesInOrder(scheduleFor(upcoming));
  const remote = Array.from({ length: 18 }, (_, i) => ({
    id: i + 1, winsNeeded: 2, players: ['a', 'b'], legs: i === 6 ? [2, 1] : null
  }));
  const players = [{ id: 'a', name: 'Spieler A' }, { id: 'b', name: 'Spieler B' }];
  const matches = onlinePredictionMatches(scheduled, remote, players);
  assert.deepEqual(Array.from(matches.slice(0, 4), match => [match.number, match.id]), [[1, 1], [2, 7], [3, 6], [4, 12]]);
  assert.deepEqual(Array.from(matches[1].pairing), ['Spieler A', 'Spieler B', 2, 1]);
  assert.equal(matches.at(-1).label, 'Finale');
});

test('Testpartien haben eine eigene Tippwertung außerhalb der regulären Partien', () => {
  const fixtures = [
    { id: 1, winsNeeded: 2, players: ['a', 'b'], legs: null },
    { id: 91, winsNeeded: 2, players: ['dart-test-nora', 'dart-test-kai'], legs: [2, 0] }
  ];
  const official = onlinePredictionMatches(matchesInOrder(scheduleFor(upcoming)), fixtures, []);
  const tests = testPredictionMatches(fixtures);
  assert.deepEqual(Array.from(official, match => match.id), [1]);
  assert.deepEqual(Array.from(tests, match => match.id), [91]);
  assert.deepEqual(Array.from(tests[0].pairing), ['Nora', 'Kai', 2, 0]);
  assert.equal(predictionPoints(upcoming.predictionScoring, tests[0], [2, 0]), 4);
});

test('Die Markierung folgt der letzten Bestätigung und sonst der Spielnummer', () => {
  const matches = [
    { number: 1, winsNeeded: 2, pairing: ['A', 'B', 2, 1] },
    { number: 2, winsNeeded: 2, pairing: ['C', 'D', 0, 2] },
    { number: 3, winsNeeded: 2, pairing: ['A', 'D'] }
  ];
  assert.equal(latestPredictionResult(matches)?.number, 2);
  matches[0].dart = { session: { finishedAt: 2000 } };
  matches[1].dart = { session: { finishedAt: 1000 } };
  assert.equal(latestPredictionResult(matches)?.number, 1);
  assert.equal(latestPredictionResult(matches.slice(2)), undefined);
});

test('Eigene Partie übernimmt den häufigsten Fremdtipp und nutzt den Leg-Anteil nur bei Gleichstand', () => {
  const clear = [[2, 0], [2, 0], [2, 1], [1, 2], [0, 2]];
  assert.deepEqual(automaticPrediction(clear, 1), [2, 0]);

  const tied = [[2, 0], [2, 0], [0, 2], [0, 2]];
  assert.deepEqual(automaticPrediction([...tied, [2, 1]], 1), [2, 0]);
  assert.deepEqual(automaticPrediction([...tied, [1, 2]], 0), [0, 2]);
  assert.deepEqual(automaticPrediction(tied, 0), [2, 0]);
  assert.deepEqual(automaticPrediction(tied, 1), [0, 2]);
  assert.deepEqual(automaticPrediction([[3, 0], [3, 2]], 1), [3, 2]);
  assert.equal(automaticPrediction([], 0), undefined);
});
