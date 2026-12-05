// Mind plugs by mouse: a plug let go in empty space stays about where you dropped it, and two plugs sharing a pin
// sit side by side so each one can be picked up on its own.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step } from './harness.mjs';

// level 9, Burnt pin: the first level where wires can share a pin
async function burntPin(page) {
  await page.evaluate(() => {
    demo.startLevel(8);
    demo.game.seenTut = true;
    demo.game.seen = { ch1: true, ch2: true, ch3: true };
    demo.settle(1);
  });
  await step(page, 1.5, 45);
}

async function drag(page, from, to) {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  for (let k = 1; k <= 8; k++) {
    await page.mouse.move(from[0] + ((to[0] - from[0]) * k) / 8, from[1] + ((to[1] - from[1]) * k) / 8);
    await step(page, 0.03, 1);
  }
  await page.mouse.up();
  await step(page, 0.5, 15);
}

test('a plug pulled out stays near where it was dropped', { timeout: 90_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await burntPin(page);
    await page.evaluate(() => demo.setWire([2, 1, 2, 3]));
    await step(page, 0.5, 15);
    const from = await page.evaluate(() => demo.plugScreen(3));
    const pin = await page.evaluate(() => demo.pinScreen(0));
    // empty space to the left of the pins and a bit below
    const to = [pin[0] - 160, pin[1] + 140];
    await drag(page, from, to);
    assert.equal(await page.evaluate(() => demo.game.wire[3]), -1, 'the plug came out');
    const at = await page.evaluate(() => demo.plugScreen(3));
    const off = Math.hypot(at[0] - to[0], at[1] - to[1]);
    assert.ok(off < 60, `the plug rests ${off.toFixed(0)}px from where it was dropped`);
    // and it is still there a second later, not drifting back to a spot of its own
    await step(page, 1, 30);
    const later = await page.evaluate(() => demo.plugScreen(3));
    assert.ok(Math.hypot(later[0] - to[0], later[1] - to[1]) < 60, 'it stays put');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('plugs sharing a pin sit side by side and each one picks up on its own', { timeout: 90_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await burntPin(page);
    // all three live wires on the Duck pin
    await page.evaluate(() => demo.setWire([1, 1, 1, -1]));
    await step(page, 0.5, 15);
    const spots = await page.evaluate(() => [0, 1, 2].map(i => demo.plugScreen(i)));
    const xs = spots.map(p => p[0]).sort((a, b) => a - b);
    assert.ok(xs[1] - xs[0] > 15 && xs[2] - xs[1] > 15, `stacked plugs are spread out: ${xs.map(Math.round)}`);
    for (let i = 0; i < 3; i++) {
      const p = spots[i];
      await page.mouse.move(p[0], p[1]);
      await step(page, 0.05, 2);
      assert.equal(await page.evaluate(() => demo.hitAt()), 'plug' + i, `pointing at plug ${i} gets plug ${i}`);
    }
    // drag the middle one over to pin 3: only that wire moves
    const mid = spots[1];
    const leap = await page.evaluate(() => demo.pinScreen(2));
    await drag(page, mid, [leap[0] - 6, leap[1]]);
    assert.deepEqual(await page.evaluate(() => demo.game.wire), [1, 2, 1, -1]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
