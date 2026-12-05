// Every level can be solved, checked without a browser: tools/check-levels.mjs runs the game's own planner on every
// wiring of every level, wide and tall, and every combo on every pair.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkLevels, loadRules } from '../tools/check-levels.mjs';

test('every level ships broken, its solution runs clean, and every pair needs its combo', () => {
  const { problems } = checkLevels();
  assert.deepEqual(problems, []);
});

test('each pair is cleared by its own two moves, in order, and not the other way round', () => {
  const { pairWins } = checkLevels(),
    G = loadRules(),
    say = c => c.map(m => G.MOVES[m]).join(', ');
  for (const [pair, [wide, tall]] of Object.entries(pairWins)) {
    const [a, b] = G.partsOf(pair);
    assert.deepEqual(wide.map(say), tall.map(say), `${pair} works the same on any screen`);
    assert.ok(wide.map(say).includes(`${G.MAIN[a]}, ${G.MAIN[b]}`), `${pair}: ${G.MAIN[a]} then ${G.MAIN[b]}`);
    assert.ok(!wide.map(say).includes(`${G.MAIN[b]}, ${G.MAIN[a]}`), `${pair}: not the other way round`);
  }
});

test('a pair crashes on something real when a step is wrong', () => {
  const G = loadRules(),
    lv = course => ({ course });
  // ducking under a bar, then nothing for the spike behind it: it hits the spike
  let P = G.plan('t', [-1, 1, 2, -1], null, false, lv(['gap', 'bar+spike', 'gap']));
  assert.equal(P.slots[1].bad.type, 'spike');
  // leaping a spike with a bar right behind it: it comes down on the bar
  P = G.plan('t', [4, -1, 2, -1], [2, 1], false, lv(['gap', 'spike+bar', 'gap']));
  assert.equal(P.slots[1].bad.type, 'bar');
  assert.ok(P.slots[1].bad.by, 'the leap carried it there');
  // the moves the wrong way round: duck at a spike
  P = G.plan('t', [4, -1, 2, -1], [1, 0], false, lv(['gap', 'spike+bar', 'gap']));
  assert.equal(P.slots[1].bad.type, 'spike');
  // a lone thing on the combo does both moves, and a hop on open floor is harmless
  P = G.plan('t', [-1, 4, 2, -1], [1, 0], false, lv(['bar', 'gap', 'bar']));
  assert.ok(P.slots.every(q => q.ok));
  assert.equal(P.slots[0].parts.length, 2);
});
