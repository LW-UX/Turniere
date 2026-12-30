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

function predictionSide(match, player) {
  return (match.players ?? match.pairing.slice(0, 2)).indexOf(player);
}

function isOwnPrediction(scoring, match, player) {
  return !!scoring?.automaticOwnMatches && predictionSide(match, player) >= 0;
}

function automaticPrediction(tips, side) {
  const frequencies = new Map();
  const legShare = ([a, b]) => 60 * a / (a + b);
  let totalShare = 0;
  for (const score of tips) {
    const key = score.join(':');
    const candidate = frequencies.get(key) ?? { score, votes: 0 };
    candidate.votes++;
    frequencies.set(key, candidate);
    totalShare += legShare(score);
  }
  const distance = ({ score }) => Math.abs(legShare(score) * tips.length - totalShare);
  const favorsPlayer = ({ score: [a, b] }) => Number((a > b) === (side === 0));
  const margin = ({ score: [a, b] }) => Math.abs(a - b);
  return [...frequencies.values()].sort((a, b) => b.votes - a.votes || distance(a) - distance(b)
    || favorsPlayer(b) - favorsPlayer(a) || margin(a) - margin(b))[0]?.score;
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

function testPredictionMatches(remoteMatches) {
  const fixtures = new Map(remoteMatches.map(match => [match.id, match]));
  return [...dartTestPairings].flatMap(([number, names]) => {
    const match = fixtures.get(number);
    return match ? [{ ...match, number, label: dartTestLabel(number), pairing: [...names, ...(match.legs ?? [])] }] : [];
  });
}

function predictionView({ element, participant, linkTo, api }) {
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

  function tipCell(entry, points, own, scoring, ownMatch, played) {
    const cell = element('td', undefined, 'prediction-table-cell');
    if (!entry) {
      const label = ownMatch ? (played ? 'Eigene Partie · keine Fremdtipps' : 'Eigene Partie · automatischer Tipp nach der Wertung') : 'Kein Tipp';
      cell.setAttribute('aria-label', label);
      if (ownMatch) {
        cell.classList.add('is-own-match');
        cell.textContent = played ? '–' : 'Auto';
        cell.title = label;
      }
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
    const prefix = entry.automatic ? 'Automatischer Tipp · ' : '';
    if (entry.automatic) {
      value.classList.add('is-automatic');
      const marker = element('span', 'Auto', 'prediction-table-auto');
      marker.setAttribute('aria-hidden', 'true');
      cell.append(marker);
    }
    cell.classList.toggle('is-zero', points === 0);
    cell.classList.toggle('is-exact', points === scoring?.exact);
    if (points !== null) {
      value.append(element('span', points, 'prediction-table-points'));
      cell.setAttribute('aria-label', `${prefix}${scoreText(tip)}, ${points} Punkte`);
      cell.title = `${prefix}${scoreText(tip)} · ${points} Punkte`;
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

  function matrix(event, matches, current, players, activeId, readEntry, label = 'Tippübersicht') {
    const wrap = element('div', undefined, 'prediction-table-wrap');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Tippmatrix, horizontal scrollbar');
    const table = element('table', undefined, 'rt prediction-table');
    table.setAttribute('aria-label', label);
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
    const scoring = event.predictionScoring;
    const rows = players.map(player => {
      const ownMatches = matches.map(match => isOwnPrediction(scoring, match, player.id));
      const tips = matches.map((match, i) => {
        const entry = readEntry(player.id, match);
        return ownMatches[i] && !entry?.automatic ? null : entry;
      });
      const points = tips.map((tip, index) => predictionPoints(scoring, matches[index], tip?.score));
      return { ...player, tips, ownMatches, points, total: points.reduce((sum, score) => sum + (score ?? 0), 0) };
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
      row.tips.forEach((tip, i) => tr.append(tipCell(tip, row.points[i], own, scoring, row.ownMatches[i], isPlayed(matches[i]))));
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
      const player = participant(event, name);
      player.classList.add('prediction-counter-name');
      player.title = name;
      if (player instanceof HTMLButtonElement) player.type = 'button';
      return { ...control, player };
    });
    const [left, right] = controls;
    fields.append(left.player, left.field, separator, right.field, right.player);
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
      closed = ['closed', 'fixture_changed', 'signed_out', 'own_match'].includes(result.error);
      update();
      if (!result.saved) {
        const messages = {
          closed: 'Die Tippabgabe für diese Partie ist geschlossen.',
          fixture_changed: 'Die Paarung hat sich geändert. Bitte lade die Seite neu.',
          signed_out: 'Bitte melde dich erneut an.',
          own_match: 'Für deine eigene Partie erhältst du automatisch einen Tipp.'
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
    const ownNotice = element('p', 'Für deine eigenen Partien erhältst du automatisch einen Tipp aus den Fremdtipps.', 'hint');
    toolbar.append(ownNotice);
    if (matches.some(match => !isPlayed(match) && predictionClosed(match))) {
      toolbar.append(element('p', 'Für bereits gestartete Partien ist die Tippabgabe geschlossen.', 'hint'));
    }

    function renderEntries() {
      list.replaceChildren();
      const open = eligible.filter(match => !isOwnPrediction(event.predictionScoring, match, activeName));
      ownNotice.hidden = !activeName || open.length === eligible.length;
      if (!activeName) return;
      if (!open.length) list.append(element('p', 'Gerade sind keine Partien tippbar.', 'hint'));
      else list.append(...open.map(match => {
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

  function scoringLegend(scoring) {
    const text = `${scoring.exact} Punkte für das exakte Leg-Ergebnis, ${scoring.winner} für den richtigen Sieger, 0 sonst.`;
    return element('p', text, 'hint prediction-scoring-legend');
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
    const tests = testPredictionMatches(data.matches);
    const current = matches.find(match => match.dart && !isPlayed(match)) ?? matches.find(match => !isPlayed(match) && !match.closed);
    const tips = new Map(data.tips.map(tip => [JSON.stringify([tip.player, tip.match]), tip]));
    const readEntry = (player, match) => tips.get(JSON.stringify([player, match.id]));
    const testSection = element('section', undefined, 'widget-group');
    testSection.append(element('h2', 'Testpartien'));

    function entryList(eligible, focus) {
      const list = element('div', undefined, 'prediction-entries');
      for (const match of eligible) {
        list.append(entryCard(event, match, focus, readEntry(data.viewer, match)?.score, async score => {
          const result = await data.save(match, score);
          if (result.error === 'signed_out') void refresh();
          return result;
        }));
      }
      return list;
    }

    page.replaceChildren();
    if (entry && viewer) {
      const session = element('a', 'Angemeldet als ' + viewer.name, 'hint');
      const bar = element('div', undefined, 'prediction-toolbar');
      bar.append(linkTo(session, 'profil'));
      page.append(bar);
    }
    if (!entry) {
      if (tests.length) {
        testSection.append(matrix(event, tests, tests.find(match => !predictionClosed(match)), data.players,
          data.viewer, readEntry, 'Tippübersicht der Testpartien'));
        page.append(testSection);
      }
      page.append(matrix(event, matches, current, data.players, data.viewer, readEntry),
        scoringLegend(event.predictionScoring));
      return;
    }
    if (!viewer) {
      const login = element('a', 'Anmelden', 'secondary-button prediction-login-link');
      page.append(linkTo(login, 'profil'));
      return;
    }
    if (tests.length) {
      const openTests = tests.filter(match => !predictionClosed(match) && match.players.every(Boolean));
      testSection.append(openTests.length ? entryList(openTests, openTests[0])
        : element('p', 'Die Tippabgabe für die Testpartien ist geschlossen.', 'hint'));
      page.append(testSection);
    }
    const open = matches.filter(match => !predictionClosed(match) && match.players.every(Boolean));
    const eligible = open.filter(match => !isOwnPrediction(event.predictionScoring, match, viewer.id));
    if (eligible.length < open.length) {
      page.append(element('p', 'Für deine eigenen Partien erhältst du automatisch einen Tipp aus den Fremdtipps.', 'hint'));
    }
    if (!eligible.length) {
      const noPairings = matches.length > 0 && matches.every(match => match.players.every(player => !player));
      const message = noPairings ? 'Die reguläre Tippabgabe öffnet, sobald die Paarungen feststehen.' : 'Gerade sind keine regulären Partien tippbar.';
      page.append(element('p', message, 'hint'));
      return;
    }
    page.append(entryList(eligible, current));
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
      if (!scoring) page.append(element('p', 'Für diese Saison sind keine Tipps erfasst.', 'hint'));
      const players = names.map(name => ({ id: name, name }));
      page.append(matrix(event, matches, current, players, activeName, (name, match) => {
        if (isOwnPrediction(scoring, match, name)) {
          if (!isPlayed(match)) return null;
          const otherTips = names.filter(player => predictionSide(match, player) < 0)
            .map(player => readTip(event, player, match)).filter(Boolean);
          const score = automaticPrediction(otherTips, predictionSide(match, name));
          return score ? { score, automatic: true } : null;
        }
        const score = readTip(event, name, match);
        return score ? { score } : null;
      }));
      if (scoring) page.append(scoringLegend(scoring));
      content.append(page);
    }
    if (event.id === archive.id) {
      const link = element('a', 'Zur ' + upcoming.title, 'prediction-upcoming');
      content.querySelector('.prediction-page > .hint').append('\u00a0', linkTo(link, entry ? 'tippabgabe' : 'tippspiel', upcoming));
    }
  }

  return { render };
}
