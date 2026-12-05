// The Lab: load a code, watch the robot run it, and check that bad codes and bad wirings are caught.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle, SHOTS } from './harness.mjs';

async function loadCode(page, code) {
  await page.fill('#room .load', code);
  await page.click('#room [data-lab="load"]');
  await step(page, 0.1, 3);
}
// lets the Lab robot run its course, then reads the result line under the stage
async function result(page) {
  await step(page, 9, 270);
  return page.evaluate(() => {
    const r = document.querySelector('#room .res');
    return { cls: r.className, text: r.innerText };
  });
}

test('the Lab runs any course and wiring, and shares it as a code', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => demo.settle(0));
    await step(page, 2, 60);
    await page.keyboard.press('l');
    await step(page, 1.4, 42);

    // a good wiring for spike, bar, gap: a clean run
    await loadCode(page, 'SBG-HDLZ');
    assert.equal(await page.textContent('#room .code'), 'SBG-HDLZ');
    let r = await result(page);
    assert.match(r.cls, /good/);
    await page.screenshot({ path: `${SHOTS}/lab-clean-run.png` });

    // nothing plugged into spike: it crashes at the spike and says why
    await loadCode(page, 'sbg-xdlz'); // lower case and no-dash forms are fine too
    r = await result(page);
    assert.match(r.cls, /bad/);
    assert.match(r.text, /Spike’s unplugged/);

    // Show a fix gives every sensor a move that works
    await page.click('#room [data-lab="fix"]');
    r = await result(page);
    assert.match(r.cls, /good/);

    // a code that is not a code is refused with a note, and nothing changes
    const before = await page.textContent('#room .code');
    await loadCode(page, 'hello');
    assert.equal(await page.textContent('#room .code'), before);
    assert.match(await page.textContent('#room .note'), /doesn’t look right/);

    // the Lab is saved with the rest of the game
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('rewire.save.2')).lab.course), [
      'spike',
      'bar',
      'gap',
    ]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('the Lab shows the wiring as code, and it follows every change', { timeout: 60_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => demo.settle(0));
    await step(page, 1, 30);
    await page.keyboard.press('l');
    await step(page, 1.4, 42);
    await page.click('#room [data-w="0,2"]'); // spike -> leap
    assert.match(await page.textContent('#room .codev'), /thing === 'spike'\) return leap\(\);/);
    await page.click('#room [data-w="1,-1"]'); // bar -> none
    assert.match(await page.textContent('#room .codev'), /thing === 'bar'\) \/\/ nothing plugged in/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('the Lab builds pairs, calls the combo, and its codes old and new both load', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => demo.settle(0));
    await step(page, 1, 30);
    await page.keyboard.press('l');
    await step(page, 1.4, 42);

    // a bar with a spike right behind it, the bar calling the combo, and the combo ducking then hopping
    await loadCode(page, 'sb+sg-hclz-dh');
    assert.equal(await page.textContent('#room .code'), 'SB+SG-HCLZ-DH');
    let r = await result(page);
    assert.match(r.cls, /good/);
    const code = await page.textContent('#room .codev');
    assert.match(code, /thing === 'bar'\) return combo\(\);/);
    assert.match(code, /function combo\(\) \{ duck\(\); hop\(\); \}/);
    await page.screenshot({ path: `${SHOTS}/lab-pair.png` });

    // the same course with the moves the other way round: it hops into the bar
    await loadCode(page, 'SB+SG-HCLZ-HD');
    r = await result(page);
    assert.match(r.cls, /bad/);
    assert.match(r.text, /Combo hopped into a bar/);

    // tapping the second reel rolls it on, and the code follows
    await page.click('#room .combo .reel[data-step="1"]');
    assert.match(await page.textContent('#room .code'), /-HL$/);

    // the button under a slot puts something behind its thing, then takes it away again
    await page.click('#room [data-behind="0"]');
    assert.match(await page.textContent('#room .code'), /^S\+B/);
    await page.click('#room [data-behind="0"]');
    await page.click('#room [data-behind="0"]');
    assert.match(await page.textContent('#room .code'), /^SB\+S/);

    // an old code still loads, and leaves the combo out of the code since nothing calls it
    await loadCode(page, 'SBG-HDLZ');
    assert.equal(await page.textContent('#room .code'), 'SBG-HDLZ');
    // a pair the game does not have is refused
    await loadCode(page, 'G+SBG-HDLZ');
    assert.match(await page.textContent('#room .note'), /doesn’t look right/);
    // Show a fix on a pair writes the combo for it
    await loadCode(page, 'U+GSB-HDLX');
    await page.click('#room [data-lab="fix"]');
    r = await result(page);
    assert.match(r.cls, /good/);
    assert.match(await page.textContent('#room .code'), /-ZL$/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('a new chapter and the end of the game each open their own screen, once', { timeout: 90_000 }, async () => {
  const { browser, page, errors } = await openGame();
  const roomShows = async () => {
    await step(page, 1.4, 42);
    await page.waitForTimeout(400);
    return page.evaluate(() =>
      document.querySelector('#room').hidden ? '' : document.querySelector('#room h2').textContent
    );
  };
  try {
    // reach level 5, the first level of chapter 2: going into its mind opens the chapter screen
    await page.evaluate(() => {
      demo.game.done = [true, true, true, true];
      demo.game.seenTut = true;
      demo.startLevel(4);
      demo.settle(3);
    });
    await step(page, 0.5, 15);
    await page.evaluate(() => demo.fwd());
    await untilIdle(page);
    assert.equal(await roomShows(), 'Debugging');
    await page.screenshot({ path: `${SHOTS}/chapter-2.png` });
    await page.keyboard.press('Escape');
    await step(page, 0.6, 18);
    await page.waitForTimeout(500);
    // only the first time
    await page.evaluate(() => demo.settle(3));
    await page.evaluate(() => demo.fwd());
    await untilIdle(page);
    assert.equal(await roomShows(), '');
    // chapter 4, pairs and the combo, opens the same way, with a pair running on its stage
    await page.evaluate(() => {
      demo.game.done = Array(12).fill(true);
      demo.startLevel(12);
      demo.settle(3);
    });
    await step(page, 0.5, 15);
    await page.evaluate(() => demo.fwd());
    await untilIdle(page);
    assert.equal(await roomShows(), 'Moves in a row');
    await page.screenshot({ path: `${SHOTS}/chapter-4.png` });
    await page.keyboard.press('Escape');
    await step(page, 0.6, 18);
    await page.waitForTimeout(500);
    // every level fixed: landing on Levels opens the ending
    await page.evaluate(() => {
      const n = demo.LEVELS.length;
      demo.game.done = Array(n).fill(true);
      demo.game.stars = Array(n).fill(3);
      demo.startLevel(n - 1);
    });
    await page.evaluate(() => demo.run('leap', 2, 3));
    await untilIdle(page);
    assert.equal(await roomShows(), 'Fixed.');
    await page.screenshot({ path: `${SHOTS}/ending.png` });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
