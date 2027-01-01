const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = readFileSync(require.resolve('../js/dart-routing.js'), 'utf8');
const { dartRoute, dartPageUrl } = runInNewContext(source + '\n({ dartRoute, dartPageUrl })', { URL });
const base = new URL('https://example.test/turniere/kapuziner-dart-wm/');

test('Jede Online-Ansicht hat einen eigenen Pfad für WM 2027 und WM 2026', () => {
  for (const [page, path] of [['spielplan', ''], ['statistik', 'statistik/'], ['tippspiel', 'tippspiel/'],
    ['tippabgabe', 'tippabgabe/'], ['profil', 'profil/']]) {
    for (const archived of [false, true]) {
      const current = new URL('?saison=2026&seite=profil', base);
      const url = dartPageUrl(base, { page, archived }, current);
      assert.equal(url.href, new URL(archived ? 'wm26/' + path.replace(/\/$/, '') : path, base).href);
      assert.equal(dartRoute(base, url).page, page);
      assert.equal(dartRoute(base, url).archived, archived);
    }
  }
});

test('Bisherige Sprungmarken und lokale Dateilinks öffnen die richtige Ansicht', () => {
  const legacy = new URL('?saison=2026#tippen', base);
  assert.equal(dartRoute(base, legacy).page, 'tippabgabe');
  assert.equal(dartRoute(base, legacy).archived, true);
  assert.equal(dartPageUrl(base, dartRoute(base, legacy), legacy).href, base.href + 'wm26/tippabgabe');
  assert.equal(dartRoute(base, new URL('statistik/index.html', base)).page, 'statistik');
  const archiveIndex = new URL('wm26/statistik/index.html', base);
  assert.equal(dartRoute(base, archiveIndex).page, 'statistik');
  assert.equal(dartRoute(base, archiveIndex).archived, true);
  const file = new URL('file:///turniere/kapuziner-dart-wm/index.html');
  const local = dartPageUrl(file, { page: 'profil', archived: true }, file);
  assert.equal(local.href, file.href + '?seite=profil&saison=2026');
  assert.equal(dartRoute(file, local).page, 'profil');
});

test('Jede Partie der WM 2027 hat eine eigene Adresse und eine Unterseite', () => {
  for (let match = 1; match <= 22; match++) {
    const url = dartPageUrl(base, { page: 'spielplan', archived: false, match }, new URL('?seite=spielplan&partie=' + match, base));
    assert.equal(url.href, base.href + 'partie-' + match);
    for (const address of [url, new URL(url.href + '/'), new URL('index.html?partie=' + match, base)]) {
      const route = dartRoute(base, address);
      assert.equal(route.page, 'spielplan');
      assert.equal(route.match, match);
    }
    const page = readFileSync(require.resolve('../kapuziner-dart-wm/partie-' + match + '/index.html'), 'utf8');
    assert.ok(page.includes("openDartPage('spielplan', false, { match: " + match + ' })'));
  }
  const file = new URL('file:///turniere/kapuziner-dart-wm/index.html');
  const local = dartPageUrl(file, { page: 'spielplan', archived: false, match: 7 }, file);
  assert.equal(local.href, file.href + '?partie=7');
  assert.equal(dartRoute(file, local).match, 7);
});

test('Ungültige Partien und andere Ansichten öffnen keine Partie', () => {
  for (const path of ['', '?partie=abc', 'partie-', 'partie-x', 'statistik/?partie=7', 'wm26/?partie=7']) {
    assert.equal(dartRoute(base, new URL(path, base)).match, null);
  }
});

test('Jeder Spieler hat eine eigene Profiladresse und eine Unterseite', () => {
  const seasons = readFileSync(require.resolve('../js/seasons.js'), 'utf8');
  const { dartProfiles } = runInNewContext(seasons + '\n({ dartProfiles })');
  assert.equal(dartProfiles.size, 10);
  for (const player of dartProfiles.keys()) {
    const url = dartPageUrl(base, { page: 'spielplan', archived: false, player }, base);
    assert.equal(url.href, base.href + 'profil/' + player);
    for (const address of [url, new URL(url.href + '/'), new URL('index.html?seite=profil&spieler=' + player, base)]) {
      const route = dartRoute(base, address);
      assert.equal(route.player, player);
      assert.equal(route.page, 'spielplan');
      assert.equal(route.match, null);
    }
    const page = readFileSync(require.resolve('../kapuziner-dart-wm/profil/' + player + '/index.html'), 'utf8');
    assert.ok(page.includes("openDartPage('profil', false, { player: '" + player + "' })"));
  }
  assert.equal(dartRoute(base, new URL('profil/', base)).page, 'profil');
  assert.equal(dartRoute(base, new URL('profil/', base)).player, null);
  const file = new URL('file:///turniere/kapuziner-dart-wm/index.html');
  const local = dartPageUrl(file, { page: 'spielplan', archived: false, player: 'jona' }, file);
  assert.equal(local.href, file.href + '?seite=profil&spieler=jona');
  assert.equal(dartRoute(file, local).player, 'jona');
});
