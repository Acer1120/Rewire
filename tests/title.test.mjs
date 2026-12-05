// The title screen is playable: the robot crashes on spikes until you drag the loose plug onto Hop. Its Wiring panel
// shows it as it happens (the rule that fired, the empty pin), and thumps once the robot is getting past everything.
// The panel is only the rules: no radar strip, no counter, no eye of its own.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, SHOTS } from './harness.mjs';

test('fixing the wiring on the title screen makes the robot clear the course', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    // the wires go in, the robot sets off, and its first hard landing shakes the spike plug loose
    for (let k = 0; k < 40 && !(await page.evaluate(() => demo.homeState().fell)); k++) await step(page, 0.25, 8);
    await step(page, 0.3, 9);
    assert.equal(await page.evaluate(() => demo.homeState().wire[0]), -1, 'the spike wire starts loose');
    assert.ok(!(await page.evaluate(() => demo.homeState().wire.includes(0))), 'and the Hop pin sits empty');

    // the next spike: its rule rolls in as spike → nothing, and the robot crashes into it
    for (let k = 0; k < 60 && (await page.evaluate(() => demo.homeState().firstCrash)) < 0; k++)
      await step(page, 0.25, 8);
    const r = await page.evaluate(() => demo.homeState().rule);
    assert.deepEqual([r.s, r.m], [0, 4], 'the rule says spike → nothing');
    assert.equal(await page.evaluate(() => demo.homeState().streak), 0, 'the crash ends the run of things cleared');

    // drag the plug onto the Hop pin with the real mouse
    const from = await page.evaluate(() => demo.plugAt(0));
    const to = await page.evaluate(() => demo.pinAtS(0));
    await page.mouse.move(from[0], from[1]);
    await step(page, 0.1, 3);
    await page.mouse.down();
    for (let k = 1; k <= 12; k++) {
      await page.mouse.move(from[0] + ((to[0] - from[0]) * k) / 12, from[1] + ((to[1] - from[1]) * k) / 12);
      await step(page, 0.03, 2);
    }
    await page.mouse.up();
    await step(page, 0.4, 10);
    assert.deepEqual(await page.evaluate(() => demo.homeState().wire), [0, 1, 2, 3]);

    // with every wire right, the robot gets past everything it meets
    await step(page, 12, 360);
    const s = await page.evaluate(() => {
      const H = demo.homeState();
      return {
        streak: H.streak,
        good: H.goodT > 0,
        fed: H.obs.filter(o => o.sensed).every(o => o.senseT > 0),
      };
    });
    assert.ok(s.streak >= 4, `a clean streak after the fix (got ${s.streak})`);
    assert.ok(s.good, 'the panel thumped as it came good');
    assert.ok(s.fed, 'every thing it sensed lit its sensor');
    await page.screenshot({ path: `${SHOTS}/title-fixed.png` });

    // Start dives into the robot's eye and lands on the Mind
    await page.evaluate(() => (demo.game.seenTut = true));
    await page.keyboard.press('Enter');
    await step(page, 4, 120);
    assert.equal(await page.evaluate(() => demo.page), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
