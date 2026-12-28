function dartLiveConnection(event, onUpdate, { send = false } = {}) {
  const endpoint = 'https://xorbetoycdlxmilyqqvj.supabase.co/rest/v1/rpc/dart_live_';
  const online = /^https?:$/.test(location.protocol);
  let snapshot, request = 0, loading = false;

  function token() {
    try { return localStorage.getItem(predictionSessionKey(event.id)); }
    catch { return null; }
  }

  async function call(action, args = {}) {
    const response = await fetch(endpoint + action, {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(8000),
      headers: { apikey: turnierePredictionKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_tournament: event.id, p_token: send ? token() : null, ...args })
    });
    if (action === 'snapshot' && response.status === 404 && !snapshot) return null;
    if (!response.ok) throw new Error('Dart-Spielstand gerade nicht erreichbar.');
    return response.json();
  }

  async function refresh() {
    const id = ++request;
    loading = true;
    try {
      const data = await call('snapshot');
      if (id !== request) return;
      snapshot = data;
      onUpdate(data, '');
    } catch {
      if (id === request) onUpdate(snapshot, 'Der gemeinsame Dart-Spielstand ist gerade nicht erreichbar.');
    } finally {
      if (id === request) loading = false;
    }
  }

  function save(fixture, runId, revision, status, session) {
    return call('save', {
      p_match: fixture.id, p_players: fixture.players, p_run: runId, p_revision: revision, p_status: status,
      p_visits: status === 'cancelled' ? [] : session.visits, p_starter: session.starter
    });
  }

  if (online) {
    void refresh();
    setInterval(() => { if (!document.hidden && !loading) void refresh(); }, 3000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
    window.addEventListener('storage', e => {
      if (e.key === predictionSessionKey(event.id)) void refresh();
    });
    window.addEventListener('turniere-dart-session', refresh);
  }
  return { save, refresh };
}
