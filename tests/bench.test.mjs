// The transition bench (dist/rewire.bench.html): every transition it lists plays from its first page and lands on the
// right one, a held run stays still and doesn't finish, and the bench never gets into the file that ships.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle } from './harness.mjs';

test('the bench is not in the game that ships', { timeout: 60_000 }, async () => {
  const { browser, page, errors } = await openGame({ release: true });
  try {
    await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(() => !!document.querySelector('#bench') || typeof window.bench), 'undefined');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('every transition on the bench plays and lands where it says', { timeout: 300_000 }, async () => {
  const { browser, page, errors } = await openGame({ bench: true });
  try {
    const cases = await page.evaluate(() => bench.cases);
    assert.ok(cases.length >= 20);
    const PG = ['Home', 'Mind', 'Test', 'Levels', 'Settings'];
    for (let i = 0; i < cases.length; i++) {
      await page.evaluate(i => bench.play(i, true), i);
      assert.ok(await page.evaluate(() => demo.busy), `${cases[i]} started`);
      await untilIdle(page, 10);
      const want = PG.indexOf(cases[i].split('→ ')[1]);
      assert.equal(await page.evaluate(() => demo.page), want, `${cases[i]} lands on ${PG[want]}`);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('a held run stays still, steps a frame at a time, and carries on when let go', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame({ bench: true });
  try {
    await page.evaluate(() => {
      bench.play(1, true); // Dive: Home to Mind
      bench.seek(0.5);
    });
    await step(page, 1, 30);
    let s = await page.evaluate(() => ({ st: bench.state, tr: demo.tr, t: demo.trT }));
    assert.equal(s.tr, 'dive');
    assert.equal(s.st.paused, true);
    assert.ok(Math.abs(s.t - 0.5) < 1e-6, 'held at 0.5 s while a second went by');
    await page.evaluate(() => bench.step(3));
    await step(page, 1 / 60, 1);
    s = await page.evaluate(() => ({ st: bench.state, t: demo.trT }));
    assert.ok(Math.abs(s.st.tp - (0.5 + 3 / 60)) < 1e-6, 'three frames on');
    await page.evaluate(() => bench.seek(99)); // to the end: it holds the last frame, it does not finish
    await step(page, 0.5, 15);
    assert.equal(await page.evaluate(() => demo.busy), true);
    await page.evaluate(() => bench.pause(false));
    await untilIdle(page);
    assert.equal(await page.evaluate(() => demo.page), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test(
  'Play starts the picked run, Esc closes the bench, and stepping back after a run picks up its last frame',
  { timeout: 120_000 },
  async () => {
    const { browser, page, errors } = await openGame({ bench: true, manual: false });
    try {
      // nothing has played yet: open the bench and press Play
      await page.click('#bnTab');
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => bench.state.open), true);
      await page.click('#bnPlay');
      await page.waitForFunction(() => demo.busy && !!demo.tr, null, { timeout: 5000 });
      // Esc closes the bench and does not reach the game (which would open Settings)
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => bench.state.open), false);
      // let it finish, then step back one frame: the run is held a frame before its end
      await page.waitForFunction(() => !demo.busy, null, { timeout: 15000 });
      await page.evaluate(() => bench.step(-1));
      const s = await page.evaluate(() => ({ busy: demo.busy, st: bench.state, D: demo.trDur }));
      assert.equal(s.busy, true);
      assert.equal(s.st.paused, true);
      assert.ok(Math.abs(s.st.tp - (s.D - 1 / 60)) < 1e-6, 'held one frame before the end');
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
);

test('the tab stays on the edge, clear of the game buttons, at every screen shape', { timeout: 120_000 }, async () => {
  for (const [width, height] of [
    [1440, 900],
    [800, 600],
    [390, 844],
    [2560, 1080],
  ]) {
    const { browser, page, errors } = await openGame({ bench: true, width, height });
    try {
      const r = await page.evaluate(() => {
        const box = el => {
          const b = el && el.getBoundingClientRect();
          return b && b.width ? [b.left, b.top, b.right, b.bottom] : null;
        };
        return {
          tab: box(document.querySelector('#bnTab')),
          others: [...document.querySelectorAll('#nav button, #back, #dock button')].map(box).filter(Boolean),
        };
      });
      const [l, t, rr, b] = r.tab;
      assert.ok(l >= 0 && rr <= width + 0.5 && t >= 0 && b <= height, `tab on screen at ${width}x${height}`);
      for (const o of r.others)
        assert.ok(o[2] <= l || o[0] >= rr || o[3] <= t || o[1] >= b, `tab clear of a button at ${width}x${height}`);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
});
