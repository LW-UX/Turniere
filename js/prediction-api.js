const predictionSessionKey = tournament => 'turniere:predictions:session:' + tournament;

function predictionApi() {
  if (location.protocol === 'file:') return null;
  const endpoint = 'https://xorbetoycdlxmilyqqvj.supabase.co/rest/v1/rpc/dart_prediction_';
  const temporarySessions = new Map();

  function tokenFor(tournament) {
    if (temporarySessions.has(tournament)) return temporarySessions.get(tournament);
    try { return localStorage.getItem(predictionSessionKey(tournament)); }
    catch { return null; }
  }

  function setToken(tournament, token) {
    const key = predictionSessionKey(tournament);
    try {
      if (token) localStorage.setItem(key, token);
      else localStorage.removeItem(key);
      temporarySessions.delete(tournament);
    } catch { temporarySessions.set(tournament, token); }
  }

  async function call(action, tournament, args) {
    const response = await fetch(endpoint + action, {
      method: 'POST',
      cache: 'no-store',
      headers: { apikey: turnierePredictionKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_tournament: tournament, ...args })
    });
    if (!response.ok) throw new Error('Das Tippspiel ist gerade nicht erreichbar.');
    if (action !== 'logout') return response.json();
  }

  async function login(tournament, player, pin) {
    const result = await call('login', tournament, { p_player: player, p_pin: pin });
    if (result.token) {
      setToken(tournament, result.token);
      window.dispatchEvent(new Event('turniere-dart-session'));
    }
    return result.error;
  }

  async function load(tournament) {
    const token = tokenFor(tournament);
    const data = await call('snapshot', tournament, { p_token: token });
    if (token !== tokenFor(tournament)) return load(tournament);
    if (token && !data.viewer) setToken(tournament, null);
    return {
      ...data,
      save: (match, score) => token !== tokenFor(tournament) ? { error: 'signed_out' }
        : call('save', tournament, {
          p_token: token, p_match: match.id,
          p_player_a: match.players[0], p_player_b: match.players[1],
          p_legs_a: score[0], p_legs_b: score[1]
        }),
      logout: async () => {
        await call('logout', tournament, { p_token: token });
        if (token === tokenFor(tournament)) {
          setToken(tournament, null);
          window.dispatchEvent(new Event('turniere-dart-session'));
        }
      }
    };
  }
  return { login, load, tokenFor };
}
