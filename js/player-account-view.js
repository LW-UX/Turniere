function playerAccountView({ element, api, tournament, profileParts, setPageTitle, linkTo }) {
  let page, event, details, viewer, profileKey;

  function loginForm(players, refresh) {
    const form = element('form', undefined, 'auth-form profile-login');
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
        const error = await api.login(tournament.id, player, code);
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

  function shortcut(label, target) {
    const link = element('a', label, 'secondary-button profile-action');
    return linkTo(link, target, tournament);
  }

  function update(season) {
    event = season;
    if (!viewer || !details?.isConnected) return;
    const row = tournamentStats(season).players.find(player => player.name === viewer.name);
    const fixtures = season.dartOnline?.fixtures.map(match => [match.names, match.legs]);
    const key = JSON.stringify([season.id, row, fixtures]);
    if (key === profileKey) return;
    profileKey = key;
    if (row) {
      const activeTab = details.querySelector('[data-profile-view][aria-selected="true"]');
      const restoreFocus = activeTab && document.activeElement === activeTab;
      details.replaceChildren(...profileParts(season, row, 'account-profile', activeTab?.dataset.profileView));
      if (restoreFocus) document.getElementById(activeTab.id)?.focus({ preventScroll: true });
    } else {
      const message = season.id === tournament.id
        ? 'Deine Paarungen stehen nach der Auslosung fest.' : 'Für diese Ausgabe gibt es keine Spielstatistik für dich.';
      details.replaceChildren(element('p', message, 'hint'));
    }
  }

  function signedIn(target, logout) {
    const signOut = element('button', 'Abmelden', 'secondary-button');
    signOut.type = 'button';
    setPageTitle(viewer.name, signOut);
    const actions = element('div', undefined, 'profile-actions');
    actions.append(shortcut('Zur Tippabgabe', 'tippabgabe'), shortcut('Zum Liveticker', 'spielplan'));
    const status = element('p', undefined, 'hint');
    status.setAttribute('role', 'status');
    status.hidden = true;
    details = element('div', undefined, 'player-profile-content account-profile-content');
    target.replaceChildren(actions, status, details);
    update(event);

    signOut.addEventListener('click', async () => {
      signOut.disabled = true;
      status.hidden = true;
      try {
        await logout();
        if (target.isConnected) await load(target);
      } catch {
        status.textContent = 'Abmelden gerade nicht möglich.';
        status.hidden = false;
      } finally { signOut.disabled = false; }
    });
  }

  async function load(target) {
    viewer = null;
    profileKey = undefined;
    setPageTitle('Profil');
    target.replaceChildren(element('p', 'Profil wird geladen …', 'hint'));
    let data;
    try { data = await api.load(tournament.id); }
    catch {
      const retry = element('button', 'Erneut versuchen', 'secondary-button');
      retry.type = 'button';
      retry.onclick = () => load(target);
      target.replaceChildren(element('p', 'Anmeldung gerade nicht verfügbar.', 'hint'), retry);
      return;
    }
    if (target !== page || !target.isConnected) return;
    viewer = data.players.find(player => player.id === data.viewer);
    if (viewer) signedIn(target, data.logout);
    else {
      const players = data.players.filter(player => player.canLogin);
      target.replaceChildren(players.length ? loginForm(players, () => {
        if (target.isConnected) return load(target);
      }) : element('p', 'Die Spieler-Codes für diese Saison sind noch nicht eingerichtet.', 'hint'));
    }
  }

  function render(content, season) {
    event = season;
    page = element('section', undefined, 'account-profile');
    content.append(page);
    if (api) void load(page);
    else page.append(element('p', 'Die Anmeldung ist auf der Online-Seite verfügbar.', 'hint'));
  }

  return { render, update };
}
