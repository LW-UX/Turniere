const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = ['seasons', 'ranking', 'darts', 'statistics', 'predictions'].map(file =>
  readFileSync(require.resolve('../js/' + file + '.js'), 'utf8')).join('\n');
const {
  checkoutOptions, checkoutLengths, dartFields, evaluateVisit, replayDarts, dartStats,
  scheduleFor, matchesInOrder, matchWindow, tournamentStats, upcoming, predictionClosed, predictionPoints
} = runInNewContext(source + `\n({
  checkoutOptions, checkoutLengths, dartFields, evaluateVisit, replayDarts, dartStats,
  scheduleFor, matchesInOrder, matchWindow, tournamentStats, upcoming, predictionClosed, predictionPoints
})`);
const snapshot = value => JSON.parse(JSON.stringify(value));
const visit = total => ({ total });
const finish = (total, checkoutDarts) => ({ total, checkoutDarts });

test('Checkout-Wege sind vollständig und enden auf Doppel oder Bull', () => {
  const bogeys = [];
  for (let score = 2; score <= 170; score++) {
    const valid = checkoutOptions(score);
    if (!valid.length) bogeys.push(score);
    for (const route of valid) {
      const hits = route.map(field => dartFields.get(field));
      assert.ok(hits.length <= 3);
      assert.equal(hits.reduce((sum, hit) => sum + hit.points, 0), score);
      assert.equal(hits.at(-1).ring, 2);
    }
    assert.ok(checkoutOptions(score, 1).every(route => route.length === 1));
    assert.ok(checkoutOptions(score, 2).every(route => route.length <= 2));
  }
  assert.deepEqual(bogeys, [159, 162, 163, 165, 166, 168, 169]);
  assert.equal(checkoutOptions(171).length, 0);
  assert.deepEqual(snapshot(checkoutOptions(170)[0]), ['T20', 'T20', 'D25']);
  assert.deepEqual(snapshot(checkoutOptions(110, 2)[0]), ['T20', 'D25']);
  assert.deepEqual(snapshot(checkoutOptions(79, 2)[0]), ['T13', 'D20']);
  assert.deepEqual(snapshot(checkoutLengths(50)), [1, 2, 3]);
  assert.deepEqual(snapshot(checkoutLengths(126)), [3]);
});

test('Überwerfen zählt null Punkte und drei Darts, früher Checkout nur die geworfenen Darts', () => {
  assert.deepEqual(snapshot(evaluateVisit(40, { fields: ['S20', 'S20'] })), {
    points: 0, rest: 40, bust: true, checkout: false, darts: 3, thrown: 2
  });
  assert.equal(evaluateVisit(40, { fields: ['D20', 'MISS'] }), null);
  assert.equal(evaluateVisit(40, { fields: ['S20'] }), null);
  assert.equal(evaluateVisit(40, { fields: ['T13'] }).bust, true);
  assert.equal(evaluateVisit(40, { fields: ['T20'] }).bust, true);
  assert.equal(evaluateVisit(50, { fields: ['D25'] }).darts, 1);
  assert.equal(evaluateVisit(130, finish(130, 2)), null);
  assert.equal(evaluateVisit(301, visit(179)), null);
  assert.equal(evaluateVisit(170, visit(170)).bust, true);
});

test('Anwurf wechselt je Leg und der Aufnahmeverlauf unterscheidet 1:1 von einem direkten 2:0', () => {
  const first = [
    visit(180), visit(60), visit(81), visit(57), { fields: ['D20'] }
  ];
  const second = [visit(180), visit(60), visit(71), visit(0), finish(50, 1)];
  const third = [visit(180), visit(100), visit(81), visit(60), finish(40, 1)];
  const session = { starter: 1, visits: [...first, ...second, ...third] };
  const state = replayDarts(301, 2, session);
  assert.ok(state.finished);
  assert.deepEqual(snapshot(state.legs.map(leg => [leg.starter, leg.winner, leg.score])),
    [[1, 1, [0, 1]], [0, 0, [1, 1]], [1, 1, [1, 2]]]);
  assert.deepEqual(snapshot(state.score), [1, 2]);
  const afterUndo = replayDarts(301, 2, { ...session, visits: session.visits.slice(0, -1) });
  assert.deepEqual(snapshot(afterUndo.leg.rest), [141, 40]);
  assert.equal(afterUndo.active, 1);
  const stats = dartStats(state.legs, 1);
  assert.equal(stats.points, 662);
  assert.equal(stats.darts, 20);
  assert.equal(stats.firstNineDarts, 20);
  assert.equal(stats.average, 662 * 3 / 20);
  assert.equal(stats.highestCheckout, 40);
  assert.equal(stats.bestLeg, 7);
});

test('Der Partiestart schließt Tipps vor der ersten Aufnahme und erst die Bestätigung erzeugt Ergebnis und Saisonstatistik', () => {
  const session = { names: ['Spieler 1', 'Spieler 2'], startPoints: 301, winsNeeded: 2, startedAt: 1, starter: 0, visits: [] };
  const event = { ...upcoming, dartSessions: { 1: session } };
  const readMatch = () => matchesInOrder(scheduleFor(event))[0];
  assert.ok(predictionClosed(readMatch()));
  assert.equal(predictionPoints(event.predictionScoring, readMatch(), [2, 0]), null);
  session.visits = [visit(180), visit(0), visit(81), visit(0), finish(40, 1),
    visit(0), visit(180), visit(0), visit(81), visit(0), finish(40, 1)];
  assert.ok(readMatch().dart.state.finished);
  assert.equal(tournamentStats(event).played, 0);
  session.finishedAt = 2;
  assert.equal(predictionPoints(event.predictionScoring, readMatch(), [2, 0]), 4);
  const stats = tournamentStats(event);
  assert.equal(stats.played, 1);
  assert.equal(stats.players.find(row => row.name === 'Spieler 1').darts.points, 602);
  session.names = ['Alte Paarung', 'Spieler 2'];
  assert.equal(tournamentStats(event).played, 0);
  assert.equal(predictionClosed(readMatch()), false);
});

test('Eine gestartete andere Partie steht vor offenen Spielen im Banner', () => {
  const event = { ...upcoming, dartSessions: { 2: {
    names: ['Spieler 5', 'Spieler 6'], startPoints: 301, winsNeeded: 2, startedAt: 1, starter: 0, visits: []
  } } };
  const slots = matchWindow(scheduleFor(event));
  assert.equal(slots.find(slot => slot.current).match.number, 2);
  assert.equal(slots.find(slot => slot.current).title, 'Läuft');
});

test('Eine zurückgesetzte Partie ist offen für einen Neustart und für Tipps geschlossen', () => {
  const record = {
    names: ['Spieler 5', 'Spieler 6'], startPoints: 301, winsNeeded: 2, tipsClosed: true
  };
  const event = { ...upcoming, dartSessions: { 2: record } };
  const rounds = scheduleFor(event);
  const match = matchesInOrder(rounds)[1];
  assert.equal(match.dart, undefined);
  assert.equal(match.pairing.length, 2);
  assert.equal(tournamentStats(event).played, 0);
  assert.equal(matchWindow(rounds).find(slot => slot.current).match.number, 1);
  assert.equal(predictionClosed(match), true);
  assert.equal(predictionPoints(event.predictionScoring, match, [2, 0]), null);
  record.names = ['Alte Paarung', 'Spieler 6'];
  assert.equal(predictionClosed(matchesInOrder(scheduleFor(event))[1]), false);
});
