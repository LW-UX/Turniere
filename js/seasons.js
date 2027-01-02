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
  ['Ele', 'The Triple Taco'],
  ['Niggl', 'The Tabledancer']
]);

// Reihenfolge und Ergebnisse laut Spielzettel. Die beiden Rangfolgen sind getrennt festgehalten.
const archive = {
  id: 'dart-2026',
  title: 'WM 2026',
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

// Spieler mit eigener Profiladresse. Zu jedem Eintrag gehört ein Ordner unter kapuziner-dart-wm/profil/.
const dartProfiles = new Map([...new Set([...dartNicknames.keys(), ...archive.finalOrder])]
  .map(name => [name.toLowerCase(), name]));

const upcoming = {
  id: 'dart-2027',
  title: 'WM 2027',
  startPoints: 301,
  dartOut: 'double',
  predictionScoring: { exact: 4, winner: 2, automaticOwnMatches: true },
  groups: [
    { code: 'A', placeholders: ['Spieler 1', 'Spieler 2', 'Spieler 3', 'Spieler 4', 'Spieler 5'] },
    { code: 'B', placeholders: ['Spieler 6', 'Spieler 7', 'Spieler 8', 'Spieler 9'] }
  ],
  groupWinsNeeded: 2,
  // Spielreihenfolge über beide Gruppen. Zwischen zwei Einsätzen hat jeder mindestens zwei Partien Pause.
  groupSchedule: [
    ['A', 0, 1], ['B', 0, 1], ['A', 2, 3], ['B', 2, 3], ['A', 0, 4], ['A', 1, 2], ['B', 0, 2], ['A', 3, 4],
    ['B', 1, 3], ['A', 0, 2], ['A', 1, 3], ['B', 0, 3], ['A', 2, 4], ['B', 1, 2], ['A', 0, 3], ['A', 1, 4]
  ],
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
  match.onlineLive = dartLives(event.dartOnline).some(stand => stand.id === fixture.id) && !isPlayed(match);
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

// Lokaler Plan für 2027. Die Partienummern entsprechen denen in Supabase.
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
  const rounds = event.groups.map(({ code, placeholders }) => {
    const matches = event.groupSchedule.map((game, index) => [index + 1, ...game])
      .filter(([, group]) => group === code).map(([number, , a, b]) => ({
      number,
      winsNeeded: event.groupWinsNeeded, pairing: [placeholders[a], placeholders[b]], group: code,
      fixture: event.dartOnline?.fixtures.find(game => game.slots[0] === code + (a + 1) && game.slots[1] === code + (b + 1))
    }));
    return { phase: 'group', title: 'Gruppe ' + code, names: placeholders, matches };
  });
  number = event.groupSchedule.length;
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
    if (match.fixture) applyDartFixture(event, match);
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
    const places = ['Erster', 'Zweiter', 'Dritter', 'Vierter', 'Fünfter'];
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
  if (!order.every(name => names.includes(name))) return;
  // Der Fünfte der Fünfergruppe hat kein Platzierungsspiel und wird Neunter.
  return [...order, ...names.filter(name => !order.includes(name))];
}

function isLegScore(winsNeeded, a, b) {
  return Number.isInteger(a) && Number.isInteger(b) && Math.min(a, b) >= 0
    && Math.max(a, b) === winsNeeded && a !== b;
}

function isPlayed({ winsNeeded, pairing: [, , a, b] }) {
  return isLegScore(winsNeeded, a, b);
}

function isRunning(match) {
  return !!(match.dart || match.onlineLive) && !isPlayed(match);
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
  const live = games.filter(isRunning);
  const open = [...live, ...games.filter(match => !isPlayed(match) && !live.includes(match))];
  const first = live.length ? [] : [last ? 'Jetzt dran' : 'Zum Auftakt'];
  const titles = [...live.map(() => 'Läuft'), ...first, 'Als Nächstes', 'Danach'];
  const slots = open.slice(0, 3).map((match, index) => ({
    title: titles[index], match, current: index < Math.max(live.length, 1)
  }));
  // Laufen zwei Partien, gehört der Platz der nächsten statt der letzten.
  if (last && live.length < 2) slots.unshift({ title: 'Zuletzt', match: last, current: false });
  return slots;
}

function matchLabel(match) {
  return match.label || 'Partie ' + match.number;
}
