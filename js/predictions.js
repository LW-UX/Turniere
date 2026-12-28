function predictionPoints(scoring, match, tip) {
  if (!scoring || !tip || !isPlayed(match)) return null;
  const [, , a, b] = match.pairing;
  const [x, y] = tip;
  if (a === x && b === y) return scoring.exact;
  return (a > b) === (x > y) ? scoring.winner : 0;
}

function predictionClosed(match) {
  return isPlayed(match) || !!(match.dart || match.closed);
}

function latestPredictionResult(matches) {
  const time = match => match.resultTimestamp ?? match.dart?.session.finishedAt ?? 0;
  return matches.filter(isPlayed).sort((a, b) => {
    return time(b) - time(a) || b.number - a.number;
  })[0];
}

function onlinePredictionMatches(localMatches, remoteMatches, players) {
  // Supabase nummeriert die Gruppenblöcke A und B getrennt. Das Raster folgt dem Spielplan.
  const order = [1, 7, 6, 12, 2, 8, 5, 11, 3, 9, 4, 10, 13, 14, 15, 16, 17, 18];
  const fixtures = new Map(remoteMatches.map(match => [match.id, match]));
  const names = new Map(players.map(player => [player.id, player.name]));
  const local = new Map(localMatches.map(match => [match.number, match]));
  return order.flatMap((id, index) => {
    const match = fixtures.get(id);
    if (!match) return [];
    const number = index + 1;
    const scheduled = local.get(number);
    const teams = match.players.map((player, side) => names.get(player) ?? scheduled?.pairing[side] ?? 'Offen');
    const pairing = [...teams, ...(match.legs ?? [])];
    const dart = scheduled?.dart;
    const sameResult = match.legs && pairing.every((value, i) => value === scheduled?.pairing[i]);
    const resultTimestamp = (sameResult ? dart?.session.finishedAt : undefined) ?? 0;
    return [{ ...match, number, label: scheduled?.label, pairing, closed: match.closed || scheduled?.closed, dart, resultTimestamp }];
  });
}

function predictionView({ element, participant, showUpcoming }) {
  const api = predictionApi();
  const scoreText = score => score.join(':');
  const playerKey = event => `turniere:predictions:${event.id}:player`;
  const tipKey = (event, name, match) => `turniere:predictions:${event.id}:tip:` +
    JSON.stringify([name, match.number, match.winsNeeded, ...match.pairing.slice(0, 2)]);

  function read(key) {
    try { return localStorage.getItem(key); }
    catch { return null; }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch { return false; }
  }

  function readTip(event, name, match) {
    const saved = read(tipKey(event, name, match));
    if (!saved) return null;
    try {
      const tip = JSON.parse(saved);
      return Array.isArray(tip) && tip.length === 2 && isLegScore(match.winsNeeded, ...tip) ? tip : null;
    } catch { return null; }
  }

  function headerCell(row, text, className) {
    const cell = element('th', text, className);
    cell.scope = 'col';
    row.append(cell);
    return cell;
  }

  function tipCell(entry, points, own, scoring) {
    const cell = element('td', undefined, 'prediction-table-cell');
    if (!entry) {
      cell.setAttribute('aria-label', 'Kein Tipp');
      return cell;
    }
    const tip = entry.score;
    if (!tip || (points === null && !own)) {
      cell.classList.add('is-hidden');
      cell.textContent = '–';
      cell.setAttribute('aria-label', 'Getippt, sichtbar nach Spielende');
      cell.title = 'Getippt, sichtbar nach Spielende';
      return cell;
    }
    const value = element('span', scoreText(tip), 'prediction-table-value');
    cell.classList.toggle('is-zero', points === 0);
    cell.classList.toggle('is-exact', points === scoring?.exact);
    if (points !== null) {
      value.append(element('span', points, 'prediction-table-points'));
      cell.setAttribute('aria-label', `${scoreText(tip)}, ${points} Punkte`);
      cell.title = `${scoreText(tip)} · ${points} Punkte`;
    } else {
      cell.title = 'Dein Tipp';
    }
    cell.append(value);
    return cell;
  }

  function focusColumn(wrap, focus, account, total) {
    const bounds = wrap.getBoundingClientRect();
    const left = bounds.left + account.offsetWidth;
    const right = bounds.left + wrap.clientWidth - total.offsetWidth;
    const { left: cellLeft, right: cellRight } = focus.getBoundingClientRect();
    if (cellLeft < left || cellRight > right) {
      wrap.scrollLeft += (cellLeft + cellRight - left - right) / 2;
    }
  }

  function matrix(event, matches, current, players, activeId, readEntry) {
    const wrap = element('div', undefined, 'prediction-table-wrap');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Tippmatrix, horizontal scrollbar');
    const table = element('table', undefined, 'rt prediction-table');
    table.setAttribute('aria-label', 'Tippübersicht');
    const head = table.createTHead().insertRow();
    head.className = 'prediction-table-matches';
    const account = headerCell(head, 'Name', 'prediction-table-account');
    const latest = latestPredictionResult(matches);
    let focus;
    for (const match of matches) {
      const [a, b, x, y] = match.pairing;
      const played = isPlayed(match);
      const cell = headerCell(head, undefined, 'prediction-table-match');
      const label = matchLabel(match);
      cell.title = `${label} · ${a} – ${b}`;
      const link = element('span', undefined, 'prediction-table-match-link');
      const meta = match.label?.startsWith('Halbfinale') ? match.label.replace('Halbfinale', 'HF')
        : match.label?.replace('Spiel um ', '') ?? `#${match.number}`;
      link.append(element('span', meta, 'prediction-table-match-number'));
      link.append(...[a, b].map(name => element('span', name, 'prediction-table-team')));
      link.append(element('span', played ? `${x}:${y}` : match.dart ? 'Läuft' : match.closed ? 'Geschlossen' : '–',
        'prediction-table-result' + (played ? ' has-result' : '')));
      cell.append(link);
      if (match === (latest ?? current)) {
        cell.classList.add('is-focus');
        if (match === latest) cell.title += ' · Letztes Ergebnis';
        else cell.setAttribute('aria-current', 'step');
        focus = cell;
      }
    }
    const total = headerCell(head, 'Ω', 'prediction-table-total');
    total.setAttribute('aria-label', 'Gesamtpunkte');
    total.title = 'Gesamtpunkte';
    total.setAttribute('aria-sort', 'descending');
    const body = table.createTBody();
    const rows = players.map(player => {
      const tips = matches.map(match => readEntry(player.id, match));
      const points = tips.map((tip, index) => predictionPoints(event.predictionScoring, matches[index], tip?.score));
      return { ...player, tips, points, total: points.reduce((sum, score) => sum + (score ?? 0), 0) };
    }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'de', { numeric: true }));

    let rank = 0;
    rows.forEach((row, index) => {
      const own = row.id === activeId;
      const tr = body.insertRow();
      tr.classList.toggle('authenticated-player-highlight', own);
      if (row.total !== rows[index - 1]?.total) rank = index + 1;
      const th = element('th', undefined, 'prediction-table-account r' + Math.min(rank, 4));
      th.scope = 'row';
      const accountInner = element('span', undefined, 'prediction-table-account-inner');
      accountInner.append(element('span', rank, 'prediction-table-rank rank-position'), participant(event, row.name));
      th.append(accountInner);
      tr.append(th);
      row.tips.forEach((tip, i) => tr.append(tipCell(tip, row.points[i], own, event.predictionScoring)));
      tr.append(element('td', row.total, 'prediction-table-total'));
    });

    let hovered = [];
    function highlight(index) {
      if (hovered[0]?.cellIndex === index) return;
      hovered.forEach(cell => cell.classList.remove('is-column-hover'));
      hovered = index > 0 && index < head.cells.length - 1
        ? Array.from(table.rows, row => row.cells[index]) : [];
      hovered.forEach(cell => cell.classList.add('is-column-hover'));
    }
    table.addEventListener('pointerover', e => {
      if (e.pointerType === 'mouse') highlight(e.target.closest('td, th')?.cellIndex);
    });
    table.addEventListener('pointerleave', () => highlight());
    wrap.append(table);
    if (focus) requestAnimationFrame(() => {
      if (wrap.isConnected) focusColumn(wrap, focus, account, total);
    });
    return wrap;
  }

  function counter(name, value, limit) {
    const field = element('div', undefined, 'score-counter-field');
    const input = element('input');
    Object.assign(input, { type: 'number', min: 0, max: limit, step: 1, inputMode: 'numeric', required: true, value });
    input.setAttribute('aria-label', 'Legs für ' + name);
    const buttons = [-1, 1].map(delta => {
      const button = element('button', delta < 0 ? '−' : '+', 'score-counter-step');
      button.type = 'button';
      button.setAttribute('aria-label', name + (delta < 0 ? ', ein Leg weniger' : ', ein Leg mehr'));
      button.onclick = () => {
        input.value = Math.max(0, Math.min(limit, (input.valueAsNumber || 0) + delta));
        input.dispatchEvent(new Event('input', { bubbles: true }));
      };
      return button;
    });
    field.append(buttons[0], input, buttons[1]);
    return { field, input, buttons };
  }

  function entryCard(event, match, current, saved, save) {
    const form = element('form', undefined, 'match-card prediction-entry');
    form.classList.toggle('is-current', match === current);
    if (match === current) form.setAttribute('aria-current', 'step');
    const [a, b] = match.pairing;
    const title = element('h3', matchLabel(match), 'match-meta');
    title.id = 'prediction-entry-' + match.number;
    form.setAttribute('aria-labelledby', title.id);
    const header = element('div', undefined, 'heading-row heading-row--between');
    header.append(title, element('span', `${match.winsNeeded} Gewinnlegs`, 'hint'));
    const fields = element('div', undefined, 'score-counter-pair');
    const separator = element('span', ':', 'score-counter-separator');
    separator.setAttribute('aria-hidden', 'true');
    const controls = [a, b].map((name, i) => {
      const control = counter(name, saved?.[i] ?? 0, match.winsNeeded);
      const block = element('div', undefined, 'prediction-counter-team');
      const player = participant(event, name);
      player.classList.add('prediction-counter-name');
      if (player instanceof HTMLButtonElement) player.type = 'button';
      block.append(player, control.field);
      return { ...control, block };
    });
    fields.append(controls[0].block, separator, controls[1].block);
    const footer = element('div', undefined, 'heading-row heading-row--center heading-row--between');
    const status = element('span', undefined, 'hint prediction-save-status');
    status.setAttribute('role', 'status');
    const submit = element('button', 'Speichern', 'secondary-button');
    submit.type = 'submit';
    footer.append(status, submit);
    form.append(header, fields, footer);

    let saving = false;
    let closed = false;
    function update() {
      const score = controls.map(({ input }) => input.valueAsNumber);
      const valid = isLegScore(match.winsNeeded, ...score);
      const unchanged = saved && saved.every((value, i) => value === score[i]);
      controls.forEach(({ buttons, input }, i) => {
        input.disabled = closed;
        buttons[0].disabled = closed || score[i] <= 0;
        buttons[1].disabled = closed || score[i] >= match.winsNeeded;
      });
      submit.disabled = saving || closed || !valid || unchanged;
      const invalid = controls.some(({ input }) => !input.validity.valid) || score.every(value => value === match.winsNeeded);
      status.textContent = unchanged ? 'Gespeichert' : invalid ? 'Spielstand prüfen' : '';
      status.classList.toggle('is-saved', Boolean(unchanged));
      return valid ? score : null;
    }

    form.addEventListener('input', update);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const score = update();
      if (!score || submit.disabled) return;
      saving = true;
      submit.disabled = true;
      let result;
      try { result = await save(score); }
      catch { result = { error: 'unavailable' }; }
      saving = false;
      if (result.saved) saved = score;
      closed = ['closed', 'fixture_changed', 'signed_out'].includes(result.error);
      update();
      if (!result.saved) {
        const messages = {
          closed: 'Die Tippabgabe für diese Partie ist geschlossen.',
          fixture_changed: 'Die Paarung hat sich geändert. Bitte lade die Seite neu.',
          signed_out: 'Bitte melde dich erneut an.'
        };
        status.textContent = messages[result.error] ?? 'Tipp konnte nicht gespeichert werden.';
      }
    });
    update();
    return form;
  }

  function localEntryPage(event, matches, current, names, activeName) {
    const page = element('section', undefined, 'prediction-page');
    if (!current) {
      page.append(element('p', 'Die Tippabgabe für diese Saison ist abgeschlossen.', 'hint'));
      return page;
    }
    const toolbar = element('div', undefined, 'prediction-toolbar');
    const label = element('label', 'Ich tippe als');
    const select = element('select', undefined, 'secondary-button');
    select.append(new Option('Name auswählen', '', false, !activeName));
    for (const name of names) select.append(new Option(name, name, false, name === activeName));
    label.append(select);
    const notice = element('p', 'Vorschau · Deine Namenswahl und Tipps bleiben in diesem Browser.', 'hint');
    notice.setAttribute('role', 'status');
    toolbar.append(label, notice);
    const list = element('div', undefined, 'prediction-entries');
    const eligible = matches.filter(match => !predictionClosed(match) && match.pairing.slice(0, 2).every(name => names.includes(name)));
    if (matches.some(match => !isPlayed(match) && predictionClosed(match))) {
      toolbar.append(element('p', 'Für bereits gestartete Partien ist die Tippabgabe geschlossen.', 'hint'));
    }

    function renderEntries() {
      list.replaceChildren();
      if (!activeName) return;
      if (!eligible.length) list.append(element('p', 'Gerade sind keine Partien tippbar.', 'hint'));
      else list.append(...eligible.map(match => {
        const key = tipKey(event, activeName, match);
        return entryCard(event, match, current, readTip(event, activeName, match), score => withDartStorageLock(event, () => {
          const latest = { ...event, dartSessions: readDartSessions(event) };
          const record = dartRecordFor(latest, match);
          if (record?.tipsClosed || dartMatchFor(latest, match, record)) return { error: 'closed' };
          return { saved: write(key, JSON.stringify(score)) };
        }));
      }));
    }
    select.addEventListener('change', () => {
      if (!write(playerKey(event), select.value)) {
        notice.textContent = 'Dieser Browser blockiert das Speichern von Tipps.';
        select.value = activeName;
        return;
      }
      activeName = select.value;
      renderEntries();
    });
    page.append(toolbar, list);
    renderEntries();
    return page;
  }

  function loginForm(event, players, refresh) {
    const form = element('form', undefined, 'auth-form prediction-login');
    form.method = 'post';
    const nameLabel = element('label', 'Name');
    const select = element('select', undefined, 'secondary-button');
    select.autocomplete = 'username';
    select.required = true;
    select.append(new Option('Name auswählen', ''));
    for (const player of players) select.append(new Option(player.name, player.id));
    nameLabel.append(select);

    const pinLabel = element('label', 'Vierstelliger Code');
    const pin = element('input', undefined, 'secondary-button');
    Object.assign(pin, { type: 'password', inputMode: 'numeric', autocomplete: 'current-password',
      minLength: 4, maxLength: 4, pattern: '[0-9]{4}', required: true });
    pinLabel.append(pin);
    const submit = element('button', 'Anmelden', 'secondary-button');
    submit.type = 'submit';
    const status = element('p', undefined, 'hint');
    status.setAttribute('role', 'status');
    form.append(nameLabel, pinLabel, submit, status);

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      status.textContent = '';
      try {
        const player = select.value;
        const code = pin.value;
        pin.value = '';
        const error = await api.login(event.id, player, code);
        if (!error) return await refresh();
        status.textContent = error === 'blocked'
          ? 'Zu viele Versuche. Bitte warte 15 Minuten.' : 'Name oder Code stimmt nicht.';
        pin.focus();
      } catch {
        status.textContent = 'Anmeldung gerade nicht verfügbar.';
      } finally { submit.disabled = false; }
    });
    return form;
  }

  function sessionBar(viewer, logout, refresh) {
    const bar = element('div', undefined, 'prediction-toolbar');
    const signOut = element('button', 'Abmelden', 'secondary-button');
    signOut.type = 'button';
    const status = element('p', undefined, 'hint');
    status.setAttribute('role', 'status');
    bar.append(element('p', `Angemeldet als ${viewer.name}`, 'hint'), signOut, status);
    signOut.addEventListener('click', async () => {
      signOut.disabled = true;
      try {
        await logout();
        await refresh();
      } catch {
        status.textContent = 'Abmelden gerade nicht möglich.';
      } finally { signOut.disabled = false; }
    });
    return bar;
  }

  function scoringLegend(scoring) {
    return `${scoring.exact} Punkte für das exakte Leg-Ergebnis, ${scoring.winner} für den richtigen Sieger, 0 sonst.`;
  }

  async function onlinePage(page, event, localMatches, entry) {
    const refresh = () => onlinePage(page, event, localMatches, entry);
    page.replaceChildren(element('p', 'Tippspiel wird geladen …', 'hint'));
    let data;
    try { data = await api.load(event.id); }
    catch {
      const retry = element('button', 'Erneut versuchen', 'secondary-button');
      retry.type = 'button';
      retry.onclick = refresh;
      page.replaceChildren(element('p', 'Tippspiel gerade nicht erreichbar.', 'hint'), retry);
      return;
    }
    if (!page.isConnected) return;
    const viewer = data.players.find(player => player.id === data.viewer);
    const matches = onlinePredictionMatches(localMatches, data.matches, data.players);
    const current = matches.find(match => match.dart && !isPlayed(match)) ?? matches.find(match => !isPlayed(match) && !match.closed);
    const tips = new Map(data.tips.map(tip => [JSON.stringify([tip.player, tip.match]), tip]));
    const readEntry = (player, match) => tips.get(JSON.stringify([player, match.id]));
    page.replaceChildren();
    if (viewer) page.append(sessionBar(viewer, data.logout, refresh));
    if (!entry) {
      page.append(element('p', scoringLegend(event.predictionScoring), 'hint'),
        matrix(event, matches, current, data.players, data.viewer, readEntry));
      return;
    }
    if (!viewer) {
      const players = data.players.filter(player => player.canLogin);
      page.append(players.length ? loginForm(event, players, refresh)
        : element('p', 'Die Spieler-Codes für diese Saison sind noch nicht eingerichtet.', 'hint'));
      return;
    }
    const eligible = matches.filter(match => !predictionClosed(match) && match.players.every(Boolean));
    if (!eligible.length) {
      const noPairings = matches.length > 0 && matches.every(match => match.players.every(player => !player));
      const message = noPairings ? 'Die Tippabgabe öffnet, sobald die Paarungen feststehen.' : 'Gerade sind keine Partien tippbar.';
      page.append(element('p', message, 'hint'));
      return;
    }
    const list = element('div', undefined, 'prediction-entries');
    for (const match of eligible) {
      list.append(entryCard(event, match, current, readEntry(data.viewer, match)?.score, async score => {
        const result = await data.save(match, score);
        if (result.error === 'signed_out') void refresh();
        return result;
      }));
    }
    page.append(list);
  }

  function render(content, event, rounds, entry) {
    const matches = matchesInOrder(rounds);
    if (api && event.predictionScoring) {
      const page = element('section', undefined, 'prediction-page');
      content.append(page);
      void onlinePage(page, event, matches, entry);
      return;
    }
    const current = matchWindow(rounds).find(slot => slot.current)?.match;
    const names = event.finalOrder ?? event.groups.flatMap(group => group.placeholders);
    const storedName = read(playerKey(event));
    const activeName = names.includes(storedName) ? storedName : '';
    if (entry) content.append(localEntryPage(event, matches, current, names, activeName));
    else {
      const page = element('section', undefined, 'prediction-page');
      const scoring = event.predictionScoring;
      const copy = scoring ? scoringLegend(scoring) : 'Für diese Saison sind keine Tipps erfasst.';
      const players = names.map(name => ({ id: name, name }));
      page.append(element('p', copy, 'hint'), matrix(event, matches, current, players, activeName, (name, match) => {
        const score = readTip(event, name, match);
        return score ? { score } : null;
      }));
      content.append(page);
    }
    if (event.id === archive.id) {
      const button = element('button', 'Zur ' + upcoming.title, 'secondary-button prediction-upcoming');
      button.type = 'button';
      button.onclick = showUpcoming;
      content.querySelector('.prediction-page').firstElementChild.after(button);
    }
  }

  return { render };
}
