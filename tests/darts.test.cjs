const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = ['seasons', 'ranking', 'darts', 'statistics', 'predictions'].map(file =>
  readFileSync(require.resolve('../js/' + file + '.js'), 'utf8')).join('\n');
const {
  checkoutOptions, checkoutLengths, dartFields, evaluateVisit, doubleAttemptOptions, checkoutDartsByDoubleAttempts,
  replayDarts, dartStats, combineDartStats, dartEvent,
  publishedDartScore, scheduleDartLiveScore, dartVisitBands, liveLegStarter,
  scheduleFor, matchesInOrder, matchWindow, tournamentStats, allTimeStats, archive, upcoming, predictionClosed, predictionPoints
} = runInNewContext(source + `\n({
  checkoutOptions, checkoutLengths, dartFields, evaluateVisit, doubleAttemptOptions, checkoutDartsByDoubleAttempts,
  replayDarts, dartStats, combineDartStats, dartEvent,
  publishedDartScore, scheduleDartLiveScore, dartVisitBands, liveLegStarter,
  scheduleFor, matchesInOrder, matchWindow, tournamentStats, allTimeStats, archive, upcoming, predictionClosed, predictionPoints
})`);
const snapshot = value => JSON.parse(JSON.stringify(value));
const visit = total => ({ total });
const finish = (total, checkoutDarts) => ({ total, checkoutDarts });

test('Der Anwurf bleibt bei Wurfwechseln stabil und wechselt nach Break und eigenem Leggewinn', () => {
  const visits = [
    visit(180), visit(60), finish(121, 3),
    visit(60), visit(180), visit(60), finish(121, 3)
  ];
  for (const starter of [0, 1]) {
    for (let count = 0; count <= visits.length; count++) {
      const session = { starter, visits: visits.slice(0, count) };
      const state = replayDarts(301, 3, session);
      const stand = publishedDartScore({ session, state });
      assert.equal(liveLegStarter(stand), state.leg.starter);
    }
  }
});

test('Der Livestand veröffentlicht nach 5 Sekunden nur die korrigierte Aufnahme', () => {
  const replay = visits => replayDarts(301, 2, { starter: 0, visits });
  const initial = { session: {}, state: replay([]) };
  const first = replay([visit(26)]);
  const pending = { state: first, session: { live: scheduleDartLiveScore(initial, first, 1000) } };
  assert.deepEqual(snapshot(publishedDartScore(pending, 5999).rest), [301, 301]);
  assert.deepEqual(snapshot(publishedDartScore(pending, 6000).rest), [275, 301]);

  const adjusted = replay([visit(100)]);
  const corrected = { state: adjusted, session: { live: scheduleDartLiveScore(pending, adjusted, 5000) } };
  assert.deepEqual(snapshot(publishedDartScore(corrected, 9999).rest), [301, 301]);
  assert.deepEqual(snapshot(publishedDartScore(corrected, 10000).rest), [201, 301]);
  assert.equal(publishedDartScore(corrected, 9999).statistics.match[0], null);
  assert.equal(publishedDartScore(corrected, 10000).statistics.match[0].highScore, 100);
  assert.equal(publishedDartScore(corrected, 10000).active, 1);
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

test('Doppelversuche in der Summeneingabe richten sich nach Restscore, Aufnahme und Checkout-Darts', () => {
  const options = (remaining, entry) => snapshot(doubleAttemptOptions(remaining, entry));
  assert.deepEqual(options(181, visit(141)), [0]);
  assert.deepEqual(options(169, visit(120)), [0]);
  assert.deepEqual(options(170, visit(0)), [0, 1]);
  assert.deepEqual(options(11, visit(0)), [0, 1, 2]);
  assert.deepEqual(options(169, visit(0)), [0]);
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

test('Checkout aus Aufnahmesumme verwendet die kürzeste Dartzahl passend zu den Doppelversuchen', () => {
  const options = total => Object.fromEntries(checkoutDartsByDoubleAttempts(total, checkoutLengths(total)));
  assert.deepEqual(options(40), { 1: 1, 2: 2, 3: 3 });
  assert.deepEqual(options(11), { 1: 2, 2: 3 });
  assert.deepEqual(options(60), { 1: 2, 2: 3 });
  assert.deepEqual(options(170), { 1: 3 });
  assert.deepEqual(options(169), {});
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

test('Aufnahmen bis 26 und Checkouts ab 100 zählen die jeweiligen Grenzwerte mit', () => {
  const { legs } = replayDarts(301, 1, { starter: 0, visits: [
    visit(180), visit(140), visit(21), visit(26), finish(100, 2)
  ] });
  const winner = dartStats(legs, 0);
  const opponent = dartStats(legs, 1);
  assert.equal(winner.checkouts100, 1);
  assert.equal(opponent.checkouts100, 0);
  assert.equal(opponent.scores26OrLess, 1);
  const { leg } = replayDarts(301, 1, { starter: 0, visits: [visit(0), visit(0), visit(26), visit(0), visit(27)] });
  assert.equal(dartStats([leg], 0).scores26OrLess, 2);

  assert.equal(combineDartStats([winner, winner]).checkouts100, 2);
  assert.equal(combineDartStats([{ ...opponent, checkouts100: undefined }]).checkouts100, 0);
  assert.equal(combineDartStats([{ ...winner, checkouts100: undefined }, winner]).checkouts100, null);
});

test('Scoring-Kennzahlen prüfen den Rest vor der Aufnahme und lassen erfolgreiche Checkouts aus', () => {
  const { leg } = replayDarts(301, 1, { starter: 0, visits: [
    { fields: ['T20', 'MISS', 'MISS'] }, { fields: ['T1', 'MISS', 'MISS'] },
    visit(60), visit(0), visit(80), visit(0),
    { fields: ['T20', 'T20'] }, visit(0),
    { fields: ['S1', 'MISS', 'MISS'] }, visit(0),
    visit(26)
  ] });
  const stats = dartStats([leg], 0);
  assert.equal(leg.visits.at(-3).before, 101);
  assert.equal(leg.visits.at(-1).before, 100);
  assert.equal(stats.scores26OrLess, 2);

  const { legs } = replayDarts(110, 1, { starter: 0, visits: [
    { fields: ['D25', 'D25', 'D5'] }
  ] });
  const finishStats = dartStats(legs, 0);
  assert.equal(finishStats.checkouts100, 1);
  assert.equal(finishStats.scores26OrLess, 0);
  assert.equal(combineDartStats([stats, stats]).scores26OrLess, 4);
  const { scores26OrLessScoringOnly, ...olderStats } = stats;
  assert.equal(combineDartStats([stats, olderStats]).scores26OrLess, null);
  assert.equal(combineDartStats([stats, { ...olderStats, treblelessVisits: 0 }]).scores26OrLess, 4);
});

test('Aufnahmeverteilung trennt 1–26 und 27–59 und behält ältere Summen korrekt bei', () => {
  const points = [0, 1, 26, 27, 59, 60, 99, 100, 139, 140, 159, 160, 179, 180];
  const stats = dartStats([{ visits: points.map(value => ({ player: 0, points: value, darts: 3 })) }], 0);
  const distribution = totals => dartVisitBands.map(([, total]) => total(totals));
  assert.deepEqual(snapshot(distribution(stats)), [1, 4, 2, 2, 2, 2, 1]);
  assert.deepEqual(snapshot(distribution(combineDartStats([stats, stats]))), [2, 8, 4, 4, 4, 4, 2]);
  const { visits1To26, ...olderStats } = stats;
  assert.deepEqual(snapshot(distribution(combineDartStats([stats, olderStats]))), [2, 8, 4, 4, null, null, 2]);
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

test('Legs gegen den Anwurf zählen pro Spieler nur aus regulären Partien mit Anwurfdaten', () => {
  const checkout = finish(40, 1);
  const breaks = replayDarts(40, 2, { starter: 0, visits: [visit(0), checkout, visit(0), checkout, visit(0), checkout] });
  const holds = replayDarts(40, 2, { starter: 0, visits: [checkout, checkout, checkout] });
  const measured = state => ({ match: [0, 1].map(side => dartStats(state.legs, side)) });
  const fixtures = [
    { id: 1, slots: ['A1', 'A2'], names: ['Spieler 1', 'Spieler 2'], legs: [1, 2], statistics: measured(breaks) },
    { id: 2, slots: ['A3', 'A4'], names: ['Spieler 3', 'Spieler 4'], legs: [2, 1], statistics: measured(holds) },
    { id: 3, slots: ['A1', 'A3'], names: ['Spieler 1', 'Spieler 3'], legs: [2, 0] },
    { id: 91, slots: ['TEST-NORA', 'TEST-KAI'], names: ['Nora', 'Kai'], legs: [1, 2], statistics: measured(breaks) }
  ];
  const stats = tournamentStats(dartEvent(upcoming, { slots: {}, fixtures }));
  const row = name => stats.players.find(player => player.name === 'Spieler ' + name);
  assert.equal(stats.played, 3);
  assert.equal(stats.dartMatches, 2);
  assert.equal(row(1).won + row(1).lost, 5);
  assert.equal(row(1).legsWithThrowData, 3);
  assert.equal(row(1).darts.legsAgainstThrow, 1);
  assert.equal(row(2).darts.legsAgainstThrow, 2);
  assert.equal(row(4).darts.legsAgainstThrow, 0);
  assert.equal(row(4).legsWithThrowData, 3);
  assert.equal(row(5).legsWithThrowData, 0);
  assert.equal(row(5).darts, undefined);
});

test('All-Time summiert gemessene Wurfdaten aus abgeschlossenen Partien und wahrt fehlende Daten', () => {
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
  assert.equal(stats.dartMatches, 3);
  assert.equal(nick.dartMatches, 3);
  assert.equal(nick.darts.average, (80 + 100 + 72) * 3 / 15);
  assert.equal(nick.darts.checkoutRate, 6 / 12);
  assert.equal(nick.darts.highestCheckout, 50);
  assert.equal(nick.darts.bestLeg, 1);
  assert.equal(nick.darts.legsAgainstThrow, 3);
  assert.equal(nick.legsWithThrowData, 6);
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
  assert.equal(stats.players.find(row => row.name === 'Spieler 1').darts.legsAgainstThrow, 1);
  assert.equal(stats.players.find(row => row.name === 'Spieler 1').legsWithThrowData, 2);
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
