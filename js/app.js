(() => {
  const selector = document.querySelector('select');
  const nav = [...document.querySelectorAll('nav a')];
  const content = document.querySelector('#content');
  const dialog = document.querySelector('dialog');
  const profile = document.querySelector('#profile');

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function section(title, ...children) {
    const section = element('section');
    section.append(element('h2', title), ...children);
    return section;
  }

  // Der Spielzettel gibt die Platzierung vor. Die Bilanz bezieht sich nur auf die gewählten Runden.
  function standings(order, rounds) {
    const rows = order.map((name, i) => ({ name, rank: i + 1, played: 0, wins: 0, won: 0, lost: 0 }));
    const byName = new Map(rows.map(row => [row.name, row]));
    for (const { matches } of rounds) {
      for (const [a, b, x, y] of matches) {
        for (const [name, won, lost] of [[a, x, y], [b, y, x]]) {
          const row = byName.get(name);
          row.played++;
          row.wins += Number(won > lost);
          row.won += won;
          row.lost += lost;
        }
      }
    }
    return rows;
  }

  function matchList(matches) {
    const list = element('div', undefined, 'matches');
    for (const [a, b, x, y] of matches) {
      const played = x != null && y != null;
      const card = element('div', undefined, played ? 'match-card is-played' : 'match-card');
      card.append(element('span', a, x > y ? 'winner' : ''),
        element('strong', played ? x + ' : ' + y : 'vs.', 'score'),
        element('span', b, x < y ? 'winner' : ''));
      list.append(card);
    }
    return list;
  }

  function roundList(rounds, name) {
    const list = element('div', undefined, 'groups');
    for (const round of rounds) {
      const matches = round.matches.filter(([a, b]) => !name || a === name || b === name);
      if (matches.length) list.append(section(round.title, matchList(matches)));
    }
    return list;
  }

  function playerButton(event, name) {
    const button = element('button', name);
    button.onclick = () => {
      const row = standings(event.finalOrder, event.rounds).find(player => player.name === name);
      document.querySelector('#name').textContent = name;
      profile.replaceChildren(element('p', event.title + ' · Platz ' + row.rank + ' · Legs ' + row.won + ':' + row.lost),
        roundList(event.rounds, name));
      dialog.showModal();
      dialog.scrollTop = 0;
    };
    return button;
  }

  function table(event, title, rows) {
    const table = element('table');
    table.setAttribute('aria-label', title);
    const header = table.createTHead().insertRow();
    for (const label of ['#', 'Spieler', 'Sp.', 'S', 'N', 'Legs', '+/−']) {
      header.append(element('th', label));
    }
    const body = table.createTBody();
    for (const row of rows) {
      const tr = body.insertRow();
      tr.insertCell().textContent = row.rank;
      tr.insertCell().append(playerButton(event, row.name));
      const diff = row.won - row.lost;
      for (const value of [row.played, row.wins, row.played - row.wins, row.won + ':' + row.lost, diff > 0 ? '+' + diff : diff]) {
        tr.insertCell().textContent = value;
      }
    }
    return section(title, table);
  }

  function renderArchive(event, page) {
    const [preliminary, ...playoffs] = event.rounds;
    if (page === '#start' || page === '#rangliste') {
      content.append(table(event, 'Endstand', standings(event.finalOrder, event.rounds)));
      if (page === '#start') content.append(roundList(playoffs.reverse()));
      else content.append(table(event, 'Vorrunde', standings(event.preliminaryOrder, [preliminary])));
    } else if (page === '#partien') {
      content.append(roundList(event.rounds));
    } else {
      const players = element('div', undefined, 'players');
      for (const name of [...event.finalOrder].sort((a, b) => a.localeCompare(b, 'de'))) {
        players.append(playerButton(event, name));
      }
      content.append(section('Spieler', players));
    }
  }

  function renderPlan(event, page) {
    const { groups, groupSize, startPoints, groupWinsNeeded, playoffWinsNeeded, playoffs } = event;
    const count = groups.length * groupSize;
    const groupMatches = count * (groupSize - 1) / 2;
    const overview = element('div', undefined, 'groups');
    const format = wins => startPoints + ' · ' + wins + ' Gewinnlegs';
    if (page === '#spieler') {
      content.append(section('Spieler', element('p', 'Die ' + count + ' Teilnehmer stehen noch nicht fest.')));
      return;
    }
    if (page !== '#partien') {
      overview.append(section('Gruppenphase',
        element('p', format(groupWinsNeeded), 'format'),
        element('p', 'In jeder Gruppe spielt jeder einmal gegen jeden. Die beiden Besten jeder Gruppe erreichen das Halbfinale.')));
      for (const group of groups) {
        overview.append(section('Gruppe ' + group, element('p', groupSize + ' Startplätze · Einteilung offen')));
      }
      content.append(overview);
    }
    if (page === '#rangliste') return;
    const schedule = element('div', undefined, 'groups');
    if (page === '#partien') {
      schedule.append(section('Gruppenphase', element('p', format(groupWinsNeeded), 'format'),
        element('p', groupMatches + ' Partien · Die Paarungen folgen nach der Gruppeneinteilung.')));
    }
    const bracket = section('Finalrunde', element('p', format(playoffWinsNeeded), 'format'));
    for (const [title, a, b] of playoffs) {
      bracket.append(element('h3', title), matchList([[a, b]]));
    }
    schedule.append(bracket);
    content.append(schedule);
  }

  const events = [archive, upcoming];
  function render() {
    const event = events[selector.selectedIndex];
    const current = nav.find(a => a.hash === location.hash) || nav[0];
    for (const a of nav) {
      a.classList.toggle('active', a === current);
      if (a === current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    dialog.close();
    profile.replaceChildren();
    document.querySelector('#name').textContent = '';
    content.replaceChildren();
    const finished = Boolean(event.finalOrder);
    document.querySelector('.eyebrow').textContent = event.title + (finished ? ' · Endergebnis' : ' · Vorläufiger Modus');
    document.title = 'Kapuziner-Dart-WM · ' + event.title;
    if (finished) renderArchive(event, current.hash);
    else renderPlan(event, current.hash);
    window.scrollTo(0, 0);
  }

  events.forEach(event => selector.add(new Option(event.title)));
  selector.onchange = render;
  window.addEventListener('hashchange', render);
  render();
})();
