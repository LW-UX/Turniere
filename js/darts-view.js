const formatDartAverage = value => value == null ? '–' : value.toLocaleString('de-DE', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});
const formatDartPercent = value => value == null ? '–'
  : value.toLocaleString('de-DE', { style: 'percent', maximumFractionDigits: 1 });
const formatDartCheckoutRate = stats => stats.checkoutRate == null ? '–'
  : formatDartPercent(stats.checkoutRate) + ' (' + stats.checkouts + '/' + stats.doubleAttempts + ')';

function dartsView({ element, onChange, saveShared }) {
  const dialog = document.querySelector('#dart-counter');
  const body = dialog.querySelector('.dart-body');
  const settings = dialog.querySelector('#dart-settings');
  const settingsButton = dialog.querySelector('.dart-settings-control');
  const closeButton = dialog.querySelector('.dart-header-actions form[method="dialog"] button');
  const throwIcon = document.querySelector('#dart-throw-icon');
  const title = dialog.querySelector('#dart-counter-title');
  const meta = dialog.querySelector('.dart-meta');
  const matchup = dialog.querySelector('.dart-header-matchup');
  const feedback = dialog.querySelector('.dart-feedback');
  const inputModeKey = 'turniere:dart-input-mode';
  let event, match, session, state, mode, starter, busy, pendingRunId, sharedStats, opener;
  let digits, fields, ring, useRest, confirmation;
  let summaryTab, detailsOnly, detailsSignature, detailsTimer;

  function clearInput() {
    digits = '';
    fields = [];
    ring = 1;
    useRest = false;
    confirmation = null;
  }

  function button(label, action, { key, kind = '', disabled = false, pressed } = {}) {
    const control = element('button', label, 'secondary-button' + (kind ? ' ' + kind : ''));
    control.type = 'button';
    control.disabled = disabled;
    if (key) control.dataset.dartKey = key;
    if (pressed !== undefined) control.setAttribute('aria-pressed', String(pressed));
    control.onclick = action;
    return control;
  }

  function switcher(label, options) {
    const control = element('div', undefined, 'toggle dart-toggle');
    control.setAttribute('role', 'group');
    control.setAttribute('aria-label', label);
    for (const [text, action, active, key] of options) {
      const item = button(text, action, { pressed: active, key });
      item.classList.toggle('active', active);
      control.append(item);
    }
    return control;
  }

  function note(message = '') {
    feedback.textContent = message;
  }

  function redraw(focusKey) {
    const active = document.activeElement;
    const activeTab = detailsOnly && body.contains(active) ? active.id : null;
    const scrollTop = dialog.scrollTop;
    const previous = focusKey ?? active?.dataset.dartKey;
    const confirmed = !!session?.finishedAt;
    if (confirmed) settings.hidden = true;
    const showSettings = !settings.hidden;
    body.hidden = showSettings;
    settingsButton.hidden = confirmed || detailsOnly;
    settingsButton.disabled = !!confirmation;
    settingsButton.setAttribute('aria-expanded', String(showSettings));
    closeButton.setAttribute('aria-label', showSettings ? 'Einstellungen schließen'
      : confirmed || detailsOnly ? 'Partiedetails schließen' : 'Dartzähler schließen');
    body.classList.toggle('dart-live-body', !!state?.leg);
    body.replaceChildren();
    settings.replaceChildren();
    const stand = detailsOnly && !isPlayed(match) ? publishedStand() : null;
    renderMatchup(stand);
    const panel = showSettings ? settings : body;
    if (detailsOnly && !isPlayed(match)) renderMatchDetails(stand);
    else if (showSettings) renderSettings();
    else if (!session) renderSetup();
    else if (confirmation?.reset) renderConfirmation(body);
    else if (state.finished) renderSummary();
    else renderCounter();
    if (detailsOnly) {
      if (activeTab) document.getElementById(activeTab)?.focus({ preventScroll: true });
      dialog.scrollTop = scrollTop;
    }
    if (previous) {
      const buttons = [...panel.querySelectorAll('[data-dart-key]:enabled')];
      const target = buttons.find(control => control.dataset.dartKey === previous)
        ?? (state?.finished ? buttons.find(control => control.dataset.dartKey === 'done') : null)
        ?? (panel.contains(active) ? null : buttons[0]);
      target?.focus({ preventScroll: true });
    }
  }

  function changeMode(value) {
    if (mode === value) return;
    if (digits || fields.length) {
      note('Bitte die aktuelle Eingabe erst speichern oder löschen.');
      return;
    }
    mode = value;
    try { localStorage.setItem(inputModeKey, mode); }
    catch { /* The selected mode still applies to the open counter. */ }
    clearInput();
    note();
    redraw();
  }

  function showSettings(open) {
    if (busy) return;
    settings.hidden = !open;
    note();
    redraw(open ? 'mode-' + mode : undefined);
    dialog.scrollTop = 0;
    if (!open) settingsButton.focus({ preventScroll: true });
  }

  function renderSettings() {
    const heading = element('h3', 'Einstellungen');
    heading.id = 'dart-settings-title';
    const modeSection = element('section', undefined, 'dart-setting-group');
    modeSection.append(element('h4', 'Eingabemodus'), switcher('Eingabemodus', [
      ['Aufnahmesumme', () => changeMode('sum'), mode === 'sum', 'mode-sum'],
      ['Einzeldart', () => changeMode('single'), mode === 'single', 'mode-single']
    ]));
    settings.append(heading, modeSection);
    if (session && !session.visits.length) {
      const names = session.names;
      const starterSection = element('section', undefined, 'dart-setting-group');
      const selection = switcher('Anwurf im ersten Leg',
        names.map((name, i) => [name,
          () => {
            if (session.starter === i) return;
            if (digits || fields.length) {
              note('Bitte die aktuelle Eingabe erst löschen.');
              return;
            }
            save(current => ({ ...current, starter: i }), 'starter-' + i);
          }, session.starter === i, 'starter-' + i]));
      selection.classList.add('dart-starter-selection');
      starterSection.append(element('h4', 'Anwurf im ersten Leg'), selection);
      settings.append(starterSection);
    }
    if (session) {
      settings.append(button('Partie zurücksetzen', () => {
        settings.hidden = true;
        confirmation = { reset: true };
        note();
        redraw('confirm-cancel');
      }, { kind: 'dart-danger', key: 'reset' }));
    }
    settings.append(button('Zurück zum Dartzähler', () => showSettings(false), { key: 'settings-back' }));
  }

  function loadMatch(game) {
    match = game;
    session = game.dart?.session ?? null;
    state = game.dart?.state ?? null;
    sharedStats = game.fixture?.statistics?.match ?? null;
    if (!session && isPlayed(game)) {
      session = { names: game.pairing.slice(0, 2), finishedAt: true };
      state = { finished: true, score: game.pairing.slice(2), legs: [] };
    }
  }

  function open(tournament, game, trigger, details = false) {
    event = tournament;
    opener = trigger;
    detailsOnly = details;
    detailsSignature = undefined;
    loadMatch(game);
    summaryTab = 'statistics';
    pendingRunId = null;
    starter = session?.starter ?? 0;
    mode = 'sum';
    try { if (localStorage.getItem(inputModeKey) === 'single') mode = 'single'; }
    catch { /* Use the default mode when browser storage is unavailable. */ }
    settings.hidden = true;
    busy = false;
    clearInput();
    note();
    title.textContent = matchLabel(game);
    meta.textContent = [tournament.title, tournament.dartPreview && 'Lokaler Test', tournament.startPoints && tournament.startPoints + ' Double Out',
      'Best of ' + (game.winsNeeded * 2 - 1)].filter(Boolean).join(' · ');
    redraw();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function refreshDetails(tournament) {
    if (!dialog.open || !detailsOnly || tournament.id !== event.id) return;
    const games = [...matchesInOrder(displayRounds(tournament)), ...dartTestMatches(tournament)];
    const game = games.find(item => item.number === match.number);
    if (!game || !match.pairing.slice(0, 2).every((name, i) => name === game.pairing[i])) return;
    const live = tournament.dartOnline?.live;
    const stand = live?.id === game.fixture?.id ? live : null;
    const priorGames = isPlayed(game) || stand || game.dart ? null
      : games.filter(item => isPlayed(item) && item.pairing.slice(0, 2).some(name => game.pairing.slice(0, 2).includes(name)))
        .map(item => [item.pairing, item.fixture?.statistics, item.dart?.session]);
    const signature = JSON.stringify([game.pairing, game.dart?.session, game.fixture?.statistics, stand, priorGames]);
    if (signature === detailsSignature) return;
    detailsSignature = signature;
    clearTimeout(detailsTimer);
    event = tournament;
    loadMatch(game);
    redraw();
  }

  async function saveOnline(change) {
    const next = change(session);
    const nextState = next && replayDarts(event.startPoints, match.winsNeeded, next);
    if (next && (!nextState || next.finishedAt && !nextState.finished)) return { error: 'Die Aufnahme ist ungültig.' };
    const runId = session?.runId ?? (pendingRunId ??= crypto.randomUUID());
    const revision = (session?.revision ?? 0) + 1;
    const status = !next ? 'cancelled' : next.finishedAt ? 'finished' : 'active';
    const result = await saveShared(match.fixture, runId, revision, status, next ?? session);
    if (result.saved) return { current: next && { ...next, runId, revision }, state: nextState };
    return { error: ({
      forbidden: 'Bitte mit deinem Spielerzugang im Profil anmelden.',
      another_live: 'Es läuft bereits eine andere Partie.',
      fixture_changed: 'Die Paarung hat sich geändert. Öffne den Dartzähler erneut.',
      conflict: 'Der Stand wurde auf einem anderen Gerät geändert. Öffne den Dartzähler erneut.',
      closed: 'Die Partie ist bereits abgeschlossen.',
      invalid_score: 'Die Aufnahme ist ungültig.'
    })[result.error] ?? 'Der gemeinsame Spielstand konnte nicht gespeichert werden.' };
  }

  async function save(change, focusKey) {
    if (busy) return;
    busy = true;
    dialog.setAttribute('aria-busy', 'true');
    try {
      const saved = await (event.dartOnline ? saveOnline(change) : withDartStorageLock(event, () => {
        const sessions = readDartSessions(event);
        const games = matchesInOrder(scheduleFor({ ...event, dartSessions: sessions }));
        const fresh = games.find(game => game.number === match.number);
        if (!fresh || fresh.winsNeeded !== match.winsNeeded || !match.pairing.slice(0, 2).every((name, i) => name === fresh.pairing[i])) {
          return { error: 'Diese Paarung hat sich geändert. Öffne den Dartzähler erneut aus dem Spielplan.' };
        }
        const current = fresh.dart?.session ?? null;
        if (JSON.stringify(current) !== JSON.stringify(session)) {
          return { current, state: fresh.dart?.state, error: 'Der Spielstand wurde in einem anderen Tab geändert.' };
        }
        if (isPlayed(fresh)) return { error: 'Das Ergebnis ist bereits gespeichert.' };
        if (!current && games.some(game => game.dart && !isPlayed(game))) {
          return { error: 'Es läuft bereits eine andere Partie.' };
        }
        const next = change(current);
        const nextState = next && replayDarts(event.startPoints, fresh.winsNeeded, next);
        if (next && (!nextState || (next.finishedAt && !nextState.finished))) return { error: 'Die Aufnahme ist ungültig.' };
        const now = Date.now();
        if (next) next.live = next.finishedAt ? undefined : scheduleDartLiveScore(fresh.dart, nextState, now);
        // Beim Zurücksetzen bleibt nur der Tippschluss für diese Paarung gespeichert.
        sessions[fresh.number] = next ?? {
          names: current.names, startPoints: current.startPoints, winsNeeded: current.winsNeeded, tipsClosed: true
        };
        localStorage.setItem(dartStorageKey(event), JSON.stringify(sessions));
        return { current: next, state: nextState };
      }));
      if ('current' in saved) {
        session = saved.current;
        state = saved.state;
        clearInput();
        onChange(event);
        redraw(focusKey);
      }
      note(saved.error);
      return !saved.error;
    } catch {
      note(event.dartOnline ? 'Keine Verbindung zum gemeinsamen Spielstand. Bitte erneut versuchen.'
        : 'Der Spielstand konnte im Browser nicht gespeichert werden.');
      return false;
    } finally {
      busy = false;
      dialog.removeAttribute('aria-busy');
    }
  }

  function renderSetup() {
    const names = match.pairing.slice(0, 2);
    const selection = switcher('Anwurf im ersten Leg', names.map((name, i) => [
      name, () => { starter = i; redraw(); }, starter === i, 'starter-' + i
    ]));
    selection.classList.add('dart-starter-selection');
    body.append(element('h3', 'Wer hat das Ausbullen gewonnen?'),
      selection,
      element('p', match.closed ? 'Die Tippabgabe für diese Partie ist bereits geschlossen.'
        : 'Mit dem Start schließt die Tippabgabe für diese Partie.', 'hint'),
      button('Partie starten', () => save(() => ({
        names, startPoints: event.startPoints, winsNeeded: match.winsNeeded, starter,
        startedAt: Date.now(), visits: []
      }), 'undo'), { kind: 'dart-primary', key: 'start' }));
  }

  function playerBoards(pending) {
    const currentLeg = state.leg;
    const allLegs = [...state.legs, currentLeg];
    const grid = element('div', undefined, 'dart-boards');
    session.names.forEach((name, i) => {
      const active = i === state.active;
      const player = element('section', undefined, 'dart-board' + (active ? ' dart-board-active' : ''));
      const label = element('h3', name, 'dart-player');
      label.append(element('small', active ? 'Am Wurf' : ' ', 'dart-turn'));
      const visits = currentLeg.visits.filter(visit => visit.player === i);
      const leg = dartStats([currentLeg], i);
      const game = dartStats(allLegs, i);
      const last = visits.at(-1);
      const left = currentLeg.rest[i];
      const rest = active ? (pending?.rest ?? sumPreview(left)) : left;
      const enteredDarts = active && pending ? fields.length : 0;
      const dartsLeft = active && pending?.bust ? 0 : 3 - enteredDarts;
      const thrown = visits.reduce((total, visit) => total + (visit.thrown ?? visit.darts), enteredDarts);
      const round = Math.max(1, visits.length + Number(active));
      const finish = checkoutGuide(rest, dartsLeft);
      const stats = element('div', undefined, 'dart-board-stats');
      const counts = element('div', undefined, 'dart-board-counts');
      counts.append(element('span', 'High ' + (last ? leg.highScore : '–')),
        element('span', 'Rd. ' + round), element('span', 'Darts ' + thrown));
      stats.append(element('span', 'Avg. ' + formatDartAverage(leg.average) + ' / ' + formatDartAverage(game.average)),
        counts);
      player.append(label, element('strong', rest, 'dart-rest'),
        element('span', last ? 'Zuletzt ' + last.points : ' ', 'dart-last'),
        finish, stats);
      grid.append(player);
    });
    const legScore = element('div', undefined, 'dart-leg-score');
    legScore.append(element('strong', state.score[0]), element('span', 'LEGS · LEG ' + (state.legs.length + 1)), element('strong', state.score[1]));
    return [grid, legScore];
  }

  function checkoutGuide(remaining, dartsLeft) {
    const box = element('div', undefined, 'dart-finish');
    if (!dartsLeft || remaining === 0 || remaining > 170) return box;
    const options = checkoutOptions(remaining, dartsLeft);
    if (!options.length) {
      box.append(element('span', 'Kein Finish', 'hint'));
      return box;
    }
    const unique = new Set([options[0].slice().sort().join(' ')]);
    const alternatives = [];
    for (const route of options.slice(1)) {
      const key = route.slice().sort().join(' ');
      if (unique.has(key) || route.length > options[0].length) continue;
      unique.add(key);
      alternatives.push(route.map(dartLabel).join(' · '));
      if (alternatives.length === 2) break;
    }
    const route = options[0].map(dartLabel).join(' · ');
    if (alternatives.length) {
      const details = element('details');
      const summary = element('summary', route);
      summary.setAttribute('aria-label', 'Checkout ' + route + ', Alternativen anzeigen');
      details.append(summary, ...alternatives.map(option => element('span', option, 'dart-finish-alternative')));
      box.append(details);
    } else {
      box.append(element('strong', route));
    }
    return box;
  }

  function renderCounter() {
    const left = state.leg.rest[state.active];
    const pending = mode === 'single' ? dartOutcome(left, fields) : null;
    const turn = element('div', undefined, 'dart-input-area');
    if (confirmation) {
      renderConfirmation(turn);
    } else if (mode === 'sum') {
      renderSum(turn);
    } else {
      renderFields(turn, pending);
    }
    body.append(...playerBoards(pending), turn);
  }

  function renderConfirmation(turn) {
    const choices = element('div', undefined, 'dart-confirmation');
    if (confirmation.reset) {
      choices.append(element('h3', 'Partie zurücksetzen?'),
        element('p', 'Alle Aufnahmen werden gelöscht. Die Partie kann im Spielplan neu gestartet werden. Abgegebene Tipps bleiben gespeichert und die Tippabgabe bleibt geschlossen.', 'hint'),
        button('Partie zurücksetzen', async () => {
          if (await save(() => null, 'start')) dialog.close();
        },
          { kind: 'dart-danger', key: 'confirm-delete' }));
    } else {
      choices.classList.add('dart-confirmation--attempts');
      const attempts = element('div', undefined, 'dart-attempt-options');
      attempts.append(...confirmation.visits.map(visit => {
        const { doubleAttempts: count } = visit;
        return button(count + (count === 1 ? ' Dart' : ' Darts'), () => record(visit),
          { key: 'double-attempts-' + count });
      }));
      choices.append(element('h3', 'Wie viele Darts aufs Doppel?'), attempts);
    }
    const cancel = button('Abbrechen', cancelConfirmation, { key: 'confirm-cancel' });
    if (!confirmation.reset) cancel.className = 'text-link';
    choices.append(cancel);
    turn.append(choices);
  }

  function cancelConfirmation() {
    const { reset, returnKey } = confirmation;
    confirmation = null;
    note();
    if (reset) showSettings(true);
    else redraw(returnKey ?? (digits ? 'submit' : 'checkout-open'));
  }

  function inputDisplay(score, { hits, label = 'Aufnahme' } = {}) {
    const display = element('div', undefined, 'dart-input-display');
    const output = element('output');
    output.setAttribute('aria-label', label);
    output.append(element('span', score, 'dart-input-score'));
    if (hits) {
      display.classList.add('dart-input-display--fields');
      for (let i = 0; i < 3; i++) {
        output.append(element('span', hits[i] ? ' ' + hits[i] : undefined, 'dart-input-hit'));
      }
    }
    display.append(output);
    return display;
  }

  function inputBar(display, action) {
    const bar = element('div', undefined, 'dart-input-bar');
    const back = button('Rückgängig', undo, {
      key: 'undo', disabled: !session.visits.length && !fields.length && !digits.length
    });
    bar.append(back, display);
    if (action) bar.append(action);
    return bar;
  }

  function inputDigit(value) {
    if (busy || digits.length === 3) return;
    digits = String(Number(digits + value));
    note();
    redraw();
  }

  function enteredTotal(remaining, asRest = useRest, score = digits) {
    return asRest ? remaining - Number(score) : Number(score);
  }

  function sumPreview(remaining) {
    if (confirmation) return confirmation.rest;
    if (!digits) return remaining;
    const total = enteredTotal(remaining);
    if (total === remaining && checkoutLengths(remaining).length) return 0;
    return evaluateVisit(remaining, { total })?.rest ?? remaining;
  }

  function submitSum(asRest = useRest, score = digits, returnKey = 'submit') {
    if (busy) return;
    const remaining = state.leg.rest[state.active];
    if (score === '') {
      const lengths = checkoutLengths(remaining);
      if (lengths.length) return confirmCheckout(remaining, lengths, returnKey);
      return;
    }
    const total = enteredTotal(remaining, asRest, score);
    if (!visitTotals.has(total)) {
      note(asRest ? 'Dieser Restscore ist mit einer Aufnahme nicht erreichbar.' : 'Diese Summe ist mit drei Darts nicht möglich.');
      return;
    }
    if (total === remaining) {
      const lengths = checkoutLengths(remaining);
      if (lengths.length) return confirmCheckout(total, lengths, returnKey);
    }
    return prepareVisit({ total }, returnKey);
  }

  function confirmCheckout(total, lengths, returnKey) {
    const visits = Array.from(checkoutDartsByDoubleAttempts(total, lengths), ([doubleAttempts, checkoutDarts]) =>
      ({ total, checkoutDarts, doubleAttempts }));
    confirmAttempts(visits, 0, returnKey);
  }

  function renderSum(turn) {
    const left = state.leg.rest[state.active];
    const canCheckout = !digits && !useRest && checkoutLengths(left).length;
    const display = inputDisplay(digits || '–', { label: useRest ? 'Neuer Restscore' : 'Aufnahme' });
    const action = canCheckout
      ? button('Checkout', () => submitSum(false, '', 'checkout-open'), { key: 'checkout-open', kind: 'dart-primary' })
      : button(useRest ? 'Aufnahme' : 'Restscore', () => {
        if (digits && !useRest) submitSum(true, digits, 'rest');
        else { useRest = !useRest; note(); redraw(); }
      }, { key: 'rest' });
    turn.append(inputBar(display, action));
    const grid = element('div', undefined, 'dart-keys dart-keys-sum');
    function preset(score) {
      return button(score, () => submitSum(false, score, 'preset-' + score),
        { key: 'preset-' + score, kind: 'dart-quick-key', disabled: useRest });
    }
    for (const [row, [low, high]] of [[26, 60], [41, 85], [45, 100]].entries()) {
      grid.append(preset(low));
      for (const digit of [row * 3 + 1, row * 3 + 2, row * 3 + 3]) {
        grid.append(button(digit, () => inputDigit(digit), { key: 'digit-' + digit }));
      }
      grid.append(preset(high));
    }
    const footer = element('div', undefined, 'dart-keys dart-keys-footer');
    footer.append(button('Löschen', clearDraft, { key: 'clear' }),
      button('0', () => inputDigit(0), { key: 'digit-0' }),
      button(digits ? 'OK' : 'Kein Score', () => digits ? submitSum() : prepareVisit({ total: 0 }),
        { kind: digits ? 'dart-primary' : 'dart-no-score', key: 'submit' }));
    turn.append(grid, footer);
  }

  function selectField(number, fixedRing = ring) {
    if (busy) return;
    const left = state.leg.rest[state.active];
    const field = number ? ' SDT'[fixedRing] + number : 'MISS';
    if (!dartFields.has(field) || fields.length >= 3) return;
    const next = [...fields, field];
    if (!dartOutcome(left, next)) return;
    fields = next;
    ring = 1;
    note();
    redraw();
  }

  function renderFields(turn, outcome) {
    const locked = fields.length === 3 || outcome.bust || outcome.checkout;
    const display = inputDisplay(outcome.points, {
      hits: fields.map(dartLabel)
    });
    turn.append(inputBar(display));
    const ringNames = ['Single', 'Double', 'Triple'];
    const rings = switcher('Ring für den nächsten Dart', ringNames.map((name, i) => [
      name, () => { ring = i + 1; redraw(); }, ring === i + 1, 'ring-' + (i + 1)
    ]));
    rings.classList.add('dart-ring-picker');
    turn.append(rings);
    const grid = element('div', undefined, 'dart-keys dart-keys-fields');
    const multiplier = ring > 1 ? ringNames[ring - 1] : '';
    for (let number = 1; number <= 20; number++) {
      const key = button(undefined, () => selectField(number), { key: 'field-' + number, disabled: locked });
      const label = element('span', number, 'dart-field-number');
      if (multiplier) {
        const prefix = element('span', multiplier[0], 'dart-field-prefix');
        prefix.setAttribute('aria-hidden', 'true');
        label.prepend(prefix);
        key.setAttribute('aria-label', multiplier + ' ' + number);
      }
      key.append(label);
      grid.append(key);
    }
    const extras = element('div', undefined, 'dart-extra-keys');
    extras.append(button('25', () => selectField(25, 1), { key: 'outer-bull', disabled: locked }),
      button('Bull', () => selectField(25, 2), { key: 'bull', disabled: locked }),
      button('Miss', () => selectField(0), { key: 'miss', disabled: locked }),
      button('Löschen', clearDraft, { key: 'clear' }),
      button(outcome.checkout ? 'Check' : 'OK', () => prepareVisit({ fields: [...fields] }),
        { key: 'submit', kind: 'dart-primary', disabled: !locked }));
    turn.append(grid, extras);
  }

  function clearDraft() {
    clearInput();
    note();
    redraw();
  }

  function undo() {
    if (busy) return;
    if (fields.length || digits) {
      fields.pop();
      digits = digits.slice(0, -1);
      ring = 1;
      note();
      redraw();
    } else if (session.visits.length) {
      save(current => ({ ...current, visits: current.visits.slice(0, -1) }), 'undo');
    }
  }

  function prepareVisit(visit, returnKey = 'submit') {
    if (busy) return;
    const remaining = state.leg.rest[state.active];
    const outcome = evaluateVisit(remaining, visit);
    if (!outcome) return;
    const options = doubleAttemptOptions(remaining, visit, outcome);
    if (options.at(-1) === 0) return record({ ...visit, doubleAttempts: 0 });
    const visits = options.map(doubleAttempts => ({ ...visit, doubleAttempts }));
    confirmAttempts(visits, outcome.rest, returnKey);
  }

  function confirmAttempts(visits, rest, returnKey) {
    confirmation = { visits, rest, returnKey };
    note();
    redraw('double-attempts-' + visits[0].doubleAttempts);
  }

  async function record(visit) {
    const outcome = evaluateVisit(state.leg.rest[state.active], visit);
    if (!outcome) return;
    const done = await save(current => ({ ...current, visits: [...current.visits, visit] }), 'submit');
    if (done && outcome.checkout && !state.finished) {
      note('Leg beendet. ' + session.names[state.active] + ' beginnt das nächste Leg.');
    }
  }

  function publishedStand() {
    const live = event.dartOnline?.live;
    return event.dartOnline ? (live && live.id === match.fixture?.id ? live : null)
      : match.dart ? publishedDartScore(match.dart) : null;
  }

  function renderMatchup(stand) {
    matchup.hidden = !!state?.leg && !detailsOnly && settings.hidden && !confirmation?.reset;
    if (matchup.hidden) return;
    const names = session?.names ?? match.pairing.slice(0, 2);
    if (stand) {
      const status = element('h3', undefined, 'dart-live-status');
      status.append(dartLiveLabel(stand), ' · Leg ' + stand.leg);
      matchup.replaceChildren(status, dartLiveMatchup(stand, names, element, true));
      return;
    }

    const score = element('div', undefined, 'dart-final-score');
    const result = element('div', undefined, 'dart-final-result');
    const showScore = state && (!detailsOnly || state.finished);
    result.append(element(showScore ? 'strong' : 'span', showScore ? state.score.join(':') : 'vs.', 'dart-result-value'));
    if (showScore || (detailsOnly && names.some(name => dartNicknames.get(name)))) {
      result.append(element('span', showScore ? 'Legs' : undefined, 'hint'));
    }
    const players = names.map(name => {
      const side = element('div', undefined, 'dart-matchup-player');
      side.append(element('span', name, 'bill-name'));
      if (detailsOnly) side.append(element('span', dartNicknames.get(name), 'player-nickname'));
      return side;
    });
    score.append(players[0], result, players[1]);
    matchup.replaceChildren(score);
  }

  function liveHistory(stand) {
    if (!session?.visits) {
      return [element('p', 'Der Aufnahmeverlauf ist für angemeldete, zählberechtigte Teilnehmer verfügbar.', 'hint')];
    }
    // Die Zählsitzung kann dem veröffentlichten Stand um mehrere Aufnahmen voraus sein.
    const count = stand.statistics?.match?.reduce((sum, side) => sum + (side?.visits ?? 0), 0) ?? 0;
    const published = replayDarts(event.startPoints, match.winsNeeded, {
      starter: session.starter, visits: session.visits.slice(0, count)
    });
    const current = published?.leg ?? published?.legs.at(-1);
    if (!current || count > session.visits.length || published.active !== stand.active ||
        stand.rest.some((rest, i) => rest !== current.rest[i] || stand.legs[i] !== published.score[i])) {
      return [element('p', 'Der Spielverlauf wird aktualisiert …', 'hint')];
    }
    const history = published.legs.map(legHistory);
    if (published.leg) {
      history.push(legHistory({ ...published.leg, score: published.score }, history.length));
      if (!published.leg.visits.length) {
        history.push(element('p', 'Noch keine Aufnahme in diesem Leg.', 'hint'));
      }
    }
    return history;
  }

  function renderMatchDetails(stand) {
    const names = match.pairing.slice(0, 2);
    if (stand) {
      const stats = stand.statistics?.match?.map(side => side ? combineDartStats([side]) : null);
      const statistics = stats?.some(Boolean) ? matchStats(names, stats)
        : [element('p', 'Für diese Partie sind noch keine Live-Wurfstatistiken verfügbar.', 'hint')];
      summaryTabs(statistics, liveHistory(stand));
      const publishAt = event.dartOnline ? 0 : match.dart.session.live?.publishAt;
      if (publishAt > Date.now()) detailsTimer = setTimeout(() => redraw(), publishAt - Date.now());
    } else {
      const players = tournamentStats(event).players;
      const stats = names.map(name => players.find(row => row.name === name)?.darts ?? null);
      body.append(element('h3', 'Spielervergleich vor der Partie'));
      if (!stats.some(Boolean)) body.append(element('p', 'Für diese Spieler liegen noch keine Wurfstatistiken vor.', 'hint'));
      body.append(...matchStats(names, stats));
    }
  }

  function statComparison(names, stats, title, metrics) {
    const table = element('table', undefined, 'dart-stat-comparison');
    table.createCaption().append(element('h3', title));
    const header = table.createTHead().insertRow();
    for (const [label, className] of [[names[0], 'dart-stat-side'], ['Kennzahl', undefined], [names[1], 'dart-stat-side']]) {
      const th = element('th', undefined, className);
      th.scope = 'col';
      th.append(element('span', label, 'dart-stat-column-label'));
      header.append(th);
    }

    const rows = table.createTBody();
    for (const [label, getValue, format, { lowerIsBetter, description, fillSingleValue } = {}] of metrics) {
      const values = stats.map(side => side == null ? null : getValue(side));
      const isRate = format === formatDartPercent;
      const row = rows.insertRow();
      const cells = values.map((value, i) => {
        const cell = element('td', (format ? format(value, stats[i]) : value) ?? '–', 'dart-stat-value');
        if (isRate && value != null) {
          cell.append(' ', element('small', stats[i].checkouts + '/' + stats[i].doubleAttempts));
        }
        return cell;
      });
      const th = element('th', label);
      th.scope = 'row';
      if (description) th.title = description;
      row.append(cells[0], th, cells[1]);

      const trackValues = fillSingleValue ? values.map(value => value ?? 0) : values;
      const total = (trackValues[0] ?? 0) + (trackValues[1] ?? 0);
      const comparable = trackValues.every(value => value != null);

      const visual = rows.insertRow();
      visual.setAttribute('aria-hidden', 'true');
      const cell = visual.insertCell();
      cell.colSpan = 3;
      const tracks = element('div', undefined, 'dart-stat-tracks');
      for (const [i, value] of trackValues.entries()) {
        const track = element('span', undefined, 'stat-track');
        const share = isRate ? (value ?? 0) : comparable && total > 0 ? value / total : 0;
        const other = trackValues[1 - i];
        const leading = lowerIsBetter ? value < other : value > other;
        track.style.setProperty('--share', share * 100 + '%');
        track.classList.toggle('is-leading', comparable && leading);
        tracks.append(track);
      }
      cell.append(tracks);
    }
    return table;
  }

  function matchStats(names, stats) {
    return [
      statComparison(names, stats, 'Wurfstatistik', [
        ['3-Dart-Average', side => side.average, formatDartAverage],
        ['Aufnahmen mit 180', side => side.bands[0]],
        ['Aufnahmen 100+', side => side.scores100],
        ['Aufnahmen 60–99', side => side.bands[4]],
        ['Aufnahmen bis 26', side => side.scores26OrLess, null, {
          lowerIsBetter: true,
          description: 'Aufnahmen mit mehr als 100 Punkten Rest vor dem Wurf, ohne erfolgreiche Checkouts'
        }],
        ['Checkout-Quote', side => side.checkoutRate, formatDartPercent],
        ['Höchstes Checkout', side => side.highestCheckout, null, { fillSingleValue: true }]
      ]),
      statComparison(names, stats, 'Weitere Wurfstatistiken', [
        ['First Nine Average', side => side.firstNineAverage, formatDartAverage],
        ['Highscore', side => side.visits ? side.highScore : null],
        ['Checkouts 100+', side => side.checkouts100, null, { fillSingleValue: true }],
        ['Checkout-Average', side => side.checkoutAverage, formatDartAverage, { fillSingleValue: true }],
        ['Legs gegen Anwurf', side => side.legsAgainstThrow]
      ]),
      statComparison(names, stats, 'Darts und Aufnahmen', [
        ['Darts (Wertung)', side => side.darts],
        ['Aufnahmen', side => side.visits],
        ['Bestes Leg (Darts)', side => side.bestLeg, null, { lowerIsBetter: true }]
      ]),
      statComparison(names, stats, 'Aufnahmeverteilung',
        dartVisitBands.map(([label, total]) => ['Aufnahmen ' + label, total]))
    ];
  }

  function legHistory(leg, index) {
    const history = element('section', undefined, 'dart-history-leg');
    const heading = element('h3', 'Leg ' + (index + 1));
    const line = element('div', undefined, 'dart-history-score-line');
    const score = element('div', undefined, 'score dart-history-score');
    leg.score.forEach((value, player) => {
      if (player) score.append(':');
      score.append(element(player === leg.winner ? 'strong' : 'span', value));
    });
    const throwMarker = element('div', undefined, 'dart-history-throw');
    throwMarker.classList.add(leg.starter === 0 ? 'dart-history-throw--left' : 'dart-history-throw--right');
    throwMarker.title = 'Anwurf: ' + session.names[leg.starter];
    throwMarker.append(element('span', throwMarker.title, 'dart-history-announcement'), throwIcon.content.cloneNode(true));
    const isBreak = leg.winner != null && leg.starter !== leg.winner;
    if (isBreak) throwMarker.append(element('strong', 'Break'));
    line.append(score, throwMarker);
    history.append(heading, line);

    const timeline = element('ol', undefined, 'dart-history-timeline');
    timeline.setAttribute('role', 'list');
    timeline.setAttribute('aria-label', 'Restpunkte nach jeder Aufnahme');
    const rest = [event.startPoints, event.startPoints];
    for (const visit of leg.visits) {
      rest[visit.player] = visit.rest;
      const item = element('li', undefined, 'dart-history-visit');
      const pair = element('span', undefined, 'dart-history-rest');
      pair.setAttribute('aria-hidden', 'true');
      rest.forEach((value, player) => {
        if (player) pair.append(':');
        pair.append(element(player === visit.player ? 'strong' : 'span', value));
      });
      const status = visit.bust ? 'Überworfen' : visit.checkout ? 'Check'
        : visit.points === 180 ? '180' : visit.points >= 140 ? '140+' : '';
      const spoken = session.names[visit.player] + ' wirft' + (visit.bust ? ', überworfen'
        : visit.checkout ? ', Checkout mit ' + visit.points + ' Punkten' : ' ' + visit.points + ' Punkte')
        + '. Rest: ' + session.names[0] + ' ' + rest[0] + ', ' + session.names[1] + ' ' + rest[1];
      item.append(element('span', spoken, 'dart-history-announcement'), pair);
      if (status) {
        const badge = element('span', status, 'dart-history-badge');
        badge.setAttribute('aria-hidden', 'true');
        badge.classList.toggle('is-highlight', visit.checkout || visit.points === 180);
        item.append(badge);
      }
      timeline.append(item);
    }
    history.append(timeline);
    return history;
  }

  function summaryTabs(statistics, history) {
    const menu = element('div', undefined, 'site-nav dart-summary-tabs');
    menu.setAttribute('role', 'tablist');
    menu.setAttribute('aria-label', 'Partiedetails');
    const sections = [
      ['statistics', 'Statistik', statistics],
      ['history', 'Spielverlauf', history]
    ];
    const tabs = sections.map(([id, label, content]) => {
      const tab = element('button', label);
      tab.type = 'button';
      tab.onclick = () => select(id);
      tab.id = 'dart-' + id + '-tab';
      tab.setAttribute('role', 'tab');
      const panel = element('div', undefined, 'dart-summary-panel');
      panel.id = 'dart-' + id + '-panel';
      panel.tabIndex = 0;
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      tab.setAttribute('aria-controls', panel.id);
      panel.append(...content);
      menu.append(tab);
      return { id, tab, panel };
    });
    function select(id) {
      summaryTab = id;
      for (const entry of tabs) {
        const active = entry.id === id;
        entry.tab.classList.toggle('active', active);
        entry.tab.setAttribute('aria-selected', String(active));
        entry.tab.tabIndex = active ? 0 : -1;
        entry.panel.hidden = !active;
      }
    }
    menu.addEventListener('keydown', e => {
      const index = tabs.findIndex(({ tab }) => tab === e.target);
      if (index < 0) return;
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
      if (!Number.isInteger(next)) return;
      e.preventDefault();
      select(tabs[next].id);
      tabs[next].tab.focus();
    });
    select(summaryTab);
    body.append(menu, ...tabs.map(({ panel }) => panel));
  }

  function renderSummary() {
    if (!session.finishedAt) {
      const actions = element('div', undefined, 'dart-toolbar');
      actions.append(button('Letzte Aufnahme zurück', undo, { key: 'undo' }),
        button('Ergebnis übernehmen', () => save(current => ({ ...current, finishedAt: Date.now() }), 'done'),
          { kind: 'dart-primary', key: 'done' }));
      body.append(actions);
    } else if (!isPlayed(match)) {
      const actions = element('div', undefined, 'dart-toolbar');
      actions.append(element('span', 'Ergebnis gespeichert', 'hint'),
        button('Zum Spielplan', () => dialog.close(), { kind: 'dart-primary', key: 'done' }));
      body.append(actions);
    }
    const stats = session.names.map((_, i) => sharedStats?.[i] ? combineDartStats([sharedStats[i]])
      : state.legs.length ? dartStats(state.legs, i) : null);
    const statistics = matchStats(session.names, stats);
    if (!stats.some(Boolean)) {
      statistics.unshift(element('p', 'Für diese Partie liegen keine Wurfstatistiken vor.', 'hint'));
    }
    const historyMessage = sharedStats && event.dartOnline && !event.dartOnline.canWrite
      ? 'Der Aufnahmeverlauf ist für angemeldete, zählberechtigte Teilnehmer verfügbar.'
      : 'Für diese Partie ist kein Aufnahmeverlauf verfügbar.';
    summaryTabs(statistics, state.legs.length ? state.legs.map(legHistory)
      : [element('p', historyMessage, 'hint')]);
  }

  dialog.addEventListener('keydown', e => {
    if (detailsOnly || !settings.hidden || !session || state.finished || mode !== 'sum' || confirmation || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      inputDigit(e.key);
    } else if (e.key === 'Backspace' && digits) {
      e.preventDefault();
      undo();
    } else if (e.key === 'Enter' && digits
      && (e.target === dialog || e.target.dataset.dartKey?.startsWith('digit-'))) {
      e.preventDefault();
      submitSum();
    }
  });
  settingsButton.onclick = () => showSettings(settings.hidden);
  dialog.addEventListener('cancel', e => {
    if (busy || confirmation || !settings.hidden) e.preventDefault();
    if (busy) return;
    if (confirmation) cancelConfirmation();
    else if (!settings.hidden) showSettings(false);
  });
  closeButton.form.addEventListener('submit', e => {
    if (busy || !settings.hidden) e.preventDefault();
    if (!settings.hidden) showSettings(false);
  });
  dialog.addEventListener('close', () => {
    clearTimeout(detailsTimer);
    const number = match?.number;
    const previous = opener;
    requestAnimationFrame(() => {
      if (dialog.open) return;
      const trigger = previous?.isConnected ? previous : document.querySelector('[data-dart-match="' + number + '"]');
      trigger?.focus({ preventScroll: true });
    });
  });
  return { open, refreshDetails };
}
