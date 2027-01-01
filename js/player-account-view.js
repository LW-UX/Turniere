function playerAccountView({ element, api, tournament, profileContent, setPageTitle }) {
  let page, event, profile, viewer;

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

  function update(season) {
    event = season;
    if (profile?.root.isConnected) profile.update(season);
  }

  function signedIn(target, logout) {
    const signOut = element('button', 'Abmelden', 'secondary-button');
    signOut.type = 'button';
    setPageTitle(viewer.name, signOut);
    const status = element('p', undefined, 'hint');
    status.setAttribute('role', 'status');
    status.hidden = true;
    profile = profileContent(event, viewer.name, {
      emptyMessage: seasonId => seasonId === tournament.id
        ? 'Deine Paarungen stehen nach der Auslosung fest.' : 'Für diese Ausgabe gibt es keine Spielstatistik für dich.'
    });
    const details = element('div', undefined, 'player-profile-content account-profile-content');
    details.append(profile.root);
    target.replaceChildren(details, status);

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
    profile = undefined;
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
      }) : element('p', 'Die Spieler-Codes für die ' + tournament.title + ' sind noch nicht eingerichtet.', 'hint'));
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
