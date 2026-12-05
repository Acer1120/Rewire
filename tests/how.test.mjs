// How to play: six little challenges that wait for you. Each step moves on only once you have done it (and never on
// a timer), the wrong move gets told off and changes nothing, it can be played by pointer or by keys alone, it can be
// left at any moment, and it fits every screen. Its lines say what the wiring means ("Now when it sees a spike, it
// hops."), not how to do it. One step (Ask) is where you meet the hint: its tab on the stage's side asks "Hint?", you
// click it, and its eye flies to the plug's tip and the pin it goes in, then home. The hint also offers itself when
// you stall or crash on the other steps.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle, SHOTS } from './harness.mjs';

const state = page => page.evaluate(() => demo.howState());
const geo = page => page.evaluate(() => demo.howT.geo());
const hint = page => page.evaluate(() => demo.hint.state);
// drags from a to b with the mouse, a frame at a time
async function drag(page, a, b) {
  await page.mouse.move(a[0], a[1]);
  await page.mouse.down();
  await step(page, 1 / 30, 1);
  for (let k = 1; k <= 8; k++) {
    await page.mouse.move(a[0] + ((b[0] - a[0]) * k) / 8, a[1] + ((b[1] - a[1]) * k) / 8);
    await step(page, 1 / 30, 1);
  }
  await page.mouse.up();
  await step(page, 0.3, 9);
}
// steps until fn(state) is true (or max seconds), and gives back the state then
async function until(page, fn, max = 12) {
  for (let t = 0; t < max; t += 0.1) {
    const s = await state(page);
    if (fn(s)) return s;
    await step(page, 0.1, 3);
  }
  return state(page);
}
// steps on to step k and lets the stage settle there
async function onStep(page, k) {
  const s = await until(page, s => s.k === k, 4);
  assert.equal(s.k, k, `on to step ${k + 1}`);
  await step(page, 1.2, 36);
}
// the line is short: a few plain words, never a paragraph, and no em dash
const short = say => {
  assert.ok(say.trim().split(/\s+/).length <= 8, `"${say}" is a few words`);
  assert.ok(!/\u2014/.test(say), `"${say}" has no em dash`);
};
// waits a long time without doing anything: the step must still be there, not done
async function stillThere(page, k, secs = 9) {
  await step(page, secs, Math.round(secs * 15));
  const s = await state(page);
  assert.deepEqual([s.k, s.done], [k, false], `step ${k + 1} waits for you`);
}

test('each step waits for you, takes no wrong move, and moves on by itself once you have done it', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => demo.how(true));
    await step(page, 1.6, 48);
    let s = await state(page);
    assert.equal(s.k, 0);
    assert.equal(s.say, 'Tap the spike sensor');
    assert.equal(await page.locator('#how .hw-next, #how .hw-back').count(), 0, 'no Next, no Back');

    // 1 Sense: the wrong tag shakes its head and nothing moves on; the right one lights and the step is done
    await stillThere(page, 0);
    let g = await geo(page);
    await page.mouse.click(...g.tags[1]);
    await step(page, 0.6, 18);
    assert.equal((await state(page)).done, false, 'Bar is not the spike');
    await page.mouse.click(...g.tags[0]);
    await step(page, 0.4, 12);
    s = await state(page);
    assert.deepEqual([s.done, s.say], [true, 'It sees the spike.']);
    await page.screenshot({ path: `${SHOTS}/how-1-sense.png` });

    // 2 Wire: Duck spits the plug back out; Hop takes it
    await onStep(page, 1);
    assert.equal((await state(page)).say, 'Plug Spike into Hop');
    await stillThere(page, 1);
    g = await geo(page);
    await drag(page, g.plugs[0], g.pins[1]);
    s = await state(page);
    assert.deepEqual([s.wire[0], s.done, s.say], [-1, false, 'Ducking won’t clear a spike.'], 'not into Duck');
    await step(page, 0.6, 18);
    g = await geo(page);
    await drag(page, g.plugs[0], g.pins[0]);
    s = await state(page);
    assert.deepEqual([s.wire[0], s.done, s.say], [0, true, 'Now when it sees a spike, it hops.']);
    await page.screenshot({ path: `${SHOTS}/how-2-wire.png` });

    // 3 Run: nothing happens until you press Run; then the robot runs the course and clears the spike
    await onStep(page, 2);
    await stillThere(page, 2);
    s = await state(page);
    assert.equal(s.run, true, 'Run is there to press');
    const x0 = s.robot[0];
    await page.click('#how .hw-run');
    s = await until(page, s => s.done);
    assert.deepEqual([s.clean, s.say], [true, 'It saw the spike and hopped.']);
    assert.ok(s.robot[0] > x0 || s.robot[1] !== null, 'the robot ran');
    await page.screenshot({ path: `${SHOTS}/how-3-run.png` });

    // 4 Fix: it runs by itself and falls in the gap; running again unfixed crashes again; fixing the gap wire and
    // running gets it through
    await onStep(page, 3);
    s = await until(page, s => s.crashed, 14);
    assert.equal(s.say, 'It ducked at the gap. Move Gap’s plug.', 'what the robot did, and what to change');
    await stillThere(page, 3, 5);
    await page.keyboard.press('Enter');
    await step(page, 0.5, 15);
    s = await until(page, s => s.crashed, 14);
    assert.equal(s.say, 'Still ducking at the gap. Move Gap’s plug.');
    g = await geo(page);
    await drag(page, g.plugs[2], g.pins[2]);
    s = await state(page);
    assert.deepEqual([s.wire[2], s.say], [2, 'Now when it sees a gap, it leaps.']);
    await until(page, s => s.run, 3);
    await page.click('#how .hw-run');
    s = await until(page, s => s.done, 14);
    assert.deepEqual([s.clean, s.say], [true, 'Now it leaps over gaps.']);
    await page.screenshot({ path: `${SHOTS}/how-4-fix.png` });

    // 5 Ask: the hint's tab on the side of the stage asks; nothing moves on until you click it. Its eye flies to the
    // tip of the Bar plug and on to Duck, says where it goes, and comes home; then the step is done
    await onStep(page, 4);
    s = await state(page);
    let h = await hint(page);
    assert.deepEqual([s.say, s.run, h.offer, h.tag], ['Stuck? Click the eye', false, 'intro', 'Hint?']);
    const fig = await page.evaluate(() => document.querySelector('#how .hw-fig').getBoundingClientRect().right);
    assert.ok(Math.abs(h.tab[2] - fig) < 2, 'the tab hangs on the side of the stage');
    await stillThere(page, 4);
    await page.screenshot({ path: `${SHOTS}/how-5-ask.png` });
    g = await geo(page);
    await page.click('#hint');
    await page.mouse.move(2, 2);
    let near = 1e9,
      atPin = 1e9;
    for (let k = 0; k < 90; k++) {
      await step(page, 1 / 30, 1);
      h = await hint(page);
      near = Math.min(near, Math.hypot(h.eye.at[0] - g.plugs[1][0], h.eye.at[1] - g.plugs[1][1]));
      atPin = Math.min(atPin, Math.hypot(h.eye.at[0] - g.pins[1][0], h.eye.at[1] - g.pins[1][1]));
      if (k > 3 && !h.flying) break;
    }
    assert.ok(near < 40, `the eye went round the Bar plug (${near.toFixed(0)} px)`);
    assert.ok(atPin < 40, `and on to Duck (${atPin.toFixed(0)} px)`);
    for (let k = 0; k < 30 && !(await hint(page)).flyTag; k++) await step(page, 0.1, 3);
    h = await hint(page);
    assert.deepEqual([h.act, h.flyTag, (await state(page)).done], ['how', 'Bar goes in Duck', false]);
    await page.screenshot({ path: `${SHOTS}/how-5-ask-eye.png` });
    s = await until(page, s => s.done, 8);
    assert.deepEqual([s.done, s.say], [true, 'Ask it when you’re stuck.'], 'home again, the step is done');
    assert.equal((await hint(page)).fly, false);

    // 6 Go: Bar and Bug are yours to plug in; it is done only when a run gets through, and then it offers the level
    await onStep(page, 5);
    assert.equal((await state(page)).say, 'Plug in Bar and Bug');
    await until(page, s => s.run, 3);
    await page.click('#how .hw-run');
    s = await until(page, s => s.crashed, 14);
    assert.equal(s.done, false, 'unwired, it crashes');
    g = await geo(page);
    await drag(page, g.plugs[1], g.pins[1]);
    assert.equal((await state(page)).say, 'Now when it sees a bar, it ducks.');
    g = await geo(page);
    await drag(page, g.plugs[3], g.pins[3]);
    assert.equal((await state(page)).say, 'Now when it sees a bug, it zaps.');
    await until(page, s => s.run, 3);
    await page.click('#how .hw-run');
    s = await until(page, s => s.done, 16);
    assert.deepEqual([s.say, s.go], ['It got past all three.', 'Play level 1']);
    await page.screenshot({ path: `${SHOTS}/how-5-go.png` });
    await page.click('#how .hw-go');
    await untilIdle(page);
    await untilIdle(page);
    assert.equal((await state(page)).on, false);
    assert.equal(await page.evaluate(() => demo.page), 1, 'into the first level');
    assert.equal(await page.evaluate(() => demo.game.seenTut), true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('it plays with keys alone, and every line it says is a few words', async () => {
  const { browser, page, errors } = await openGame({ width: 844, height: 390 });
  try {
    await page.evaluate(() => demo.how(false));
    await step(page, 1.6, 48);
    const said = new Set();
    const key = async (k, secs = 0.4) => {
      await page.keyboard.press(k);
      await step(page, secs, Math.round(secs * 30));
      said.add((await state(page)).say);
    };
    await key('1');
    await onStep(page, 1);
    assert.equal(
      await page.evaluate(() => document.querySelector('#how').classList.contains('kb')),
      true,
      'keys shown'
    );
    await key('1');
    assert.equal((await state(page)).sel, 0, 'the spike wire is picked');
    await key('1');
    await onStep(page, 2);
    await key('Enter');
    await until(page, s => s.done);
    await onStep(page, 3);
    await until(page, s => s.crashed, 14);
    said.add((await state(page)).say);
    await key('3');
    await key('3');
    await key('Enter');
    await until(page, s => s.done, 14);
    said.add((await state(page)).say);
    await onStep(page, 4);
    await key('e');
    said.add((await until(page, s => s.done, 8)).say);
    await onStep(page, 5);
    for (const k of ['2', '2', '4', '4']) await key(k);
    await key('Enter');
    const s = await until(page, s => s.done, 16);
    said.add(s.say);
    for (const w of said) short(w);
    assert.equal(s.go, 'Done', 'opened from its link, it just closes');
    await key('Enter', 1);
    await untilIdle(page);
    assert.equal((await state(page)).on, false);
    assert.equal(await page.evaluate(() => demo.page), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Esc or Skip leaves at any moment, even mid-run', async () => {
  const { browser, page, errors } = await openGame();
  try {
    // Esc while the robot is running: gone, and Start's level starts
    await page.evaluate(() => demo.how(true));
    await step(page, 1.2, 36);
    await page.evaluate(() => demo.howGo(2));
    await step(page, 1.2, 36);
    await page.click('#how .hw-run');
    await step(page, 0.8, 24);
    assert.equal((await state(page)).busy, true, 'running');
    await page.keyboard.press('Escape');
    await untilIdle(page);
    await untilIdle(page);
    assert.equal((await state(page)).on, false);
    assert.equal(await page.evaluate(() => demo.page), 1);
    // Skip, halfway through the Fix step
    await page.evaluate(() => demo.settle(0));
    await step(page, 1, 30);
    await page.evaluate(() => demo.how(false));
    await step(page, 1.2, 36);
    await page.evaluate(() => demo.howGo(3));
    await step(page, 2, 60);
    await page.click('#how .hw-x');
    await step(page, 1, 30);
    assert.equal((await state(page)).on, false);
    assert.equal(await page.evaluate(() => demo.page), 0, 'opened from the title, it goes back to it');
    // and Esc while it is still coming in sends it back the way it came
    await page.evaluate(() => demo.how(false));
    await step(page, 0.3, 9);
    await page.keyboard.press('Escape');
    await step(page, 1, 30);
    assert.equal((await state(page)).on, false);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('stall or crash and the tab slides out; its eye circles the plug tip, shows the pin, then the answer', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => demo.how(false));
    await step(page, 1.2, 36);
    await page.evaluate(() => demo.howGo(1));
    await step(page, 2, 60);
    let h = await hint(page);
    assert.deepEqual([h.offer, h.fly], ['', false], 'only the tab, tucked in, while you are getting on');
    assert.ok(h.out < 30);
    await step(page, 6, 90);
    h = await hint(page);
    assert.deepEqual([h.offer, h.line, h.fly], ['stuck', 'Hint?', false], 'stalled: the tab slides out');
    assert.ok(h.out > 40);
    // point at it and it asks
    await page.mouse.move(h.socket[0], h.socket[1]);
    await step(page, 0.4, 12);
    assert.equal((await hint(page)).tag, 'Hint?');
    assert.equal(await page.textContent('#hint .hintLine .n'), 'Hint?');
    await page.screenshot({ path: `${SHOTS}/how-hint-offer.png` });
    // the hint: it flies round the tip of the plug to grab, then on to Hop, and says one short line
    await page.click('#hint');
    await page.mouse.move(2, 2);
    const tip = (await geo(page)).plugs[0];
    let near = 1e9;
    for (let k = 0; k < 90 && (k < 3 || (await hint(page)).flying); k++) {
      await step(page, 1 / 30, 1);
      const e = (await hint(page)).eye.at;
      near = Math.min(near, Math.hypot(e[0] - tip[0], e[1] - tip[1]));
    }
    await step(page, 0.6, 18);
    h = await hint(page);
    assert.deepEqual([h.act, h.line, h.heard], ['how', 'Grab the Spike plug', 'Grab the Spike plug']);
    assert.ok(near < 40, `it went round the plug (${near.toFixed(0)} px)`);
    assert.ok(h.ring && Math.hypot(h.ring.x - tip[0], h.ring.y - tip[1]) < 16, 'its ring is round the plug tip');
    const pin = (await geo(page)).pins[0];
    assert.ok(h.to && Math.hypot(h.to[0] - pin[0], h.to[1] - pin[1]) < 30, 'and it went on to Hop');
    let s = await state(page);
    assert.ok(s.show.lens, 'the stage knows what it circles');
    await page.screenshot({ path: `${SHOTS}/how-hint.png` });
    // the answer: the way from the plug to Hop
    await page.keyboard.press('e');
    await step(page, 0.6, 18);
    h = await hint(page);
    assert.deepEqual([h.answer, h.line], [true, 'Spike → Hop']);
    s = await state(page);
    assert.deepEqual([s.show.plug, s.show.pin], [0, 0]);
    // neither the tab nor the eye sits on anything you press here
    for (let k = 0; k < 60 && (await hint(page)).fly; k++) await step(page, 0.1, 3);
    const clash = await page.evaluate(() => {
      const r = demo.hint.state.rect,
        K = demo.howT;
      return [...document.querySelectorAll('#how button')]
        .map(b => b.getBoundingClientRect())
        .concat(K.geo().plugs.map(p => ({ left: p[0] - 10, right: p[0] + 10, top: p[1] - 10, bottom: p[1] + 10 })))
        .filter(b => b.width !== 0 && b.left < r[2] && b.right > r[0] && b.top < r[3] && b.bottom > r[1]).length;
    });
    assert.equal(clash, 0);
    // doing the step puts it away
    const g = await geo(page);
    await drag(page, g.plugs[0], g.pins[0]);
    await step(page, 0.6, 18);
    h = await hint(page);
    assert.deepEqual([h.act, h.offer], ['', '']);

    // a crash brings it out at once, and its hint points at the wire that did it
    await page.evaluate(() => demo.howGo(3));
    await until(page, s => s.crashed, 14);
    await step(page, 1.4, 42);
    h = await hint(page);
    assert.equal(h.offer, 'crash');
    await page.keyboard.press('e');
    await step(page, 0.5, 15);
    assert.equal((await hint(page)).line, 'Duck can’t clear a gap');
    assert.equal((await hint(page)).fly, true, 'its eye is out');
    await page.keyboard.press('e');
    await step(page, 0.5, 15);
    assert.equal((await hint(page)).line, 'Gap → Leap');
    await page.screenshot({ path: `${SHOTS}/how-hint-answer.png` });
    // Esc in How to play is Skip, even with the hint open
    await page.keyboard.press('Escape');
    await step(page, 1.5, 45);
    assert.equal((await state(page)).on, false);
    assert.equal((await hint(page)).hidden, true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test(
  'it fits a phone, a phone on its side, a laptop and a wide screen at every step',
  { timeout: 180_000 },
  async () => {
    for (const [width, height] of [
      [390, 844],
      [844, 390],
      [1440, 900],
      [2560, 1080],
    ]) {
      const { browser, page, errors } = await openGame({ width, height });
      try {
        await page.evaluate(() => demo.how(false));
        await step(page, 1.2, 36);
        for (let k = 0; k < 6; k++) {
          if (k) await page.evaluate(n => demo.howGo(n), k);
          await step(page, 2.2, 66);
          const fit = await page.evaluate(() => {
            const r = el => document.querySelector(el).getBoundingClientRect(),
              fig = r('#how .hw-fig'),
              say = r('#how .hw-say'),
              skip = r('#how .hw-x'),
              foot = r('#how .hw-foot');
            return {
              wide: document.querySelector('#how').scrollWidth <= innerWidth,
              stage:
                fig.top >= say.bottom - 1 && fig.bottom <= foot.top + 1 && fig.right <= innerWidth && fig.width > 280,
              line: say.height < parseFloat(getComputedStyle(document.querySelector('#how .hw-say')).fontSize) * 1.6,
              skip: skip.right <= innerWidth && skip.top >= 0,
            };
          });
          assert.deepEqual(
            fit,
            { wide: true, stage: true, line: true, skip: true },
            `step ${k + 1} at ${width}x${height}`
          );
          if (width < 1000) await page.screenshot({ path: `${SHOTS}/how-${width}x${height}-${k + 1}.png` });
        }
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
      }
    }
  }
);

test('with reduced motion the words just change and the stage still works', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(300);
      if (await page.evaluate(() => demo.page === 0 && !demo.busy)) break;
    }
    await page.evaluate(() => demo.step(0.001));
    await page.evaluate(() => demo.how(false));
    await step(page, 0.6, 18);
    await page.keyboard.press('1');
    await step(page, 0.1, 3);
    assert.equal(await page.evaluate(() => document.querySelector('#how .hw-say').getAnimations().length), 0);
    assert.equal((await state(page)).done, true);
    await onStep(page, 1);
    const g = await geo(page);
    await drag(page, g.plugs[0], g.pins[0]);
    assert.equal((await state(page)).done, true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
