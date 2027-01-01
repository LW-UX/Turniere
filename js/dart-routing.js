const dartPagePaths = {
  spielplan: '',
  statistik: 'statistik/',
  tippspiel: 'tippspiel/',
  tippabgabe: 'tippabgabe/',
  profil: 'profil/'
};

const legacyDartPages = {
  start: 'spielplan', rangliste: 'spielplan', spieler: 'spielplan', partien: 'spielplan',
  statistik: 'statistik', tipptabelle: 'tippspiel', tippen: 'tippabgabe', profil: 'profil'
};

function dartRoute(base, url = new URL(location.href)) {
  const legacy = url.hash.slice(1).split('/')[0];
  const requested = url.searchParams.get('seite');
  const path = url.pathname.slice(new URL('./', base).pathname.length).replace(/(?:\/?index\.html|\/)$/, '');
  const archivePath = path === 'wm26' || path.startsWith('wm26/');
  const section = archivePath ? path.slice('wm26/'.length) : path;
  const page = Object.hasOwn(legacyDartPages, legacy) ? legacyDartPages[legacy]
    : Object.hasOwn(dartPagePaths, requested) ? requested
    : Object.keys(dartPagePaths).find(key => dartPagePaths[key].replace(/\/$/, '') === section) ?? 'spielplan';
  const archived = archivePath || url.searchParams.get('saison') === '2026';
  const player = archived ? null : section.match(/^profil\/([^/]+)$/)?.[1]
    ?? (page === 'profil' ? url.searchParams.get('spieler') : null);
  const match = page === 'spielplan' && !archived && !player
    ? Number(section.match(/^partie-(\d+)$/)?.[1] ?? url.searchParams.get('partie')) || null : null;
  // Spielerprofile und Partiedetails liegen als Fenster über dem Spielplan.
  return { page: player ? 'spielplan' : page, archived, match, player };
}

function dartPageUrl(base, { page, archived, match, player }, current = new URL(location.href)) {
  const local = base.protocol === 'file:';
  const path = player ? 'profil/' + player : match ? 'partie-' + match : dartPagePaths[page];
  const url = local ? new URL(base) : new URL(archived ? 'wm26/' + path.replace(/\/$/, '') : path, base);
  url.search = current.search;
  url.searchParams.delete('seite');
  url.searchParams.delete('saison');
  url.searchParams.delete('partie');
  url.searchParams.delete('spieler');
  if (local && (player || page !== 'spielplan')) url.searchParams.set('seite', player ? 'profil' : page);
  if (local && archived) url.searchParams.set('saison', '2026');
  if (local && match) url.searchParams.set('partie', match);
  if (local && player) url.searchParams.set('spieler', player);
  return url;
}

// Die statischen Unterseiten laden die gemeinsame Turnierseite auch nach einem Neuladen.
function openDartPage(page, archived = false, { match, player } = {}) {
  const home = player || archived && page !== 'spielplan' ? '../../index.html' : '../index.html';
  const url = new URL(home, location.href);
  url.search = location.search;
  url.searchParams.set('seite', page);
  if (archived) url.searchParams.set('saison', '2026');
  if (match) url.searchParams.set('partie', match);
  if (player) url.searchParams.set('spieler', player);
  location.replace(url.href);
}
