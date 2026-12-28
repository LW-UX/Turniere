const formatDartAverage = value => value == null ? '–' : value.toLocaleString('de-DE', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});

function dartsView({ element, onChange }) {
  const dialog = document.querySelector('#dart-counter');
  const body = dialog.querySelector('.dart-body');
  const title = dialog.querySelector('#dart-counter-title');
  const meta = dialog.querySelector('.dart-meta');
  const feedback = dialog.querySelector('.dart-feedback');
  let event, match, session, state, mode, starter, summaryLeg, busy;
  let digits, fields, ring, useRest, confirmation;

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
    const previous = focusKey ?? active?.dataset.dartKey;
    body.replaceChildren();
    if (!session) renderSetup();
    else if (state.finished) renderSummary();
    else renderCounter();
    if (previous) {
      const buttons = [...body.querySelectorAll('[data-dart-key]:enabled')];
      const target = buttons.find(control => control.dataset.dartKey === previous)
        ?? (state?.finished ? buttons.find(control => control.dataset.dartKey === 'done') : null)
        ?? (body.contains(active) ? null : buttons[0]);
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
    clearInput();
    note();
    redraw();
  }

  function open(tournament, game) {
    event = tournament;
    match = game;
    session = game.dart?.session ?? null;
    state = game.dart?.state ?? null;
    starter = session?.starter ?? 0;
    mode = 'sum';
    summaryLeg = null;
    busy = false;
    clearInput();
    note();
    title.textContent = matchLabel(game);
    meta.textContent = tournament.title + ' · ' + tournament.startPoints + ' Double Out · Best of ' + (game.winsNeeded * 2 - 1);
    redraw();
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  async function save(change, focusKey) {
    if (busy) return;
    busy = true;
    dialog.setAttribute('aria-busy', 'true');
    try {
      const saved = await withDartStorageLock(event, () => {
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
        const nextState = replayDarts(event.startPoints, fresh.winsNeeded, next);
        if (!nextState || (next.finishedAt && !nextState.finished)) return { error: 'Die Aufnahme ist ungültig.' };
        sessions[fresh.number] = next;
        localStorage.setItem(dartStorageKey(event), JSON.stringify(sessions));
        return { current: next, state: nextState };
      });
      if ('current' in saved) {
        session = saved.current;
        state = saved.state;
        clearInput();
        summaryLeg = null;
        onChange();
        redraw(focusKey);
      }
      note(saved.error);
      return !saved.error;
    } catch {
      note('Der Spielstand konnte im Browser nicht gespeichert werden.');
      return false;
    } finally {
      busy = false;
      dialog.removeAttribute('aria-busy');
    }
  }

  function renderSetup() {
    const names = match.pairing.slice(0, 2);
    body.append(element('h3', 'Wer hat das Ausbullen gewonnen?'),
      switcher('Anwurf im ersten Leg', names.map((name, i) => [
        name, () => { starter = i; redraw(); }, starter === i, 'starter-' + i
      ])),
      element('p', 'Mit dem Start schließt die Tippabgabe für diese Partie.', 'hint'),
      button('Go · Partie starten', () => save(() => ({
        names, startPoints: event.startPoints, winsNeeded: match.winsNeeded, starter,
        startedAt: Date.now(), visits: []
      }), 'mode-sum'), { kind: 'dart-primary', key: 'start' }));
  }

  function playerBoards() {
    const currentLeg = state.leg;
    const allLegs = [...state.legs, currentLeg];
    const grid = element('div', undefined, 'dart-boards');
    session.names.forEach((name, i) => {
      const active = i === state.active;
      const player = element('section', undefined, 'dart-board' + (active ? ' dart-board-active' : ''));
      const label = element('h3', name, 'dart-player');
      label.append(element('small', active ? 'Am Wurf' : ' ', 'dart-turn'));
      const leg = dartStats([currentLeg], i);
      const game = dartStats(allLegs, i);
      const last = currentLeg.visits.findLast(visit => visit.player === i);
      player.append(label, element('strong', currentLeg.rest[i], 'dart-rest'),
        element('span', last ? last.bust ? 'Zuletzt überworfen' : 'Zuletzt ' + last.points : ' ', 'dart-last'),
        element('span', 'Avg. ' + formatDartAverage(leg.average) + ' / ' + formatDartAverage(game.average), 'dart-board-stat'),
        element('span', 'Darts ' + leg.darts + ' · Highscore ' + (leg.visits ? leg.highScore : '–'), 'dart-board-stat'));
      grid.append(player);
    });
    const legScore = element('div', undefined, 'dart-leg-score');
    legScore.append(element('strong', state.score[0]), element('span', 'LEGS · LEG ' + (state.legs.length + 1)), element('strong', state.score[1]));
    return [grid, legScore];
  }

  function checkoutGuide() {
    const left = state.leg.rest[state.active];
    const pending = mode === 'single' ? dartOutcome(left, fields) : null;
    const remaining = pending?.rest ?? left;
    const dartsLeft = mode === 'single' ? 3 - fields.length : 3;
    if (pending?.bust || !dartsLeft || remaining === 0 || remaining > 170) return null;
    const box = element('div', undefined, 'dart-finish');
    const options = checkoutOptions(remaining, dartsLeft);
    box.append(element('span', 'Checkout ' + remaining, 'hint'));
    if (!options.length) {
      box.append(element('span', 'Kein Finish mit ' + (dartsLeft === 1 ? 'einem Dart' : dartsLeft + ' Darts')));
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
    box.append(element('strong', options[0].map(dartLabel).join(' · ')));
    if (alternatives.length) box.append(element('span', alternatives.join(' / '), 'dart-finish-alternatives'));
    return box;
  }

  function renderCounter() {
    const options = element('div', undefined, 'dart-toolbar');
    const controls = switcher('Aufnahme erfassen', [
      ['Summe', () => changeMode('sum'), mode === 'sum', 'mode-sum'],
      ['Einzeldarts', () => changeMode('single'), mode === 'single', 'mode-single']
    ]);
    options.append(controls);
    if (!session.visits.length) {
      options.append(button('Anwurf wechseln', () => save(current => ({ ...current, starter: 1 - current.starter })), { key: 'starter' }));
    }
    const turn = element('div', undefined, 'dart-input-area');
    if (confirmation) {
      renderConfirmation(turn);
    } else {
      const guide = checkoutGuide();
      if (guide) turn.append(guide);
      const actions = element('div', undefined, 'dart-toolbar');
      actions.append(button('Rückgängig', undo, {
        key: 'undo', disabled: !session.visits.length && !fields.length && !digits.length
      }));
      if (mode === 'sum') {
        actions.append(button('Restscore eingeben', () => { useRest = !useRest; note(); redraw(); },
          { key: 'rest', pressed: useRest }));
      }
      turn.append(actions);
      if (mode === 'sum') renderSum(turn);
      else renderFields(turn);
    }
    body.append(...playerBoards(), options, turn);
    if (session.visits.length) {
      body.append(button('Partie zurücksetzen', () => { confirmation = { reset: true }; note(); redraw('confirm-cancel'); },
        { kind: 'dart-reset', key: 'reset', disabled: !!confirmation }));
    }
  }

  function renderConfirmation(turn) {
    const choices = element('div', undefined, 'dart-confirmation');
    if (confirmation.reset) {
      choices.append(element('h3', 'Alle Aufnahmen zurücksetzen?'),
        element('p', 'Der Dartzähler startet von vorn. Die abgegebenen Tipps bleiben gespeichert und die Tippabgabe bleibt geschlossen.', 'hint'),
        button('Aufnahmen löschen', () => save(current => ({ ...current, visits: [] }), 'mode-' + mode),
          { kind: 'dart-danger', key: 'confirm-delete' }));
    } else {
      const { total, lengths } = confirmation;
      choices.append(element('h3', 'Mit wie vielen Darts gecheckt?'));
      for (const count of lengths) {
        choices.append(button(count + (count === 1 ? ' Dart' : ' Darts'),
          () => record({ total, checkoutDarts: count }), { kind: 'dart-primary', key: 'checkout-' + count }));
      }
      choices.append(button('Überworfen', () => record({ total }), { key: 'bust' }));
    }
    choices.append(button('Abbrechen', () => {
      const key = confirmation.reset ? 'reset' : 'submit';
      confirmation = null;
      note();
      redraw(key);
    }, { key: 'confirm-cancel' }));
    turn.append(choices);
  }

  function inputDisplay(copy, score) {
    const display = element('div', undefined, 'dart-input-display');
    display.setAttribute('aria-live', 'polite');
    display.append(element('span', copy, 'hint'), element('output', score));
    return display;
  }

  function inputDigit(value) {
    if (busy || digits.length === 3) return;
    digits = String(Number(digits + value));
    note();
    redraw();
  }

  function submitSum() {
    if (busy) return;
    const remaining = state.leg.rest[state.active];
    if (!digits) {
      const lengths = checkoutLengths(remaining);
      if (lengths.length) return confirmCheckout(remaining, lengths);
      return;
    }
    const total = useRest ? remaining - Number(digits) : Number(digits);
    if (!visitTotals.has(total)) {
      note(useRest ? 'Dieser Restscore ist mit einer Aufnahme nicht erreichbar.' : 'Diese Summe ist mit drei Darts nicht möglich.');
      return;
    }
    if (total === remaining) {
      const lengths = checkoutLengths(remaining);
      if (lengths.length) return confirmCheckout(total, lengths);
    }
    return record({ total });
  }

  function confirmCheckout(total, lengths) {
    confirmation = { total, lengths };
    note();
    redraw('checkout-' + lengths[0]);
  }

  function renderSum(turn) {
    const left = state.leg.rest[state.active];
    turn.append(inputDisplay(useRest ? 'Neuer Restscore' : 'Punkte der Aufnahme', digits || '–'));
    if (!useRest) {
      const presets = element('div', undefined, 'dart-presets');
      for (const score of [26, 41, 45, 60, 85, 100, 140, 180]) {
        presets.append(button(score, () => { digits = String(score); note(); redraw(); }, { key: 'preset-' + score }));
      }
      turn.append(presets);
    }
    const grid = element('div', undefined, 'dart-keys dart-keys-sum');
    for (const digit of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      grid.append(button(digit, () => inputDigit(digit), { key: 'digit-' + digit }));
    }
    grid.append(button('Löschen', clearDraft, { key: 'clear' }),
      button('0', () => inputDigit(0), { key: 'digit-0' }),
      button(digits ? 'OK' : 'Kein Score', () => digits ? submitSum() : record({ total: 0 }),
        { kind: 'dart-primary', key: 'submit' }));
    if (!digits && checkoutLengths(left).length) {
      turn.append(button('Checkout eintragen', submitSum, { key: 'checkout-open' }));
    }
    turn.append(grid);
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

  function renderFields(turn) {
    const left = state.leg.rest[state.active];
    const outcome = dartOutcome(left, fields);
    const locked = fields.length === 3 || outcome.bust || outcome.checkout;
    turn.append(inputDisplay(outcome.bust ? 'Überworfen · Rest ' + left : 'Rest nach Eingabe ' + outcome.rest,
      fields.length ? fields.map(dartLabel).join(' · ') : '–'),
    switcher('Ring für den nächsten Dart', ['Single', 'Double', 'Triple'].map((name, i) => [
      name, () => { ring = i + 1; redraw(); }, ring === i + 1, 'ring-' + (i + 1)
    ])));
    const grid = element('div', undefined, 'dart-keys dart-keys-fields');
    for (let number = 1; number <= 20; number++) {
      grid.append(button(number, () => selectField(number), { key: 'field-' + number, disabled: locked }));
    }
    const extras = element('div', undefined, 'dart-extra-keys');
    extras.append(button('25', () => selectField(25, 1), { key: 'outer-bull', disabled: locked }),
      button('Bull', () => selectField(25, 2), { key: 'bull', disabled: locked }),
      button('Miss', () => selectField(0), { key: 'miss', disabled: locked }),
      button('Löschen', clearDraft, { key: 'clear' }),
      button(outcome.checkout ? 'Check' : 'OK', () => record({ fields: [...fields] }),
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

  async function record(visit) {
    const outcome = evaluateVisit(state.leg.rest[state.active], visit);
    if (!outcome) return;
    const done = await save(current => ({ ...current, visits: [...current.visits, visit] }), 'submit');
    if (done && outcome.bust) note('Überworfen. Der Restscore bleibt bei ' + outcome.rest + '.');
    if (done && outcome.checkout && !state.finished) {
      note('Leg beendet. ' + session.names[state.active] + ' beginnt das nächste Leg.');
    }
  }

  function summaryTable(legs) {
    const [a, b] = session.names.map((_, i) => dartStats(legs, i));
    const table = element('table', undefined, 'rt dart-summary-table');
    table.setAttribute('aria-label', 'Wurfstatistik');
    const head = table.createTHead().insertRow();
    for (const name of ['', ...session.names]) {
      const th = element('th', name);
      th.scope = 'col';
      head.append(th);
    }
    const rows = table.createTBody();
    for (const [label, value] of [
      ['3-Dart-Average', stats => formatDartAverage(stats.average)],
      ['First Nine Average', stats => formatDartAverage(stats.firstNineAverage)],
      ['First Nine Punkte', stats => stats.firstNineDarts ? stats.firstNinePoints : '–'],
      ['Darts (Wertung)', stats => stats.darts],
      ['Aufnahmen', stats => stats.visits],
      ['Überworfen', stats => stats.busts],
      ['Highscore', stats => stats.visits ? stats.highScore : '–'],
      ['Höchstes Checkout', stats => stats.highestCheckout || '–'],
      ['Checkout-Average', stats => formatDartAverage(stats.checkoutAverage)],
      ['Bestes Leg (Darts)', stats => stats.bestLeg ?? '–'],
      ...['180', '160–179', '140–159', '100–139', '60–99', '1–59', '0'].map((label, index) =>
        ['Aufnahmen ' + label, stats => stats.bands[index]])
    ]) {
      const row = rows.insertRow();
      const th = element('th', label);
      th.scope = 'row';
      row.append(th, element('td', value(a)), element('td', value(b)));
    }
    return table;
  }

  function legHistory(leg, index) {
    const history = element('details', undefined, 'dart-leg-history');
    history.open = summaryLeg !== null;
    history.append(element('summary', 'Leg ' + (index + 1) + ' · ' + leg.score.join(':') + ' · ' + session.names[leg.winner]));
    const list = element('ol');
    for (const visit of leg.visits) {
      const fieldList = visit.fields?.map(dartLabel).join(' · ');
      const points = visit.bust ? 'Überworfen' : visit.points + ' Punkte';
      const darts = visit.thrown ?? '–';
      list.append(element('li', session.names[visit.player] + ' · ' + points +
        (fieldList ? ' (' + fieldList + ')' : '') + ' · Rest ' + visit.rest + ' · Darts ' + darts));
    }
    history.append(list);
    return history;
  }

  function renderSummary() {
    const score = element('div', undefined, 'dart-final-score');
    score.append(element('span', session.names[0]), element('strong', state.score.join(':')), element('span', session.names[1]));
    const selected = summaryLeg === null ? state.legs : [state.legs[summaryLeg]];
    const tabs = [['Partie', () => { summaryLeg = null; redraw(); }, summaryLeg === null, 'summary-match']];
    state.legs.forEach((_, i) => tabs.push(['Leg ' + (i + 1), () => { summaryLeg = i; redraw(); }, summaryLeg === i, 'summary-' + i]));
    const actions = element('div', undefined, 'dart-toolbar');
    if (!session.finishedAt) {
      actions.append(button('Letzte Aufnahme zurück', undo, { key: 'undo' }),
        button('Ergebnis übernehmen', () => save(current => ({ ...current, finishedAt: Date.now() }), 'done'),
          { kind: 'dart-primary', key: 'done' }));
    } else {
      actions.append(element('span', 'Ergebnis gespeichert', 'hint'),
        button('Zum Spielplan', () => dialog.close(), { kind: 'dart-primary', key: 'done' }));
    }
    body.append(score, actions, switcher('Statistik für Partie oder Leg', tabs), summaryTable(selected),
      ...selected.map((leg, index) => legHistory(leg, summaryLeg ?? index)));
  }

  dialog.addEventListener('keydown', e => {
    if (!session || state.finished || mode !== 'sum' || confirmation || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      inputDigit(e.key);
    } else if (e.key === 'Backspace' && digits) {
      e.preventDefault();
      undo();
    } else if (e.key === 'Enter' && digits
      && (e.target === dialog || /^(digit|preset)-/.test(e.target.dataset.dartKey ?? ''))) {
      e.preventDefault();
      submitSum();
    }
  });
  for (const type of ['cancel', 'submit']) {
    dialog.addEventListener(type, e => { if (busy) e.preventDefault(); });
  }
  dialog.addEventListener('close', () => {
    const number = match?.number;
    document.querySelector('[data-dart-match="' + number + '"]')?.focus({ preventScroll: true });
  });
  return { open };
}
