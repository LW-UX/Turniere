function dartLiveView(panel) {
  let timer;
  let previousStand = '';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function render(rounds, shared) {
    clearTimeout(timer);
    const match = rounds && matchWindow(rounds).find(slot => slot.current)?.match;
    if (!match?.dart && !shared) {
      panel.hidden = true;
      return;
    }

    const now = Date.now();
    const stand = shared ?? publishedDartScore(match.dart, now);
    const names = shared?.names ?? match.pairing.slice(0, 2);
    const label = shared
      ? shared.group === 'TEST' ? dartTestLabel(shared.id) : shared.group ? 'Gruppe ' + shared.group
        : { semifinal: 'Halbfinale', placement: 'Spiel um Platz ' + shared.placement, final: 'Finale' }[shared.round]
      : matchLabel(match);
    const signature = JSON.stringify([label, names, stand]);
    if (signature !== previousStand) {
      previousStand = signature;
      const heading = element('header', undefined, 'heading-row heading-row--center heading-row--between');
      heading.append(element('h2', (stand.finished ? 'Endstand · ' : 'Live · ') + label),
        element('span', 'Leg ' + stand.leg, 'hint'));
      const score = element('div', undefined, 'dart-live-matchup');
      const legs = element('div', undefined, 'dart-live-legs');
      legs.append(element('strong', stand.legs.join(':'), 'score'), element('span', 'Legs', 'hint'));

      const players = names.map((name, i) => {
        const active = stand.active === i;
        const player = element('div', undefined, 'match-team dart-live-player');
        player.classList.toggle('dart-live-player-active', active);
        const turn = element('span', active ? 'Am Wurf' : undefined, 'dart-live-turn');
        player.append(element('strong', name), element('span', stand.rest[i], 'score dart-live-rest'),
          element('span', 'Restpunkte', 'hint'), turn);
        return player;
      });
      score.append(players[0], legs, players[1]);
      panel.replaceChildren(heading, score);
    }
    panel.hidden = false;

    const publishAt = match?.dart?.session.live?.publishAt ?? 0;
    if (!shared && publishAt > now) timer = setTimeout(() => render(rounds), publishAt - now);
  }

  return render;
}
