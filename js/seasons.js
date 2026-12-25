// Reihenfolge und Ergebnisse laut Spielzettel. Die beiden Rangfolgen sind getrennt festgehalten.
const archive = {
  title: 'Saison 2026',
  preliminaryOrder: ['Ele', 'Jona', 'Nick', 'Niggl', 'Jonas', 'Sarhani', 'Felix'],
  finalOrder: ['Niggl', 'Nick', 'Ele', 'Jona', 'Jonas', 'Sarhani', 'Felix'],
  rounds: [
    { title: 'Vorrunde', winsNeeded: 2, matches: [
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
    { title: 'Halbfinale', winsNeeded: 3, matches: [
      ['Nick', 'Jona', 3, 2],
      ['Ele', 'Niggl', 1, 3]
    ] },
    { title: 'Spiel um Platz 3', winsNeeded: 2, matches: [['Jona', 'Ele', 1, 2]] },
    { title: 'Finale', winsNeeded: 3, matches: [['Nick', 'Niggl', 1, 3]] }
  ]
};

const upcoming = {
  title: 'Saison 2027',
  startPoints: 301,
  groups: ['A', 'B'],
  groupSize: 4,
  groupWinsNeeded: 2,
  playoffWinsNeeded: 3,
  playoffs: [
    ['Halbfinale 1', 'Erster A', 'Zweiter B'],
    ['Halbfinale 2', 'Erster B', 'Zweiter A'],
    ['Spiel um Platz 7', 'Vierter A', 'Vierter B'],
    ['Spiel um Platz 5', 'Dritter A', 'Dritter B'],
    ['Spiel um Platz 3', 'Verlierer HF 1', 'Verlierer HF 2'],
    ['Finale', 'Sieger HF 1', 'Sieger HF 2']
  ]
};
