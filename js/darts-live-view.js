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

// Zählt die Restpunkte herunter und dreht beim Leggewinn die Legzahl einmal um. Der Stand bleibt über neu aufgebaute Ansichten erhalten.
function dartScoreMotion() {
  const duration = 900;
  const flipDuration = 700;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let match, leg, sides = [], legs = [], frame;

  function draw(now) {
    let running = false;
    for (const side of sides) {
      const progress = Math.min(1, Math.max(0, (now - side.start) / duration));
      side.value = Math.round(side.to + (side.from - side.to) * (1 - progress) ** 3);
      side.digits.textContent = side.value;
      if (progress < 1) running = true;
    }
    for (const { node, from, to, start } of legs) {
      const progress = Math.min(1, Math.max(0, (now - start) / flipDuration));
      const angle = 90 * (1 - Math.cos(Math.PI * progress));
      // Auf der Kante wechselt die Zahl, damit die Rückseite nicht gespiegelt erscheint.
      const text = String(angle < 90 ? from : to);
      if (node.textContent !== text) node.textContent = text;
      node.style.transform = progress < 1 ? `perspective(4em) rotateY(${angle < 90 ? angle : angle - 180}deg)` : '';
      if (progress < 1) running = true;
    }
    frame = running ? requestAnimationFrame(draw) : undefined;
  }

  function show(nodes, legNodes, stand) {
    cancelAnimationFrame(frame);
    const now = performance.now();
    const currentLeg = JSON.stringify([stand.id, stand.leg]);
    const previous = leg === currentLeg ? sides : [];
    leg = currentLeg;
    const previousLegs = match === stand.id ? legs : [];
    match = stand.id;
    legs = legNodes.map((node, i) => {
      const to = stand.legs[i];
      const side = previousLegs[i];
      if (side?.to === to) return { ...side, node };
      const flips = side && to > side.to && !reducedMotion.matches;
      return { node, from: flips ? side.to : to, to, start: flips ? now : -Infinity };
    });
    sides = nodes.map((node, i) => {
      const to = stand.rest[i];
      let side = previous[i];
      if (side?.to !== to) {
        // Neue Legs und zurückgenommene Aufnahmen springen direkt auf den höheren Stand.
        const counts = side && to < side.value && !reducedMotion.matches;
        side = { from: counts ? side.value : to, to, start: counts ? now : -Infinity };
      }
      // Screenreader erhalten nur den Endwert, nicht jeden Zwischenschritt.
      const label = to + ' Restpunkte';
      if (node.lastChild?.textContent === label) return { ...side, digits: node.firstChild };
      const digits = document.createElement('span');
      digits.setAttribute('aria-hidden', 'true');
      const announcement = document.createElement('span');
      announcement.className = 'dart-history-announcement';
      announcement.textContent = label;
      node.replaceChildren(digits, announcement);
      return { ...side, digits };
    });
    draw(now);
  }

  function reset() {
    cancelAnimationFrame(frame);
    match = leg = undefined;
    sides = [];
    legs = [];
  }

  return { show, reset };
}

function dartLiveMatchup(stand, names, element, motion, showNicknames = false) {
  const starter = showNicknames ? liveLegStarter(stand) : null;
  const score = element('span', undefined, 'dart-live-matchup');
  const legs = element('span', undefined, 'dart-live-legs');
  const legCounts = stand.legs.map(() => element('span', undefined, 'dart-live-leg'));
  const legScore = element('strong', undefined, 'score');
  legScore.append(legCounts[0], ':', legCounts[1]);
  legs.append(legScore, element('span', 'Legs', 'hint'));
  const rests = [];
  const players = names.map((name, i) => {
    const active = stand.active === i;
    const player = element('span', undefined, 'dart-live-player');
    player.classList.toggle('dart-live-player-active', active);
    const label = element('strong', name, showNicknames ? 'bill-name' : undefined);
    if (starter === i) label.append(dartStarterMarker(element));
    player.append(label);
    if (showNicknames) player.append(element('span', dartNicknames.get(name), 'player-nickname'));
    const rest = element('span', undefined, 'score dart-live-rest');
    rests.push(rest);
    player.append(rest);
    if (!showNicknames) player.append(element('span', 'Restpunkte', 'hint'));
    player.append(element('span', active ? 'Am Wurf' : undefined, 'dart-live-turn'));
    return player;
  });
  score.append(players[0], legs, players[1]);
  motion.show(rests, legCounts, stand);
  return score;
}

function dartLiveView(panel) {
  let previousStand = '';
  const motion = dartScoreMotion();

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function render(stand) {
    if (!stand) {
      panel.hidden = true;
      return;
    }

    const names = stand.names;
    const label = stand.group === 'TEST' ? dartTestLabel(stand.id) : stand.group ? 'Gruppe ' + stand.group
      : { semifinal: 'Halbfinale', placement: 'Spiel um Platz ' + stand.placement, final: 'Finale' }[stand.round];
    const signature = JSON.stringify([label, names, stand]);
    if (signature !== previousStand) {
      previousStand = signature;
      const heading = element('span', undefined, 'heading-row heading-row--center heading-row--between');
      const title = element('strong', undefined, 'dart-live-title');
      title.append(dartLiveLabel(stand), ' · ' + label);
      heading.append(title, element('span', 'Leg ' + stand.leg, 'hint'));
      panel.replaceChildren(heading, dartLiveMatchup(stand, names, element, motion));
    }
    panel.hidden = false;
  }

  return render;
}
