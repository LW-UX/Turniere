function dartLiveLabel(stand) {
  if (stand.finished) return 'Endstand';
  const label = document.createElement('span');
  label.className = 'mc-score-live';
  const dot = document.createElement('span');
  dot.className = 'mc-score-live-dot';
  dot.setAttribute('aria-hidden', 'true');
  dot.textContent = '●';
  label.append(dot, 'Live');
  return label;
}

function dartStarterMarker(element) {
  const marker = element('span', undefined, 'arena-starter');
  marker.title = 'Anwurf im aktuellen Leg';
  marker.append(element('span', marker.title, 'dart-history-announcement'),
    document.querySelector('#dart-throw-icon').content.cloneNode(true));
  return marker;
}

function dartLiveMatchup(stand, names, element, showNicknames = false) {
  const starter = showNicknames ? liveLegStarter(stand) : null;
  const score = element('span', undefined, 'dart-live-matchup');
  const legs = element('span', undefined, 'dart-live-legs');
  legs.append(element('strong', stand.legs.join(':'), 'score'), element('span', 'Legs', 'hint'));
  const players = names.map((name, i) => {
    const active = stand.active === i;
    const player = element('span', undefined, 'dart-live-player');
    player.classList.toggle('dart-live-player-active', active);
    const label = element('strong', name, showNicknames ? 'bill-name' : undefined);
    if (starter === i) label.append(dartStarterMarker(element));
    player.append(label);
    if (showNicknames) player.append(element('span', dartNicknames.get(name), 'player-nickname'));
    const rest = element('span', stand.rest[i], 'score dart-live-rest');
    rest.setAttribute('aria-label', stand.rest[i] + ' Restpunkte');
    player.append(rest);
    if (!showNicknames) player.append(element('span', 'Restpunkte', 'hint'));
    player.append(element('span', active ? 'Am Wurf' : undefined, 'dart-live-turn'));
    return player;
  });
  score.append(players[0], legs, players[1]);
  return score;
}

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
      const heading = element('span', undefined, 'heading-row heading-row--center heading-row--between');
      const title = element('strong', undefined, 'dart-live-title');
      title.append(dartLiveLabel(stand), ' · ' + label);
      heading.append(title, element('span', 'Leg ' + stand.leg, 'hint'));
      panel.replaceChildren(heading, dartLiveMatchup(stand, names, element));
    }
    panel.hidden = false;

    const publishAt = match?.dart?.session.live?.publishAt ?? 0;
    if (!shared && publishAt > now) timer = setTimeout(() => render(rounds), publishAt - now);
  }

  return render;
}
