// Plays every page change and checks each one finishes on the page it was going to, with no errors.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle, SHOTS } from './harness.mjs';

// [name, from page, to page]. Pages: 0 home, 1 mind, 2 test, 3 levels, 4 settings
const CASES = [
  ['start', -1, 0],
  ['dive', 0, 1],
  ['dive-out', 1, 0],
  ['boot', 1, 2],
  ['leap', 2, 3],
  ['dive', 3, 1],
  ['dive-out', 1, 3],
  ['rise', 2, 1],
  ['home', 2, 0],
  ['dash', 0, 2],
  ['dash', 3, 2],
  ['anagram', 3, 0],
  ['anagram', 0, 3],
  ['wipe', 1, 0],
  ['set-home', 0, 4],
  ['out-home', 4, 0],
  ['set-mind', 1, 4],
  ['out-mind', 4, 1],
  ['set-test', 2, 4],
  ['out-test', 4, 2],
  ['set-levels', 3, 4],
  ['out-levels', 4, 3],
];

test('every page change plays to the end', { timeout: 300_000 }, async () => {
  const { browser, page, errors } = await openGame({ width: 1280, height: 800 });
  try {
    const names = await page.evaluate(() => demo.names);
    for (const [name] of CASES) assert.ok(names.includes(name), `${name} exists`);

    for (const [name, from, to] of CASES) {
      if (from >= 0) await page.evaluate(p => demo.settle(p), from);
      await step(page, 0.5, 15);
      assert.ok(await page.evaluate(([n, a, b]) => demo.run(n, a, b), [name, from, to]), `${name} starts`);
      const dur = await page.evaluate(() => demo.trDur);
      assert.ok(dur > 0 && dur < 6, `${name} has a sensible length (${dur.toFixed(2)}s)`);
      await step(page, dur / 2, 15);
      await page.screenshot({ path: `${SHOTS}/transition-${name}-${from}-${to}-middle.png` });
      await untilIdle(page);
      assert.equal(await page.evaluate(() => demo.page), to, `${name} lands on page ${to}`);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('going into the Mind takes a different way each time, and all four come up', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame({ width: 1280, height: 800 });
  try {
    // levels from every chapter, from Levels and from the title, and the same level twice in a row
    const seen = new Set();
    let prev = -1;
    for (const [L, from] of [
      [0, 3],
      [1, 0],
      [1, 3],
      [4, 3],
      [6, 0],
      [8, 3],
      [11, 0],
      [12, 3],
      [15, 0],
    ]) {
      await page.evaluate(([L, from]) => (demo.startLevel(L), demo.settle(from)), [L, from]);
      await step(page, 0.5, 15);
      assert.ok(await page.evaluate(from => demo.run('dive', from, 1), from));
      const k = await page.evaluate(() => demo.diveWay);
      assert.ok(k >= 0 && k !== prev, `level ${L + 1} goes in a new way (${k}, last ${prev})`);
      prev = k;
      seen.add(k);
      const dur = await page.evaluate(() => demo.trDur);
      assert.ok(dur >= 0.9 && dur <= 1.8, `it takes 0.9 to 1.8 s (${dur.toFixed(2)})`);
      await step(page, dur * 0.4, 12);
      await page.screenshot({ path: `${SHOTS}/transition-dive-way${k + 1}-${from}.png` });
      await untilIdle(page);
      assert.equal(await page.evaluate(() => demo.page), 1, 'lands on the Mind');
    }
    assert.equal(seen.size, 4);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('the opening builds the title, keeps the hint away, and a key skips it', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame({ width: 1280, height: 800 });
  try {
    // played the way the game loads: the title it lands on is set up as soon as it starts, every wire in
    await page.evaluate(() => demo.run('start', -1, 0));
    const dur = await page.evaluate(() => demo.trDur);
    assert.ok(dur >= 1.5 && dur <= 2.2, `it takes 1.5 to 2.2 s (${dur.toFixed(2)})`);
    await step(page, 0.5, 15);
    const h = await page.evaluate(() => ({ built: demo.homeState().built, wire: demo.homeState().wire }));
    assert.ok(h.built, 'the title is built by the opening, not by an opening of its own');
    assert.deepEqual(h.wire, [0, 1, 2, 3]);
    assert.ok(await page.evaluate(() => demo.hint.state.hidden), 'the hint is away while it plays');
    await step(page, dur - 0.5 - 0.05, 30);
    assert.ok(await page.evaluate(() => demo.busy), 'still playing');
    assert.ok(await page.evaluate(() => demo.hint.state.hidden), 'and the title has nothing to hint');
    await untilIdle(page);
    assert.equal(await page.evaluate(() => demo.page), 0);
    // the robot sets off a moment after it lands, getting set first
    const go = await page.evaluate(() => demo.homeState().run0 - demo.clock);
    assert.ok(go > 0 && go < 0.5, `the robot sets off a moment after (${go.toFixed(2)} s)`);

    // again, and a key part way through hurries it to its end
    await page.evaluate(() => demo.run('start', -1, 0));
    await step(page, 0.4, 12);
    await page.keyboard.press('x');
    const left = await untilIdle(page);
    assert.ok(left < 0.5, `a key ends it quickly (${left.toFixed(2)} s)`);
    assert.equal(await page.evaluate(() => demo.page), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
