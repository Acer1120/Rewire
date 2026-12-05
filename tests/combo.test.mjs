// Chapter 4: pairs and the Combo pin. Wiring to Combo, rolling its reels, a combo running both its moves with the
// brain showing each step, a pair crashing on the thing behind it, learning a combo, and saves old and new.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle, forward, runTest, SHOTS } from './harness.mjs';

// a level's Mind, with the chapter screens already seen
async function mindOf(page, L) {
  await page.evaluate(L => {
    demo.startLevel(L);
    demo.game.seenTut = true;
    demo.game.seen = { ch1: true, ch2: true, ch3: true };
    demo.settle(1);
  }, L);
  await step(page, 1.5, 45);
}

test(
  'the Combo pin takes wires by key, drop and tap, and its reels roll to a new move',
  { timeout: 90_000 },
  async () => {
    const { browser, page, errors } = await openGame();
    try {
      await mindOf(page, 12);
      const game = () => page.evaluate(() => ({ wire: demo.game.wire.slice(), combo: demo.game.combo.slice() }));
      assert.deepEqual((await game()).combo, [1, 0], 'level 13 ships with duck, then hop');
      // keys: 2 picks the bar wire, 5 is the Combo pin
      await page.keyboard.press('2');
      await page.keyboard.press('5');
      assert.equal((await game()).wire[1], 4, 'the bar wire is on Combo');
      // W rolls the second move on, Shift+W rolls it back
      await page.keyboard.press('w');
      assert.deepEqual((await game()).combo, [1, 1]);
      await page.keyboard.press('Shift+W');
      assert.deepEqual((await game()).combo, [1, 0]);
      // a tap on the first reel rolls it on (duck to leap), and it is still rolling a moment later
      const r0 = await page.evaluate(() => demo.reelScreen(0));
      await page.mouse.click(r0[0], r0[1]);
      assert.deepEqual((await game()).combo, [2, 0]);
      await step(page, 0.12, 4);
      await page.screenshot({ path: `${SHOTS}/combo-reel-rolling.png` });
      await page.mouse.click(r0[0], r0[1]);
      await page.mouse.click(r0[0], r0[1]);
      await page.mouse.click(r0[0], r0[1]);
      assert.deepEqual((await game()).combo, [1, 0], 'four taps go all the way round');
      // a plug dropped on the Combo pin: two wires can share it
      await page.evaluate(() => {
        const p = demo.geo().MG.pinL[4];
        demo.dropWire(0, p[0], p[1]);
      });
      assert.deepEqual((await game()).wire.slice(0, 2), [4, 4]);
      await step(page, 1, 30);
      await page.screenshot({ path: `${SHOTS}/combo-mind.png` });
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
);

test('a combo does both its moves, and the brain shows the call and then each step', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await mindOf(page, 12);
    await page.evaluate(() => demo.setWire([0, 4, 2, 3]));
    await forward(page);
    // watch the brain while it deals with the pair (the second thing: a bar with a spike behind it)
    const seen = [];
    for (let k = 0; k < 160; k++) {
      await step(page, 1 / 20, 2);
      const b = await page.evaluate(() => demo.brain());
      if (b.n === 2 && (b.phase === 'act' || b.phase === 'result')) seen.push(b.phase + b.sub);
      if (k === 80) await page.screenshot({ path: `${SHOTS}/combo-brain.png` });
    }
    const order = seen.filter((v, i) => v !== seen[i - 1]);
    assert.deepEqual(order.slice(0, 3), ['act0', 'act1', 'result1'], 'step 1, then step 2, then the result');
    const r = await runTest(page);
    assert.equal(r.v, 'pass');
    assert.equal(await page.evaluate(() => demo.testRun.stars), 3);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('a pair crashes on the thing behind it, and the dock says why', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await mindOf(page, 12);
    await forward(page);
    const r = await runTest(page);
    assert.equal(r.v, 'fail');
    const flag = await page.evaluate(() => demo.game.flag);
    assert.equal(flag.type, 'bar', 'the bar is the sensor that saw it');
    assert.match(flag.why, /the spike right behind it/);
    assert.match(await page.textContent('#dock'), /Plug the bar into Combo/);
    await page.screenshot({ path: `${SHOTS}/combo-pair-crash.png` });
    // back in the mind, the hint says what the last test showed
    await forward(page);
    assert.match(await page.textContent('#dock'), /Last test: Got past the bar/);
    // level 14 as it ships: the combo's moves are the wrong way round, so its first move meets the spike
    await mindOf(page, 13);
    await forward(page);
    assert.equal((await runTest(page)).v, 'fail');
    assert.equal(await page.evaluate(() => demo.game.flag.step), 0, 'the first step crashed');
    assert.match(await page.textContent('#dock'), /Combo ducked into a spike/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Let it learn can write the combo itself', { timeout: 240_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await mindOf(page, 13);
    await page.evaluate(() => (demo.game.trainNext = true));
    await page.evaluate(() => demo.fwd());
    await untilIdle(page);
    let r;
    for (let k = 0; k < 150; k++) {
      await step(page, 1, 30);
      r = await page.evaluate(() => ({ v: demo.testRun.verdict, combo: demo.testRun.combo.slice() }));
      if (r.v) break;
    }
    assert.equal(r.v, 'pass', 'it gets through');
    assert.deepEqual(r.combo, [0, 1], 'hop, then duck');
    assert.deepEqual(await page.evaluate(() => demo.game.combo), [0, 1], 'and the Mind keeps what it learned');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// reloads the page and waits for the title, stepping by hand again
async function reload(page) {
  await page.reload();
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(300);
    if (await page.evaluate(() => demo.page === 0 && !demo.busy)) break;
  }
  await page.evaluate(() => demo.step(0.001));
}

test(
  'an old save from the 12-level game loads, moves on to level 13, and the combo is saved',
  { timeout: 90_000 },
  async () => {
    const { browser, page, errors } = await openGame();
    try {
      // a save from before chapter 4: every level fixed, the last one still current, the ending seen
      await page.evaluate(() =>
        localStorage.setItem(
          'rewire.save.2',
          JSON.stringify({
            cur: 11,
            wire: [-1, 3, 0, 2],
            done: Array(12).fill(true),
            tests: Array(12).fill(1),
            stars: Array(12).fill(3),
            known: [],
            flag: null,
            seenTut: true,
            tutV: 2,
            guide: {},
            testsAll: 20,
            labRuns: 0,
            trained: false,
            lab: { course: ['spike', 'bar', 'gap'], wire: [0, 1, 2, 3] },
            seen: { ch1: true, ch2: true, end: true },
          })
        )
      );
      await reload(page);
      let g = await page.evaluate(() => ({ cur: demo.game.cur, wire: demo.game.wire, combo: demo.game.combo }));
      assert.equal(g.cur, 12, 'on to level 13');
      assert.deepEqual(g.wire, [0, 1, 2, 3]);
      assert.deepEqual(g.combo, [1, 0]);
      assert.equal(await page.evaluate(() => demo.game.done.filter(Boolean).length), 12, 'nothing fixed is lost');
      // the combo you write is saved with the wiring
      await page.evaluate(() => demo.settle(1));
      await step(page, 1, 30);
      await page.keyboard.press('q');
      await reload(page);
      g = await page.evaluate(() => ({ cur: demo.game.cur, combo: demo.game.combo }));
      assert.deepEqual(g.combo, [2, 0]);
      // a broken combo in a save is not trusted: the level's own comes back
      await page.evaluate(() => {
        const o = JSON.parse(localStorage.getItem('rewire.save.2'));
        o.combo = [9, 'hop'];
        localStorage.setItem('rewire.save.2', JSON.stringify(o));
      });
      await reload(page);
      assert.deepEqual(await page.evaluate(() => demo.game.combo), [1, 0]);
      // the 12-level ending was seen, but the game is longer now: finishing level 16 shows it again
      await page.evaluate(() => {
        demo.game.done = Array(16).fill(true);
        demo.startLevel(15);
      });
      await page.evaluate(() => demo.run('leap', 2, 3));
      await untilIdle(page);
      await step(page, 1.4, 42);
      await page.waitForTimeout(400);
      assert.equal(await page.evaluate(() => (document.querySelector('#room').hidden ? '' : demo.roomOn)), 'ending');
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
);
