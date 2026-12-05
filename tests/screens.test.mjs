// Opens the game at phone, tablet, laptop and ultrawide sizes, and opens the Lab, Progress and Learn screens.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, SHOTS } from './harness.mjs';

const SIZES = [
  [390, 844], // phone
  [360, 640], // small phone
  [768, 1024], // tablet, portrait
  [1024, 768], // tablet, landscape
  [1920, 1080], // desktop
  [2560, 1080], // ultrawide
];

test('the title screen works at every screen size', { timeout: 300_000 }, async () => {
  for (const [w, h] of SIZES) {
    const { browser, page, errors } = await openGame({ width: w, height: h });
    try {
      await step(page, 5.5, 90);
      await page.screenshot({ path: `${SHOTS}/title-${w}x${h}.png` });
      // the title must fit: nothing scrolls, and the canvas fills the window
      const fit = await page.evaluate(() => ({
        scroll:
          document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
        canvas: [document.querySelector('#c').clientWidth, document.querySelector('#c').clientHeight],
      }));
      assert.equal(fit.scroll, false, `${w}x${h} does not scroll`);
      assert.deepEqual(fit.canvas, [w, h]);
      assert.deepEqual(errors, [], `${w}x${h} has no errors`);
    } finally {
      await browser.close();
    }
  }
});

for (const [w, h] of [
  [1440, 900],
  [390, 844],
]) {
  test(`Lab, Progress and Learn open and close (${w}x${h})`, { timeout: 120_000 }, async () => {
    const { browser, page, errors } = await openGame({ width: w, height: h });
    try {
      await page.evaluate(() => demo.settle(0));
      await step(page, 3, 90);
      for (const [room, key] of [
        ['lab', 'l'],
        ['progress', 'p'],
        ['learn', 'g'],
      ]) {
        await page.keyboard.press(key);
        await step(page, 1.4, 42);
        await page.waitForTimeout(800); // the room's own CSS animations run on real time
        assert.equal(await page.evaluate(() => !document.querySelector('#room').hidden), true, `${room} opens`);
        await page.screenshot({ path: `${SHOTS}/${room}-${w}x${h}.png` });
        await page.keyboard.press('Escape');
        await step(page, 1, 30);
        await page.waitForTimeout(800);
        assert.equal(await page.evaluate(() => document.querySelector('#room').hidden), true, `${room} closes`);
      }
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}

// a phone on its side is short: every page still draws (a squashed brain panel once crashed the game here), the test's
// floor and the brain panel both fit above the dock, and nothing on the course runs into the panel
test('every page fits a phone turned on its side', { timeout: 120_000 }, async () => {
  for (const [w, h] of [
    [844, 390],
    [740, 360],
  ]) {
    const { browser, page, errors } = await openGame({ width: w, height: h });
    try {
      for (const p of [0, 1, 2, 3]) {
        await page.evaluate(n => demo.settle(n), p);
        await step(page, 1.5, 45);
        await page.screenshot({ path: `${SHOTS}/side-${p}-${w}x${h}.png` });
      }
      const g = await page.evaluate(() => {
        const G = demo.geo(),
          dock = parseFloat(getComputedStyle(document.body).getPropertyValue('--dock'));
        return { floor: G.H / 2 + G.TG.gy * G.K, dockTop: G.H - dock, brain: G.TG.brain, gy: G.TG.gy, K: G.K };
      });
      assert.ok(g.floor < g.dockTop, `${w}x${h}: the test's floor is above the dock`);
      assert.ok((g.brain[3] - g.brain[1]) * g.K > 50, `${w}x${h}: the brain panel has room`);
      assert.ok((g.gy - g.brain[3]) * g.K > 100, `${w}x${h}: the course has room under the panel`);
      assert.deepEqual(errors, [], `${w}x${h} has no errors`);
    } finally {
      await browser.close();
    }
  }
});
