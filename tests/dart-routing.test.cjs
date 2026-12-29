const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

const source = readFileSync(require.resolve('../js/dart-routing.js'), 'utf8');
const { dartRoute, dartPageUrl } = runInNewContext(source + '\n({ dartRoute, dartPageUrl })', { URL });
const base = new URL('https://example.test/turniere/kapuziner-dart-wm/');

test('Jede Online-Ansicht hat eine teilbare URL mit optionaler Archiv-Saison', () => {
  for (const [page, path] of [['spielplan', ''], ['statistik', 'statistik/'], ['tippspiel', 'tippspiel/'],
    ['tippabgabe', 'tippabgabe/'], ['profil', 'profil/']]) {
    for (const archived of [false, true]) {
      const current = new URL('?saison=2026&seite=profil', base);
      const url = dartPageUrl(base, { page, archived }, current);
      assert.equal(url.href, new URL(path + (archived ? '?saison=2026' : ''), base).href);
      assert.equal(dartRoute(base, url).page, page);
      assert.equal(dartRoute(base, url).archived, archived);
    }
  }
});

test('Bisherige Sprungmarken und lokale Dateilinks öffnen die richtige Ansicht', () => {
  const legacy = new URL('?saison=2026#tippen', base);
  assert.equal(dartRoute(base, legacy).page, 'tippabgabe');
  assert.equal(dartRoute(base, legacy).archived, true);
  assert.equal(dartRoute(base, new URL('statistik/index.html', base)).page, 'statistik');
  const file = new URL('file:///turniere/kapuziner-dart-wm/index.html');
  const local = dartPageUrl(file, { page: 'profil', archived: true }, file);
  assert.equal(local.href, file.href + '?seite=profil&saison=2026');
  assert.equal(dartRoute(file, local).page, 'profil');
});
