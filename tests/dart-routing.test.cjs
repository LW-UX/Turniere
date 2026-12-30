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
