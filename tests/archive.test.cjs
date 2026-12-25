const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const source = readFileSync(require.resolve('../js/seasons.js'), 'utf8');
const { preliminaryOrder, finalOrder, rounds } = runInNewContext(source + '\narchive');

test('Jede Vorrundenpaarung kommt einmal vor und jede Partie endet beim Gewinnziel', () => {
  assert.equal(new Set(preliminaryOrder).size, 7);
  const pairs = new Set();
  for (const round of rounds) {
    for (const [a, b, x, y] of round.matches) {
      assert.ok(a !== b && preliminaryOrder.includes(a) && preliminaryOrder.includes(b));
      assert.ok(x !== y && [x, y].every(n => Number.isInteger(n) && n >= 0));
      assert.equal(Math.max(x, y), round.winsNeeded);
      if (round === rounds[0]) pairs.add([a, b].sort().join('/'));
    }
  }
  assert.equal(pairs.size, 21);
  assert.equal(rounds[0].matches.length, 21);
  assert.equal(rounds.flatMap(r => r.matches).reduce((sum, [, , x, y]) => sum + x + y, 0), 68);
});

test('Halbfinals, Platzierungsspiel und Finale stimmen mit den beiden Ranglisten überein', () => {
  const [, semi, bronze, final] = rounds;
  const outcome = ([a, b, x, y]) => x > y ? [a, b] : [b, a];
  const semifinalists = semi.matches.flatMap(m => m.slice(0, 2));
  assert.deepEqual(new Set(semifinalists), new Set(preliminaryOrder.slice(0, 4)));
  const [first, second] = semi.matches.map(outcome);
  for (const [index, round] of [final, bronze].entries()) {
    assert.deepEqual(new Set(round.matches[0].slice(0, 2)), new Set([first[index], second[index]]));
  }
  assert.deepEqual([...finalOrder], [...outcome(final.matches[0]), ...outcome(bronze.matches[0]), ...preliminaryOrder.slice(4)]);
});
