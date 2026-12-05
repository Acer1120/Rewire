// The file that ships (dist/rewire.html), played in real time with the keyboard only, on a laptop and a phone screen,
// from a first visit (How to play opens by itself).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openGame, SHOTS } from './harness.mjs';

// the shipped file is one file: every stylesheet and script inlined, nothing left to load from src/
test('the release build is one self-contained file', () => {
  for (const f of ['dist/rewire.html', 'dist/rewire.test.html', 'dist/rewire.bench.html']) {
    const html = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.ok(!/<link[^>]+rel="stylesheet"/.test(html), `${f} still links a stylesheet`);
    assert.ok(!/<script[^>]+src=/.test(html), `${f} still loads a script from a file`);
    assert.ok(/<style>/.test(html), `${f} has no styles in it`);
  }
});

for (const [w, h, tag] of [
  [1440, 900, 'laptop'],
  [390, 844, 'phone'],
]) {
  test(`release build plays with the keyboard (${tag})`, { timeout: 120_000 }, async () => {
    const { browser, page, errors } = await openGame({ width: w, height: h, release: true, fresh: true });
    const dock = () => page.evaluate(() => document.querySelector('#dock').innerText);
    try {
      await page.waitForTimeout(4000);
      assert.equal(await page.evaluate(() => typeof window.demo), 'undefined', 'no test hooks in the release');

      // a first visit: How to play has opened by itself once the opening landed
      assert.equal(await page.evaluate(() => document.querySelector('#how').classList.contains('on')), true);
      const say = () => page.evaluate(() => document.querySelector('#how h2').textContent.trim());
      assert.equal(await say(), 'Tap the spike sensor');
      await page.keyboard.press('1'); // its first step, done by key: tap the spike's sensor
      await page.waitForTimeout(500);
      assert.equal(await say(), 'It sees the spike.');
      await page.waitForTimeout(2200); // and it moves on by itself
      assert.equal(await say(), 'Plug Spike into Hop');
      await page.keyboard.press('Escape'); // skip the rest: back to the title
      await page.waitForTimeout(1500);
      assert.equal(await page.evaluate(() => document.querySelector('#how').classList.contains('on')), false);
      await page.keyboard.press('Enter'); // Start: skipped, How to play is offered again
      await page.waitForTimeout(1500);
      assert.equal(await page.evaluate(() => document.querySelector('#how').classList.contains('on')), true);
      await page.keyboard.press('Escape'); // skipped again, the level starts: it dives into the robot
      await page.waitForTimeout(5000);

      await page.keyboard.press('1'); // pick the spike wire
      await page.keyboard.press('1'); // plug it into Hop
      await page.waitForTimeout(600);
      await page.keyboard.press('Enter'); // run the test
      await page.waitForTimeout(15000);
      assert.match(await dock(), /Clean run/);
      await page.screenshot({ path: `${SHOTS}/release-${tag}-pass.png` });

      await page.keyboard.press('Enter'); // on to Levels
      await page.waitForTimeout(4000);
      await page.keyboard.press('Enter'); // level 2
      await page.waitForTimeout(4000);
      await page.keyboard.press('Enter'); // test it as it is: the bar wire is loose
      await page.waitForTimeout(15000);
      assert.match(await dock(), /Bar’s unplugged/);
      assert.match(await dock(), /Bars need Duck/);

      await page.keyboard.press('s'); // settings open from anywhere
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `${SHOTS}/release-${tag}-settings.png` });
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}
