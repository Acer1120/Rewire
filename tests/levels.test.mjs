// Plays the whole game: wiring by mouse and keyboard, a failed test, the burnt-pin rule, and all 16 levels.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle, forward, runTest, SOLUTIONS, solWire, solCombo, SHOTS } from './harness.mjs';

const NLV = SOLUTIONS.length;

test(`all ${NLV} levels can be played through and earn 3 stars`, { timeout: 600_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await forward(page); // title -> mind
    await step(page, 0.4, 12);

    // mouse: tap the loose plug, then tap the Hop pin
    const plug = await page.evaluate(() => demo.plugScreen(0));
    const pin = await page.evaluate(() => demo.pinScreen(0));
    await page.mouse.click(plug[0], plug[1]);
    await step(page, 0.1, 4);
    assert.equal(await page.evaluate(() => demo.game.sel), 0, 'tapping a plug picks it up');
    await page.mouse.click(pin[0] - 6, pin[1]);
    await step(page, 0.1, 4);
    assert.deepEqual(await page.evaluate(() => demo.game.wire), [0, 1, 2, 3], 'tapping a pin plugs it in');

    // keyboard: 2 picks the bar wire and 4 puts it on pin 4. A pin holds one wire, so the bug wire that was there
    // swaps over to the bar's old pin. Then the same keys put it back.
    await page.keyboard.press('2');
    await page.keyboard.press('4');
    assert.deepEqual(await page.evaluate(() => demo.game.wire), [0, 3, 2, 1]);
    await page.keyboard.press('2');
    await page.keyboard.press('2');
    assert.deepEqual(await page.evaluate(() => demo.game.wire), [0, 1, 2, 3]);

    // level 1: run the test and pass in one try
    await forward(page);
    const r1 = await runTest(page);
    assert.equal(r1.v, 'pass');
    assert.equal(await page.evaluate(() => demo.testRun.stars), 3);
    await page.screenshot({ path: `${SHOTS}/level1-pass.png` });
    await forward(page); // test -> levels
    await forward(page); // levels -> mind (level 2)

    // level 2 as it ships: the bar wire is loose, so the test fails at the first bar
    await forward(page);
    const r2 = await runTest(page);
    assert.equal(r2.v, 'fail');
    const flag = await page.evaluate(() => demo.game.flag);
    assert.equal(flag.type, 'bar', 'the failed test points at the bar');
    assert.equal(flag.mv, null, 'nothing was plugged into bar');
    await forward(page); // back to the mind to fix it

    // the back button leaves the mind for Levels
    await page.click('#back');
    await untilIdle(page);
    assert.equal(await page.evaluate(() => demo.page), 3);
    await forward(page);

    for (let L = 1; L < NLV; L++) {
      assert.equal(await page.evaluate(() => demo.game.cur), L);
      if (L === 8) {
        // level 9: the Hop pin is burnt, so a wire dropped on it is refused
        const before = await page.evaluate(() => demo.game.wire.slice());
        const after = await page.evaluate(() => {
          const p = demo.geo().MG.pinL[0];
          demo.dropWire(0, p[0], p[1]);
          return demo.game.wire.slice();
        });
        assert.deepEqual(after, before, 'a burnt pin takes no wire');
      }
      await page.evaluate(
        ([w, c]) => {
          demo.setWire(w);
          if (c) demo.setCombo(c);
        },
        [solWire(SOLUTIONS[L]), solCombo(SOLUTIONS[L])]
      );
      await forward(page);
      const r = await runTest(page);
      assert.equal(r.v, 'pass', `level ${L + 1} passes`);
      await forward(page);
      if (L < NLV - 1) await forward(page);
    }

    const end = await page.evaluate(() => ({ done: demo.game.done.filter(Boolean).length, stars: demo.game.stars }));
    assert.equal(end.done, NLV);
    assert.deepEqual(end.stars, Array(NLV).fill(3));
    await page.screenshot({ path: `${SHOTS}/levels-all-done.png` });

    // progress survives a reload
    await page.reload();
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => demo.game.done.filter(Boolean).length), NLV, 'the save is kept');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('every level ships with a wiring that crashes', { timeout: 600_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    for (let L = 0; L < NLV; L++) {
      await page.evaluate(L => {
        demo.startLevel(L);
        demo.game.seenTut = true;
        demo.settle(1);
      }, L);
      await step(page, 0.3, 9);
      await forward(page);
      const r = await runTest(page);
      assert.equal(r.v, 'fail', `level ${L + 1} is broken until you fix it`);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
