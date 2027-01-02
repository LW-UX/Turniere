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
  const games = new Map();

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function render(stands) {
    for (const id of games.keys()) if (!stands.some(stand => stand.id === id)) games.delete(id);
    const blocks = stands.map(renderGame);
    if (blocks.length !== panel.children.length || blocks.some((block, i) => block !== panel.children[i])) {
      panel.replaceChildren(...blocks);
    }
    panel.hidden = !stands.length;
  }

  function renderGame(stand) {
    const names = stand.names;
    const label = stand.group === 'TEST' ? dartTestLabel(stand.id) : stand.group ? 'Gruppe ' + stand.group
      : { semifinal: 'Halbfinale', placement: 'Spiel um Platz ' + stand.placement, final: 'Finale' }[stand.round];
    const signature = JSON.stringify([label, names, stand]);
    if (!games.has(stand.id)) games.set(stand.id, { block: element('span', undefined, 'dart-live-game') });
    const game = games.get(stand.id);
    if (signature !== game.signature) {
      game.signature = signature;
      const heading = element('span', undefined, 'heading-row heading-row--center heading-row--between');
      const title = element('strong', undefined, 'dart-live-title');
      title.append(dartLiveLabel(stand), ' · ' + label);
      heading.append(title, element('span', 'Leg ' + stand.leg, 'hint'));
      game.block.replaceChildren(heading, dartLiveMatchup(stand, names, element));
    }
    return game.block;
  }

  return render;
}
