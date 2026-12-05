// Settings: Start over (hold the band until it fills: a tap, a short hold or sliding off does nothing; the keyboard holds
// it with Space; a screen reader presses it twice), everything it wipes, and the first visit it leaves you on. How to
// play opening by itself on a first visit: never during the opening, once, and gone at once when skipped. The bands'
// own controls for the keyboard and screen readers, and the Hints band.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle, TEST_URL, SHOTS } from './harness.mjs';

const so = page => page.evaluate(() => demo.startOver);
const howOn = page => page.evaluate(() => demo.howState().on);
// the middle of band i on screen, from the control laid over it
const bandAt = (page, i) =>
  page.evaluate(i => {
    const r = document.querySelector(`#setUI [data-set="${i}"]`).getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }, i);
// into Settings from the title, the way a player gets there, and settled
async function toSettings(page) {
  await page.evaluate(() => demo.go(4));
  await untilIdle(page);
  await step(page, 0.5, 15);
  assert.equal(await page.evaluate(() => demo.page), 4);
}
// some progress to lose: three levels passed with stars, tests run, level 4 half wired, the title's spike plug out,
// two answers seen with the hint, and a run in the Lab
async function play(page) {
  await page.evaluate(() => {
    const g = demo.game;
    g.done = [true, true, true];
    g.stars = [3, 2, 1];
    g.tests = [1, 2, 4, 1];
    g.testsAll = 8;
    g.labRuns = 2;
    g.trained = true;
    g.labSave = { course: ['bug', 'bug', 'gap'], wire: [3, 1, 2, 0], combo: [1, 0] };
    demo.startLevel(3);
    demo.setWire([-1, 2, 1, 3]);
    demo.homeTo(0, -1);
    demo.homeState().seenHint = true;
  });
  await page.evaluate(() => localStorage.setItem('rewire.hint', JSON.stringify({ ans: { 1: 1, 2: 1 } })));
}

test('Start over: only a full hold wipes everything, and the game starts again like a first visit', async () => {
  const { browser, page, errors } = await openGame();
  try {
    // the hint's answers come from its save, so put them there and load again
    await play(page);
    await page.reload();
    for (let i = 0; i < 60 && !(await page.evaluate(() => demo.page === 0 && !demo.busy)); i++)
      await page.waitForTimeout(300);
    await page.evaluate(() => demo.step(0.001));
    await play(page);
    assert.deepEqual((await page.evaluate(() => demo.hint.state)).ans, [1, 2]);
    await toSettings(page);
    const at = await bandAt(page, 5);
    assert.equal((await so(page)).word, 'Hold');

    // a tap fills it a little, then it drains away: nothing is lost
    await page.mouse.move(at[0], at[1]);
    await page.mouse.down();
    await step(page, 0.15, 5);
    assert.ok((await so(page)).held);
    await page.mouse.up();
    await step(page, 1, 30);
    assert.equal((await so(page)).k, 0);
    // most of the way, then let go: still nothing
    await page.mouse.down();
    await step(page, 1.05, 32);
    const part = await so(page);
    assert.ok(part.k > 0.8 && part.k < 1, `filled to ${part.k.toFixed(2)}`);
    await page.screenshot({ path: `${SHOTS}/settings-start-over-hold.png` });
    await page.mouse.up();
    await step(page, 1, 30);
    // held, then slid off onto the Hints band: it lets go
    await page.mouse.down();
    await step(page, 0.5, 15);
    const eyeAt = await bandAt(page, 4);
    await page.mouse.move(eyeAt[0], eyeAt[1]);
    await step(page, 0.05, 2);
    assert.equal((await so(page)).held, false);
    await page.mouse.up();
    await step(page, 1.5, 45);
    assert.equal(await page.evaluate(() => demo.page), 4);
    assert.equal(await page.evaluate(() => demo.game.done.length), 3, 'nothing wiped yet');

    // the whole way: it fills, and starts over
    await page.mouse.move(at[0], at[1]);
    await step(page, 0.05, 2);
    await page.mouse.down();
    await step(page, 1.1, 33);
    assert.equal(await page.evaluate(() => demo.busy), false, 'not before it is full');
    await step(page, 0.15, 5);
    await page.mouse.up();
    assert.equal(await page.evaluate(() => demo.tr), 'out-home', 'home through the menu button');
    const g = await page.evaluate(() => {
      const g = demo.game,
        H = demo.homeState(),
        s = JSON.parse(localStorage.getItem('rewire.save.2'));
      return {
        cur: g.cur,
        wire: g.wire,
        done: g.done,
        stars: g.stars,
        tests: g.tests,
        testsAll: g.testsAll,
        seenTut: g.seenTut,
        flag: g.flag,
        // (the Test page may have made a new run already: for level 1, as it ships)
        run: demo.testRun ? [demo.testRun.L, demo.testRun.verdict, demo.testRun.wire] : null,
        save: [s.done, s.stars, s.seenTut, s.labRuns, s.trained, s.lab],
        title: [H.wire, H.seenHint, H.stop],
      };
    });
    assert.deepEqual(g, {
      cur: 0,
      wire: [-1, 1, 2, 3],
      done: [],
      stars: [],
      tests: [],
      testsAll: 0,
      seenTut: false,
      flag: null,
      run: g.run && [0, null, [-1, 1, 2, 3]],
      save: [[], [], false, 0, false, null],
      title: [[0, 1, 2, 3], false, -1],
    });
    assert.deepEqual((await page.evaluate(() => demo.hint.state)).ans, [], 'the hint forgets its answers');
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('rewire.hint'))).ans, {});

    // home, and from there it is a first visit: How to play opens by itself once the title has had a moment
    await untilIdle(page);
    assert.equal(await page.evaluate(() => demo.page), 0);
    assert.equal((await so(page)).k, 0, 'the band is empty again');
    assert.equal(await howOn(page), false);
    await step(page, 0.8, 24);
    assert.equal(await howOn(page), false, 'the title shows first');
    await step(page, 0.2, 6);
    assert.equal(await howOn(page), true, 'then How to play opens by itself');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Start over from the keyboard, from a screen reader, and never by leaving', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => (demo.game.stars = [3]));
    await toSettings(page);
    const btn = '#setUI [data-set="5"]';
    assert.equal(await page.getAttribute(btn, 'aria-label'), 'Start over');
    assert.match(await page.evaluate(() => document.querySelector('#setGoTip').textContent), /Hold it down/);

    // Space held on the focused band fills it; let go early, and it drains, and Settings stays put
    await page.focus(btn);
    await page.keyboard.down(' ');
    await step(page, 0.6, 18);
    assert.ok((await so(page)).k > 0.4);
    await page.keyboard.up(' ');
    await step(page, 1, 30);
    assert.equal((await so(page)).k, 0);
    assert.equal(await page.evaluate(() => demo.page), 4);

    // a screen reader's press arms it, and it counts down: let it run out and it is safe again
    await page.evaluate(b => document.querySelector(b).click(), btn);
    await step(page, 0.1, 3);
    let s = await so(page);
    assert.equal(s.word, 'Press again');
    assert.equal(
      await page.evaluate(() => document.querySelector('#setSay').textContent),
      'Press again to erase all your progress.'
    );
    await step(page, 4.2, 126);
    s = await so(page);
    assert.equal(s.word, 'Hold');
    assert.equal(s.k, 0);
    assert.equal(await page.evaluate(() => demo.game.stars.length), 1);

    // holding, then leaving Settings with Esc: it lets go, and nothing is lost
    await page.keyboard.down('Enter');
    await step(page, 0.5, 15);
    assert.equal((await so(page)).held, true);
    await page.keyboard.press('Escape');
    await step(page, 0.1, 3);
    assert.equal((await so(page)).held, false);
    await page.keyboard.up('Enter');
    await untilIdle(page);
    assert.equal(await page.evaluate(() => demo.page), 0);
    assert.equal(await page.evaluate(() => demo.game.stars.length), 1);
    assert.equal((await so(page)).held, false);

    // Space held the whole way: it starts over, and the key still down does not press Start on the title
    await toSettings(page);
    await page.focus(btn);
    await page.keyboard.down(' ');
    await step(page, 1.3, 39);
    assert.equal(await page.evaluate(() => demo.tr), 'out-home');
    await untilIdle(page);
    await page.keyboard.down(' '); // a key held down repeats
    await step(page, 0.3, 9);
    assert.equal(await page.evaluate(() => demo.page), 0);
    assert.equal(await page.evaluate(() => demo.homeState().stop), -1, 'Start was not pressed');
    await page.keyboard.up(' ');
    assert.equal(await page.evaluate(() => demo.game.stars.length), 0);

    // twice from a screen reader
    await page.evaluate(() => demo.game.stars.push(2));
    await step(page, 2, 60);
    await page.keyboard.press('Escape'); // How to play, which opened by itself
    await step(page, 1, 30);
    await toSettings(page);
    await page.evaluate(b => document.querySelector(b).click(), btn);
    await step(page, 1, 30);
    await page.evaluate(b => document.querySelector(b).click(), btn);
    assert.equal(await page.evaluate(() => demo.tr), 'out-home');
    assert.equal(await page.evaluate(() => demo.game.stars.length), 0);
    assert.equal(
      await page.evaluate(() => document.querySelector('#setSay').textContent),
      'Progress erased. Starting over.'
    );
    await untilIdle(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// opens the game on a first visit, with the clock stopped before the opening has played
const openFirst = (o = {}) => openGame({ ...o, fresh: true, wait: false });

test('a first visit: How to play opens by itself once the opening has landed, once', async () => {
  const { browser, page, errors } = await openFirst();
  try {
    // the opening plays with How to play shut the whole way through
    let t = 0;
    for (; t < 6 && (await page.evaluate(() => demo.page)) !== 0; t += 0.05) {
      await step(page, 0.05, 3);
      assert.equal(await howOn(page), false, `shut at ${t.toFixed(2)} s into the opening`);
    }
    assert.equal(await page.evaluate(() => demo.page), 0, 'the opening landed');
    assert.equal((await so(page)).first, true, 'and How to play is waiting');
    // a moment for the title, then it comes by itself
    for (let k = 0; k < 16; k++) {
      await step(page, 0.05, 2);
      assert.equal(await howOn(page), false);
    }
    await step(page, 0.2, 6);
    assert.equal(await howOn(page), true);
    assert.equal((await page.evaluate(() => demo.rm)).name, 'how', 'coming in its own way, out of the Wiring panel');
    await page.screenshot({ path: `${SHOTS}/first-visit-how.png` });

    // Esc while it is still coming in: it goes straight back. Skipped, it is not seen yet
    await step(page, 0.2, 6);
    await page.keyboard.press('Escape');
    await step(page, 0.6, 18);
    assert.equal(await howOn(page), false);
    assert.equal(await page.evaluate(() => demo.rm), null, 'gone');
    assert.equal(await page.evaluate(() => demo.game.seenTut), false);
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('rewire.save.2'))).seenTut, false);

    // it does not come back by itself this visit: not on the title, not after going away and back. A new visit
    // offers it again
    await step(page, 6, 180);
    assert.equal(await howOn(page), false);
    await page.evaluate(() => demo.go(3));
    await untilIdle(page);
    await page.evaluate(() => demo.go(0));
    await untilIdle(page);
    await step(page, 3, 90);
    assert.equal(await howOn(page), false);
    await page.reload();
    for (let i = 0; i < 60 && !(await page.evaluate(() => demo.page === 0 && !demo.busy)); i++)
      await page.waitForTimeout(300);
    await page.evaluate(() => demo.step(0.001));
    assert.equal((await so(page)).first, true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('a first visit: a key skips the opening, and getting there first lets How to play wait for Start', async () => {
  for (const what of ['skip', 'start', 'away']) {
    const { browser, page, errors } = await openFirst();
    try {
      if (what === 'skip') {
        // a key hurries the opening to its end; How to play still waits until it has landed and the title has shown
        for (let k = 0; k < 60 && !(await page.evaluate(() => demo.tr === 'start' && demo.trT > 0.3)); k++)
          await step(page, 0.05, 2);
        await page.keyboard.press('x');
        await step(page, 0.4, 12);
        assert.equal(await page.evaluate(() => demo.page), 0);
        assert.equal(await howOn(page), false);
        await step(page, 1, 30);
        assert.equal(await howOn(page), true);
      } else {
        for (let k = 0; k < 120 && (await page.evaluate(() => demo.page)) !== 0; k++) await step(page, 0.05, 3);
        if (what === 'start') {
          // Start first: How to play opens from Start, the way it always has, and closing it starts level 1
          await page.keyboard.press('Enter');
          await step(page, 0.5, 15);
          assert.equal(await howOn(page), true);
          assert.equal((await so(page)).first, false);
          await page.keyboard.press('Escape');
          await untilIdle(page);
          await step(page, 1, 30);
          await untilIdle(page);
          assert.equal(await page.evaluate(() => demo.page), 1);
        } else {
          // off to Settings first: it lets itself go (Start opens it later, the first time)
          await page.keyboard.press('s');
          await untilIdle(page);
          await step(page, 2, 60);
          assert.equal(await howOn(page), false);
          await page.keyboard.press('Escape');
          await untilIdle(page);
          await step(page, 2, 60);
          assert.equal(await howOn(page), false);
          assert.equal(await page.evaluate(() => demo.game.seenTut), false);
        }
      }
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
});

test('a first visit with reduced motion: How to play still comes by itself, and just fades in', async () => {
  const { browser, page, errors } = await openFirst({ reducedMotion: true });
  try {
    for (let k = 0; k < 120 && (await page.evaluate(() => demo.page)) !== 0; k++) await step(page, 0.05, 3);
    for (let k = 0; k < 40 && !(await howOn(page)); k++) await step(page, 0.05, 2);
    assert.equal(await howOn(page), true);
    const rm = await page.evaluate(() => demo.rm);
    assert.ok(rm && rm.dur < 0.5, 'a quick fade');
    await page.keyboard.press('Escape');
    await step(page, 1, 30);
    assert.equal(await howOn(page), false);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('the bands work from the keyboard and say what they show', async () => {
  const { browser, page, errors } = await openGame({ width: 390, height: 844 });
  try {
    await toSettings(page);
    // every band has its control, laid right over it
    const ctl = await page.evaluate(() =>
      [...document.querySelectorAll('#setUI [data-set]')].map(el => {
        const r = el.getBoundingClientRect();
        return [el.getAttribute('role') || 'button', el.getAttribute('aria-label'), Math.round(r.width), r.height > 40];
      })
    );
    assert.deepEqual(ctl, [
      ['slider', 'Speed', 390, true],
      ['slider', 'Sound', 390, true],
      ['switch', 'Screen shake', 390, true],
      ['switch', 'Big text', 390, true],
      ['switch', 'Hints', 390, true],
      ['button', 'Start over', 390, true],
    ]);
    // the arrows move a slider and stay on Settings
    await page.focus('#setUI [data-set="0"]');
    const v0 = await page.evaluate(() => demo.sndOpts.speed);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await step(page, 0.1, 3);
    assert.equal(await page.evaluate(() => demo.page), 4);
    const v1 = await page.evaluate(() => demo.sndOpts.speed);
    assert.ok(Math.abs(v0 - 0.1 - v1) < 0.03, `${v0} to ${v1}`);
    assert.equal(await page.getAttribute('#setUI [data-set="0"]', 'aria-valuetext'), Math.round(v1 * 100) + '%');
    await page.keyboard.press('End');
    await step(page, 0.1, 3);
    assert.equal(await page.evaluate(() => demo.sndOpts.speed), 1);
    // Enter flips a switch, and it says so
    await page.focus('#setUI [data-set="3"]');
    assert.equal(await page.getAttribute('#setUI [data-set="3"]', 'aria-checked'), 'false');
    await page.keyboard.press('Enter');
    await step(page, 0.1, 3);
    assert.equal(await page.evaluate(() => demo.sndOpts.big), 1);
    assert.equal(await page.getAttribute('#setUI [data-set="3"]', 'aria-checked'), 'true');
    await step(page, 1.5, 45);
    await page.screenshot({ path: `${SHOTS}/settings-big-text-phone.png` });
    // the controls are only there on Settings
    await page.keyboard.press('Escape');
    await untilIdle(page);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#setUI')).visibility), 'hidden');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Settings fits at every shape, in Big text too: six bands down to the bottom, each tall enough to press', async () => {
  for (const [w, h] of [
    [390, 844],
    [844, 390],
    [1440, 900],
    [2560, 1080],
  ]) {
    const { browser, page, errors } = await openGame({ width: w, height: h });
    try {
      for (const big of [0, 1]) {
        await page.evaluate(b => (demo.sndOpts.big = b), big);
        await toSettings(page);
        await step(page, 2, 60);
        // the bands fill the screen under the header, each tall enough to read and press
        const r = await page.evaluate(() =>
          [...document.querySelectorAll('#setUI [data-set]')].map(el => el.getBoundingClientRect().toJSON())
        );
        assert.equal(r.length, 6);
        assert.ok(Math.abs(r[5].bottom - h) < 1, 'down to the bottom');
        for (const q of r) assert.ok(q.height >= 40, `${w}x${h}: a band ${q.height.toFixed(0)} px tall`);
        await page.screenshot({ path: `${SHOTS}/settings-${w}x${h}${big ? '-big' : ''}.png` });
        await page.evaluate(() => demo.go(0));
        await untilIdle(page);
      }
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
});
