// "Let it learn": the robot rewires itself by trial and error until it gets through.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle, SHOTS } from './harness.mjs';

test('training finds a wiring that passes', { timeout: 180_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    // level 3 ("Crossed wires") with its broken wiring, set to train on the next test
    await page.evaluate(() => {
      demo.startLevel(2);
      demo.game.seenTut = true;
      demo.game.trainNext = true;
      demo.settle(1);
    });
    await step(page, 0.5, 15);
    await page.evaluate(() => demo.fwd());
    await untilIdle(page);

    let r;
    for (let k = 0; k < 120; k++) {
      await step(page, 1, 30);
      r = await page.evaluate(() => ({ v: demo.testRun.verdict, lap: demo.testRun.lap, train: demo.testRun.train }));
      if (r.v) break;
    }
    assert.equal(r.train, true);
    assert.equal(r.v, 'pass', 'training ends in a clean run');
    assert.ok(r.lap >= 1, 'it took at least one lap of trial and error');
    await step(page, 2.5, 75);
    await page.screenshot({ path: `${SHOTS}/training-done.png` });
    // moving on saves the level. A trained pass is worth one star, so solving it yourself is still worth more
    await page.evaluate(() => demo.fwd());
    await untilIdle(page);
    assert.equal(await page.evaluate(() => demo.game.done[2]), true);
    assert.equal(await page.evaluate(() => demo.game.stars[2]), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
