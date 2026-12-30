// Spitznamen für Profile und Partiedetails, unabhängig von der Ausgabe.
const dartNicknames = new Map([
  ['Ludwig', 'The Juggler'],
  ['Jona', 'The Tower'],
  ['Felix', 'Lowtower'],
  ['Jonas', 'The Fat 180'],
  ['Sarhani', 'The Grabbling'],
  ['Leon', 'The Cleaver'],
  ['Paul', 'Mr. 3:1'],
  ['Nick', 'The Punisher'],
  ['Ele', 'The Triple Taco']
]);

// Reihenfolge und Ergebnisse laut Spielzettel. Die beiden Rangfolgen sind getrennt festgehalten.
const archive = {
  id: 'dart-2026',
  title: 'Saison 2026',
  pickerLabel: 'WM26',
  championPhoto: 'branding/siegerfoto-2026.jpg',
  preliminaryOrder: ['Ele', 'Jona', 'Nick', 'Niggl', 'Jonas', 'Sarhani', 'Felix'],
  finalOrder: ['Niggl', 'Nick', 'Ele', 'Jona', 'Jonas', 'Sarhani', 'Felix'],
  rounds: [
    { phase: 'group', title: 'Vorrunde', winsNeeded: 2, matches: [
      ['Sarhani', 'Jona', 0, 2],
      ['Niggl', 'Jonas', 2, 1],
      ['Nick', 'Ele', 0, 2],
      ['Felix', 'Sarhani', 1, 2],
      ['Jona', 'Niggl', 0, 2],
      ['Jonas', 'Nick', 1, 2],
      ['Ele', 'Felix', 2, 0],
      ['Sarhani', 'Niggl', 0, 2],
      ['Jona', 'Jonas', 1, 2],
      ['Nick', 'Felix', 2, 1],
      ['Ele', 'Sarhani', 1, 2],
      ['Niggl', 'Nick', 1, 2],
      ['Felix', 'Jona', 0, 2],
      ['Jonas', 'Ele', 0, 2],
      ['Sarhani', 'Nick', 0, 2],
      ['Niggl', 'Felix', 2, 1],
      ['Jona', 'Ele', 2, 1],
      ['Sarhani', 'Jonas', 0, 2],
      ['Nick', 'Jona', 0, 2],
      ['Ele', 'Niggl', 2, 1],
      ['Felix', 'Jonas', 0, 2]
    ] },
    { phase: 'semifinal', title: 'Halbfinale', winsNeeded: 3, matches: [
      ['Nick', 'Jona', 3, 2],
      ['Ele', 'Niggl', 1, 3]
    ] },
    { phase: 'placement', title: 'Spiel um Platz 3', winsNeeded: 2, matches: [['Jona', 'Ele', 1, 2]] },
    { phase: 'final', title: 'Finale', winsNeeded: 3, matches: [['Nick', 'Niggl', 1, 3]] }
  ]
};

const upcoming = {
  id: 'dart-2027',
  title: 'WM27',
  startPoints: 301,
  dartOut: 'double',
  predictionScoring: { exact: 4, winner: 2, automaticOwnMatches: true },
  groups: [
    { code: 'A', placeholders: ['Spieler 1', 'Spieler 2', 'Spieler 3', 'Spieler 4'] },
    { code: 'B', placeholders: ['Spieler 5', 'Spieler 6', 'Spieler 7', 'Spieler 8'] }
  ],
  groupWinsNeeded: 2,
  // Je zwei Paarungen ergeben einen Durchgang ohne doppelte Einsätze.
  groupPairings: [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]],
  playoffs: [
    { phase: 'semifinal', title: 'Halbfinale 1', winsNeeded: 3, pairing: ['Erster A', 'Zweiter B'] },
    { phase: 'semifinal', title: 'Halbfinale 2', winsNeeded: 3, pairing: ['Erster B', 'Zweiter A'] },
    { phase: 'placement', title: 'Spiel um Platz 7', winsNeeded: 2, pairing: ['Vierter A', 'Vierter B'] },
    { phase: 'placement', title: 'Spiel um Platz 5', winsNeeded: 2, pairing: ['Dritter A', 'Dritter B'] },
    { phase: 'placement', title: 'Spiel um Platz 3', winsNeeded: 2, pairing: ['Verlierer HF 1', 'Verlierer HF 2'] },
    { phase: 'final', title: 'Finale', winsNeeded: 3, pairing: ['Sieger HF 1', 'Sieger HF 2'] }
  ]
};

const dartTestPairings = new Map([[91, ['Nora', 'Kai']], [92, ['Mina', 'Tom']], [93, ['Lea', 'Ben']]]);
const dartTestLabel = number => 'Testpartie ' + (number - 90);

function applyDartFixture(event, match) {
  const fixture = match.fixture;
  match.pairing = match.pairing.map((name, i) => fixture.names[i] ?? name);
  if (fixture.legs) match.pairing = [...match.pairing.slice(0, 2), ...fixture.legs];
  match.closed = fixture.closed;
  match.onlineLive = fixture.id === event.dartOnline.live?.id && !isPlayed(match);
  if (fixture.run) {
    const { id, ...run } = fixture.run;
    const session = { ...run, runId: id, names: fixture.names, startPoints: event.startPoints, winsNeeded: match.winsNeeded };
    match.dart = dartMatchFor(event, match, session) ?? undefined;
  }
  return match;
}

function dartTestMatches(event) {
  return (event.dartOnline?.fixtures ?? []).filter(game => dartTestPairings.has(game.id)
    && game.slots.every(slot => slot?.startsWith('TEST-'))).map(fixture => applyDartFixture(event, {
    number: fixture.id, label: dartTestLabel(fixture.id), winsNeeded: fixture.winsNeeded,
    pairing: fixture.names, fixture, test: true
  }));
}

// Lokaler Plan für 2027. Die Supabase-Nummern der Gruppenphase sind noch gruppenweise vergeben.
function scheduleFor(event) {
  let number = 0;
  if (event.rounds) {
    return event.rounds.map(({ phase, title, matches, winsNeeded }) => ({
      phase, title: phase === 'placement' ? 'Platzierungsspiel' : title, winsNeeded,
      matches: matches.map((pairing, index) => ({
        number: ++number, winsNeeded, pairing,
        label: phase === 'group' ? null : phase === 'semifinal' ? title + ' ' + (index + 1) : title
      }))
    }));
  }
  const rounds = event.groups.map(({ code, placeholders }, groupIndex) => {
    const matches = event.groupPairings.map(([a, b], index) => ({
      number: index * event.groups.length + groupIndex + 1,
      winsNeeded: event.groupWinsNeeded, pairing: [placeholders[a], placeholders[b]], group: code,
      fixture: event.dartOnline?.fixtures.find(game => game.slots[0] === code + (a + 1) && game.slots[1] === code + (b + 1))
    }));
    return { phase: 'group', title: 'Gruppe ' + code, names: placeholders, matches };
  });
  number = event.groupPairings.length * event.groups.length;
  const titles = { semifinal: 'Halbfinale', placement: 'Platzierungsspiele', final: 'Finale' };
  for (const { phase, title, winsNeeded, pairing } of event.playoffs) {
    if (rounds.at(-1).phase !== phase) rounds.push({ phase, title: titles[phase], winsNeeded, matches: [] });
    number++;
    rounds.at(-1).matches.push({ number, winsNeeded, label: title, pairing,
      fixture: event.dartOnline?.fixtures.find(game => game.id === number) });
  }
  for (const match of rounds.flatMap(round => round.matches)) {
    const result = event.results?.[match.number];
    if (result) match.pairing = [...match.pairing.slice(0, 2), ...result];
  }
  function applyDarts(match) {
    if (match.fixture) {
      applyDartFixture(event, match);
      return;
    }
    if (!event.dartSessions || isPlayed(match)) return;
    const record = dartRecordFor(event, match);
    if (record?.tipsClosed) match.closed = true;
    const dart = dartMatchFor(event, match, record);
    if (!dart) return;
    match.dart = dart;
    if (dart.session.finishedAt) match.pairing = [...match.pairing.slice(0, 2), ...dart.state.score];
  }
  rounds.filter(round => round.phase === 'group').flatMap(round => round.matches).forEach(applyDarts);
  resolvePlayoffs(rounds, applyDarts);
  return rounds;
}

function resultOrder(match) {
  const [a, b, x, y] = match.pairing;
  return x > y ? [a, b] : [b, a];
}

// Nur eindeutige Plätze besetzen. Ein geteilter Rang ist kein Losentscheid.
function resolvePlayoffs(rounds, applyDarts) {
  const slots = new Map();
  for (const group of rounds.filter(round => round.phase === 'group')) {
    if (!group.matches.every(isPlayed)) continue;
    const rows = groupStandings(group);
    const code = group.matches[0].group;
    const places = ['Erster', 'Zweiter', 'Dritter', 'Vierter'];
    for (const row of rows) {
      if (rows.filter(other => other.rank === row.rank).length === 1) {
        slots.set(places[row.rank - 1] + ' ' + code, row.name);
      }
    }
  }
  for (const round of rounds.filter(round => round.phase !== 'group')) {
    round.matches.forEach((match, index) => {
      const [a, b, ...score] = match.pairing;
      match.pairing = [slots.get(a) ?? a, slots.get(b) ?? b, ...score];
      applyDarts(match);
      if (round.phase === 'semifinal' && isPlayed(match)) {
        const [winner, loser] = resultOrder(match);
        slots.set('Sieger HF ' + (index + 1), winner);
        slots.set('Verlierer HF ' + (index + 1), loser);
      }
    });
  }
}

function finalOrderFor(event, rounds) {
  if (event.finalOrder) return event.finalOrder;
  if (event.rounds || !rounds.every(round => round.matches.every(isPlayed))) return;
  const names = rounds.flatMap(round => round.names ?? []);
  // Spielnummern laufen von Platz 7 über 5 und 3 bis zum Finale.
  const order = matchesInOrder(rounds.filter(round => ['final', 'placement'].includes(round.phase)))
    .reverse().flatMap(resultOrder);
  if (order.length === names.length && names.every(name => order.includes(name))) return order;
}

function isLegScore(winsNeeded, a, b) {
  return Number.isInteger(a) && Number.isInteger(b) && Math.min(a, b) >= 0
    && Math.max(a, b) === winsNeeded && a !== b;
}

function isPlayed({ winsNeeded, pairing: [, , a, b] }) {
  return isLegScore(winsNeeded, a, b);
}

// Erst den Fortschritt über alle Gruppen bestimmen, danach für einzelne Ansichten filtern.
function displayRounds(event) {
  const rounds = scheduleFor(event);
  const complete = phase => {
    const matches = rounds.filter(round => round.phase === phase).flatMap(round => round.matches);
    return matches.length > 0 && matches.every(isPlayed);
  };
  if (!complete('group')) return rounds;
  const order = complete('semifinal')
    ? ['final', 'placement', 'semifinal', 'group']
    : ['semifinal', 'placement', 'final', 'group'];
  return rounds.sort((a, b) => order.indexOf(a.phase) - order.indexOf(b.phase));
}

function matchesInOrder(rounds) {
  return rounds.flatMap(round => round.matches).sort((a, b) => a.number - b.number);
}

// Im Banner zählt immer die Spielnummer, unabhängig von der Anordnung der Runden.
function matchWindow(rounds) {
  const games = matchesInOrder(rounds);
  const last = games.filter(isPlayed).at(-1);
  const live = games.find(match => (match.dart || match.onlineLive) && !isPlayed(match));
  const open = games.filter(match => !isPlayed(match) && match !== live);
  if (live) open.unshift(live);
  const titles = [last ? 'Jetzt dran' : 'Zum Auftakt', 'Als Nächstes', 'Danach'];
  const slots = open.slice(0, 3).map((match, index) => ({
    title: match === live ? 'Läuft' : titles[index], match, current: index === 0
  }));
  if (last) slots.unshift({ title: 'Zuletzt', match: last, current: false });
  return slots;
}

function matchLabel(match) {
  return match.label || 'Partie ' + match.number;
}
