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
  return { page, archived: archivePath || url.searchParams.get('saison') === '2026' };
}

function dartPageUrl(base, { page, archived }, current = new URL(location.href)) {
  const local = base.protocol === 'file:';
  const path = dartPagePaths[page];
  const url = local ? new URL(base) : new URL(archived ? 'wm26/' + path.replace(/\/$/, '') : path, base);
  url.search = current.search;
  url.searchParams.delete('seite');
  url.searchParams.delete('saison');
  if (local && page !== 'spielplan') url.searchParams.set('seite', page);
  if (local && archived) url.searchParams.set('saison', '2026');
  return url;
}

// Die statischen Unterseiten laden die gemeinsame Turnierseite auch nach einem Neuladen.
function openDartPage(page, archived = false) {
  const home = archived && page !== 'spielplan' ? '../../index.html' : '../index.html';
  const url = new URL(home, location.href);
  url.search = location.search;
  url.searchParams.set('seite', page);
  if (archived) url.searchParams.set('saison', '2026');
  location.replace(url.href);
}
