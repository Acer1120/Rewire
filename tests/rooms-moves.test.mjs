// How each room comes in and goes out (24-room-moves.js): every one plays its own move in and a different one out,
// lands fully open with nothing left drawn over it, puts the title's robot back to running, goes back if you press
// Esc halfway in, waits its turn, hands the keyboard back, and rolls its numbers in on reels that stop on the number.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step } from './harness.mjs';

// the move playing (or null), whether the room shows, its shape, and whether anything is left on the canvas over it
const state = page =>
  page.evaluate(() => {
    const r = document.querySelector('#room'),
      fx = document.querySelector('#roomfx'),
      d = fx.getContext('2d').getImageData(0, 0, fx.width, fx.height).data;
    let ink = 0;
    for (let i = 3; i < d.length; i += 4 * 97) ink += d[i] > 0 ? 1 : 0;
    return { rm: demo.rm, on: demo.roomOn, hidden: r.hidden, clip: r.style.clipPath, ink, away: demo.homeState().away };
  });
// steps a frame at a time until the move is over; returns how long it took and what it was
async function play(page) {
  let t = 0,
    first = null;
  for (; t < 3; t += 1 / 60) {
    const rm = await page.evaluate(() => demo.rm);
    if (!rm) break;
    first = first || rm;
    await step(page, 1 / 60, 1);
  }
  return { t, first };
}

test('each room comes in and goes out with a move of its own', { timeout: 180_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => demo.settle(0));
    await step(page, 9, 270);
    const cases = [
      ['how', 0],
      ['progress', 0],
      ['lab', 0],
      ['learn', 0],
      ['ending', 3],
      ['chapter', 1],
    ];
    for (const [name, at] of cases) {
      if (name === 'chapter')
        await page.evaluate(() => {
          demo.game.done = [true, true, true, true];
          demo.game.seenTut = true;
          demo.startLevel(4);
          demo.game.seen = { ch1: true, end: true };
        });
      await page.evaluate(n => demo.settle(n), at);
      await step(page, 2, 60);
      await page.evaluate(n => (n === 'how' ? demo.how(false) : demo.room(n)), name);
      const tin = await play(page);
      assert.equal(tin.first && tin.first.name, name, `${name} has its own way in`);
      assert.ok(tin.t > 0.5 && tin.t < 1, `${name} comes in in ${tin.t.toFixed(2)} s`);
      if (name !== 'how') {
        const s = await state(page);
        assert.equal(s.clip, '', `${name} is all there`);
        assert.equal(s.ink, 0, `nothing is left drawn over ${name}`);
      }
      await step(page, 1, 30);
      await page.evaluate(n => (n === 'how' ? demo.closeHow() : demo.closeRoom()), name);
      const tout = await play(page);
      assert.equal(tout.first.dir, -1, `${name} has its own way out`);
      assert.ok(tout.t > 0.35 && tout.t < 0.7, `${name} goes out in ${tout.t.toFixed(2)} s`);
      const s = await state(page);
      assert.equal(name === 'how' || s.hidden, true, `${name} has gone`);
      assert.equal(s.ink, 0, `nothing is left drawn over the page after ${name}`);
      if (at === 0) assert.equal(s.away, -1, `the title's robot runs again after ${name}`);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test(
  'Esc halfway in goes back, a room waits its turn, and the keyboard goes back where it was',
  {
    timeout: 90_000,
  },
  async () => {
    const { browser, page, errors } = await openGame();
    try {
      await page.evaluate(() => demo.settle(0));
      await step(page, 4, 120);
      // halfway in, Esc plays it back to the start; a second Esc does not open Settings
      await page.keyboard.press('p');
      await step(page, 0.3, 18);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      assert.equal((await state(page)).rm.back, true);
      await step(page, 1, 60);
      let s = await state(page);
      assert.deepEqual([s.rm, s.hidden, s.ink], [null, true, 0]);
      assert.equal(await page.evaluate(() => demo.page), 0, 'still on the title');
      // opened from its link: the Close button has the keyboard, and the link gets it back
      await page.click('#nav [data-room="lab"]');
      await step(page, 1.2, 72);
      await page.waitForTimeout(150);
      assert.equal(await page.evaluate(() => document.activeElement.className), 'rx');
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Lab');
      // asked for while the Lab is on its way out, Learn opens once it has gone
      await step(page, 0.1, 6);
      await page.keyboard.press('g');
      await step(page, 0.8, 48);
      s = await state(page);
      assert.equal(s.on, 'learn');
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
);

test('numbers roll in on reels and stop on the number', { timeout: 60_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => {
      demo.game.done = [true, true, true];
      demo.game.stars = [3, 2, 3];
      demo.game.tests = [1, 2, 1];
      demo.game.testsAll = 27;
      demo.settle(0);
    });
    await step(page, 2, 60);
    await page.keyboard.press('p');
    await step(page, 0.9, 54);
    // part way: still rolling
    const rolling = await page.evaluate(() =>
      [...document.querySelectorAll('#room .reel > i')].some(s => s.style.transform !== 'translateY(0.000%)')
    );
    assert.ok(rolling);
    await step(page, 3, 90);
    // stopped: each reel shows its digit, and the number itself is there for screen readers
    const got = await page.evaluate(() =>
      [...document.querySelectorAll('#room [data-count]')].map(el => ({
        n: el.dataset.count,
        said: el.querySelector('.reels-n').textContent,
        shown: [...el.querySelectorAll('.reel > i')]
          .map(s => Math.round((-parseFloat(s.style.transform.slice(11)) * 11) / 100) % 10)
          .join(''),
      }))
    );
    assert.deepEqual(
      got.map(g => g.n),
      ['3', '8', '27', '2']
    );
    for (const g of got) assert.deepEqual([g.said, g.shown], [g.n, g.n]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('with reduced motion a room just fades', { timeout: 60_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(300);
      if (await page.evaluate(() => demo.page === 0 && !demo.busy)) break;
    }
    await page.evaluate(() => demo.step(0.001));
    await page.keyboard.press('l');
    const tin = await play(page);
    assert.ok(tin.t < 0.3, `in ${tin.t.toFixed(2)} s`);
    assert.equal((await state(page)).ink, 0);
    await page.keyboard.press('Escape');
    const tout = await play(page);
    assert.ok(tout.t < 0.3, `out ${tout.t.toFixed(2)} s`);
    assert.equal((await state(page)).hidden, true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
