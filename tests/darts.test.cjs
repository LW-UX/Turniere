const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = ['seasons', 'ranking', 'darts', 'statistics', 'predictions'].map(file =>
  readFileSync(require.resolve('../js/' + file + '.js'), 'utf8')).join('\n');
const {
  checkoutOptions, checkoutLengths, dartFields, evaluateVisit, doubleAttemptOptions, replayDarts, dartStats, dartEvent,
  publishedDartScore, scheduleDartLiveScore,
  scheduleFor, matchesInOrder, matchWindow, tournamentStats, allTimeStats, archive, upcoming, predictionClosed, predictionPoints
} = runInNewContext(source + `\n({
  checkoutOptions, checkoutLengths, dartFields, evaluateVisit, doubleAttemptOptions, replayDarts, dartStats, dartEvent,
  publishedDartScore, scheduleDartLiveScore,
  scheduleFor, matchesInOrder, matchWindow, tournamentStats, allTimeStats, archive, upcoming, predictionClosed, predictionPoints
})`);
const snapshot = value => JSON.parse(JSON.stringify(value));
const visit = total => ({ total });
const finish = (total, checkoutDarts) => ({ total, checkoutDarts });

test('Der Livestand veröffentlicht nach 15 Sekunden nur die korrigierte Aufnahme', () => {
  const replay = visits => replayDarts(301, 2, { starter: 0, visits });
  const initial = { session: {}, state: replay([]) };
  const first = replay([visit(26)]);
  const pending = { state: first, session: { live: scheduleDartLiveScore(initial, first, 1000) } };
  assert.deepEqual(snapshot(publishedDartScore(pending, 15999).rest), [301, 301]);

  const adjusted = replay([visit(100)]);
  const corrected = { state: adjusted, session: { live: scheduleDartLiveScore(pending, adjusted, 5000) } };
  assert.deepEqual(snapshot(publishedDartScore(corrected, 19999).rest), [301, 301]);
  assert.deepEqual(snapshot(publishedDartScore(corrected, 20000).rest), [201, 301]);
  assert.equal(publishedDartScore(corrected, 20000).active, 1);
  assert.equal(scheduleDartLiveScore(corrected, initial.state, 7000), undefined);
});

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
  assert.deepEqual(snapshot(checkoutLengths(50)), [1, 2, 3]);
  assert.deepEqual(snapshot(checkoutLengths(126)), [3]);
});

test('Checkout-Empfehlungen bevorzugen reguläre Doppel und berücksichtigen Single-Fehltreffer', () => {
  const first = (score, dartsLeft) => snapshot(checkoutOptions(score, dartsLeft)[0]);
  assert.deepEqual(first(68, 3), ['T20', 'D4']);
  assert.deepEqual(first(82, 3), ['T14', 'D20']);
  assert.deepEqual(first(64, 3), ['T16', 'D8']);
  assert.deepEqual(first(48, 2), ['S16', 'D16']); // 64 nach S16
  assert.deepEqual(first(107, 3), ['S18', 'T19', 'D16']);
  assert.deepEqual(first(107, 2), ['T19', 'D25']);
  assert.deepEqual(snapshot(checkoutLengths(107)), [2, 3]);
});

test('Fest bevorzugte Checkout-Wege stehen bei genügend Darts zuerst', () => {
  assert.deepEqual(snapshot(checkoutOptions(50, 1)[0]), ['D25']);
  for (const dartsLeft of [2, 3]) {
    assert.deepEqual(snapshot(checkoutOptions(50, dartsLeft)[0]), ['D25']);
    assert.deepEqual(snapshot(checkoutOptions(77, dartsLeft)[0]), ['T15', 'D16']);
    assert.deepEqual(snapshot(checkoutOptions(79, dartsLeft)[0]), ['T13', 'D20']);
    assert.deepEqual(snapshot(checkoutOptions(80, dartsLeft)[0]), ['T16', 'D16']);
    assert.deepEqual(snapshot(checkoutOptions(110, dartsLeft)[0]), ['T20', 'D25']);
  }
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

test('Doppelversuche in der Summeneingabe richten sich nach Restscore, Aufnahme und Checkout-Darts', () => {
  const options = (remaining, entry) => snapshot(doubleAttemptOptions(remaining, entry));
  assert.deepEqual(options(181, visit(141)), [0]);
  assert.deepEqual(options(169, visit(120)), [0]);
  assert.deepEqual(options(170, visit(0)), [0]);
  assert.deepEqual(options(170, visit(120)), [0, 1]);
  assert.deepEqual(options(60, visit(20)), [0, 1, 2]);
  assert.deepEqual(options(40, visit(0)), [0, 1, 2, 3]);
  assert.deepEqual(options(80, finish(80, 2)), [1]);
  assert.deepEqual(options(40, finish(40, 2)), [1, 2]);
  assert.deepEqual(options(170, finish(170, 3)), [1]);
});

test('Bei Einzeldarts bestimmt der Rest vor jedem geworfenen Dart die möglichen Doppelversuche', () => {
  const options = (remaining, fields) => snapshot(doubleAttemptOptions(remaining, { fields }));
  assert.deepEqual(options(170, ['MISS', 'T20', 'T20']), [0]);
  assert.deepEqual(options(170, ['T20', 'T20', 'MISS']), [0, 1]);
  assert.deepEqual(options(40, ['T20']), [0, 1]);
  assert.deepEqual(options(40, ['S20', 'S20']), [0, 1, 2]);
  assert.deepEqual(options(50, ['MISS', 'D25']), [1, 2]);
  assert.deepEqual(options(50, ['D25']), [1]);
});

test('Die Checkout-Quote zählt Fehlversuche, erhält explizite Nullen und bleibt bei unbekannten Versuchen offen', () => {
  const visits = [
    { ...visit(0), doubleAttempts: 3 },
    { ...visit(0), doubleAttempts: 0 },
    { ...finish(40, 1), doubleAttempts: 1 }
  ];
  const replay = entries => replayDarts(40, 1, { starter: 0, visits: entries });
  const { legs } = replay(visits);
  assert.equal(legs[0].visits[1].doubleAttempts, 0);
  assert.equal(dartStats(legs, 0).checkoutRate, 0.25);
  assert.equal(dartStats(legs, 1).checkoutRate, null);
  const afterUndo = replay(visits.slice(0, -1));
  assert.equal(dartStats([afterUndo.leg], 0).checkoutRate, 0);
  assert.equal(dartStats(replay([visit(0), visits[1], visits[2]]).legs, 0).checkoutRate, null);
  assert.equal(replay([visits[0], visits[1], { ...visits[2], doubleAttempts: 0 }]), null);
});

test('Öffentliche Saisonstatistik gewichtet Checkout-Quoten nach den Versuchen je Partie', () => {
  const measured = attempts => {
    const state = replayDarts(40, 2, { starter: 0, visits: [
      { ...visit(0), doubleAttempts: attempts }, { ...visit(0), doubleAttempts: 0 },
      { ...finish(40, 1), doubleAttempts: 1 }, { ...visit(0), doubleAttempts: 0 },
      { ...finish(40, 1), doubleAttempts: 1 }
    ] });
    return [dartStats(state.legs, 0), dartStats(state.legs, 1)];
  };
  const fixtures = [['A2', 'Spieler 2', 3], ['A3', 'Spieler 3', 1]].map(([slot, name, attempts], i) => ({
    id: i + 1, slots: ['A1', slot], names: ['Spieler 1', name], legs: [2, 0], closed: true,
    statistics: { match: measured(attempts) }
  }));
  const stats = tournamentStats(dartEvent(upcoming, { slots: {}, fixtures }));
  const row = stats.players.find(player => player.name === 'Spieler 1');
  assert.equal(row.played, 2);
  assert.equal(row.darts.doubleAttempts, 8);
  assert.equal(row.darts.checkoutRate, 4 / 8);
  assert.equal(row.darts.highestCheckout, 40);
});

test('All-Time summiert gemessene Wurfdaten aus abgeschlossenen Ausgaben und wahrt fehlende Daten', () => {
  const season = (year, rest, misses, completed = true) => {
    const checkout = { ...finish(rest, 1), doubleAttempts: 1 };
    const blank = { ...visit(0), doubleAttempts: 0 };
    const state = replayDarts(rest, 2, { starter: 0, visits: [
      { ...blank, doubleAttempts: misses }, blank, checkout, blank, checkout
    ] });
    const a = 'Nick', b = 'Spieler 2';
    const event = { ...upcoming, id: 'dart-' + year,
      finalOrder: completed ? [a, b] : undefined };
    return dartEvent(event, { slots: { A1: a, A2: b }, fixtures: [{
      id: 1, slots: ['A1', 'A2'], names: [a, b], legs: [2, 0], closed: true,
      statistics: { match: [dartStats(state.legs, 0), dartStats(state.legs, 1)] }
    }] });
  };
  const first = season(2027, 40, 3);
  const second = season(2028, 50, 1);
  const live = season(2029, 36, 2, false);
  const stats = allTimeStats([live, second, first, archive]);
  const nick = stats.players.find(row => row.name === 'Nick');
  assert.equal(stats.dartMatches, 2);
  assert.equal(nick.dartMatches, 2);
  assert.equal(nick.darts.average, (80 + 100) * 3 / 10);
  assert.equal(nick.darts.checkoutRate, 4 / 8);
  assert.equal(nick.darts.highestCheckout, 50);
  assert.equal(nick.darts.bestLeg, 1);
  assert.equal(nick.darts.legsAgainstThrow, 2);
  assert.equal(stats.players.find(row => row.name === 'Niggl').darts, undefined);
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
