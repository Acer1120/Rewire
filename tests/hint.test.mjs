// The hint (src/js/21-hint.js, 21-hint-show.js): a small tab on the side of the Mind with the robot's eye in it. It
// waits there tucked in; when you are stuck a while or come back from a crash it slides out a little and opens its
// eye. Point at it and it asks "Hint?". Click it and the eye pops out of the tab, flies round the tip of the plug that
// needs moving and on to the pin it should go in, says one short line there, then floats back and docks in the tab,
// which keeps the line. Another click gives the answer (a dotted path, or a ghost combo reel), which costs the third
// star. Out of use there is no eye floating about, only the tab. Follow it and it offers the next thing, or smiles.
// Neither the tab nor the eye sits on anything you can press at any screen size; it works by keys and for screen
// readers, stays off the Test page and the pages with nothing to hint, can be switched off (the eye on the Hints band
// shuts), and keeps still with reduced motion.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, forward, runTest, SOLUTIONS, SHOTS } from './harness.mjs';

const hint = page => page.evaluate(() => demo.hint.state);
const press = async (page, key, secs = 0.6) => {
  await page.keyboard.press(key);
  await step(page, secs, Math.round(secs * 30));
};
// a level started from the map, on the Mind, at rest
async function onLevel(page, L) {
  await page.evaluate(L => {
    demo.startLevel(L);
    demo.settle(1);
  }, L);
  await step(page, 1.2, 36);
}
// from the Mind, a test run until it crashes
async function crash(page) {
  await forward(page);
  for (let k = 0; k < 600; k++) {
    if (await page.evaluate(() => demo.testRun.verdict)) break;
    await step(page, 1 / 30, 1);
  }
  assert.equal(await page.evaluate(() => demo.testRun.verdict), 'fail');
}
// steps until the eye is home in the tab (with its line, if a hint is open), or max seconds; gives back its state
async function settled(page, max = 9) {
  for (let t = 0; t < max; t += 0.1) {
    const s = await hint(page);
    if (!s.fly && (!s.act || s.docked)) {
      // (and the tab has slid out with its words)
      await step(page, 0.6, 18);
      return hint(page);
    }
    await step(page, 0.1, 3);
  }
  return hint(page);
}
// steps until the flying eye waits by the pin with its line out (or max seconds)
async function byPin(page, max = 5) {
  for (let t = 0; t < max; t += 0.1) {
    const s = await hint(page);
    if (s.phase === 'say' && s.flyTag) return s;
    await step(page, 0.1, 3);
  }
  return hint(page);
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// how far point p is from a line through the points in list
const fromLine = (p, list) => Math.min(...list.map(q => dist(p, q)));

test('on the Mind the tab waits, slides out when you are stuck, and its eye guides you from the plug tip to the pin', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await onLevel(page, 2); // Crossed wires: spike is in Duck, bar is in Hop
    let s = await hint(page);
    assert.deepEqual([s.offer, s.hidden, s.fly], ['', false, false], 'only the tab, tucked in: no eye floating about');
    assert.ok(s.out > 10 && s.out < 30, `a sliver of it shows (${s.out.toFixed(0)} px)`);
    assert.ok(s.tab[2] >= (await page.evaluate(() => innerWidth)) - 1, 'on the side edge');
    await step(page, 6, 90);
    assert.equal((await hint(page)).offer, '', 'not yet');
    await step(page, 5, 75);
    s = await settled(page);
    assert.deepEqual([s.offer, s.tag, s.fly], ['stuck', '', false], 'stuck: the tab slides out a little, quietly');
    assert.ok(s.out > 40, 'the whole eye shows');
    assert.ok(s.eye.open > 0.9, 'the eye is open');
    // it mostly looks at the spike plug, the one it is about to show you
    const plug0 = await page.evaluate(() => demo.plugScreen(0));
    let toward = 0;
    for (let k = 0; k < 10; k++) {
      await step(page, 0.2, 6);
      const q = await hint(page);
      const v = [plug0[0] - q.eye.at[0], plug0[1] - q.eye.at[1]];
      if (q.eye.look[0] * v[0] + q.eye.look[1] * v[1] > 0) toward++;
    }
    assert.ok(toward >= 6, `it looks toward the plug (${toward} of 10)`);
    await page.screenshot({ path: `${SHOTS}/hint-offer.png` });
    // point at the tab: "Hint?"
    s = await hint(page);
    await page.mouse.move(s.socket[0], s.socket[1]);
    await step(page, 0.4, 12);
    assert.equal((await hint(page)).tag, 'Hint?', 'pointed at, it asks');
    assert.equal((await hint(page)).fly, false, 'and the eye stays in the tab');
    await page.mouse.move(2, 2);
    await step(page, 1.5, 45); // (the page leans a little with the pointer: let it settle)

    // the hint: the eye pops out, flies to the spike plug, goes round its tip, and on to the Hop pin
    const [plug, pin0] = await page.evaluate(() => [demo.plugScreen(0), demo.pinScreen(0)]);
    const sock = (await hint(page)).socket;
    await page.keyboard.press('e');
    let near = 1e9,
      atPin = 1e9,
      turn = 0,
      last = null;
    for (let k = 0; k < 120; k++) {
      await step(page, 1 / 30, 1);
      const q = await hint(page);
      assert.equal(q.fly, true, 'the eye is out of the tab');
      const e = q.eye.at,
        d = dist(e, plug);
      near = Math.min(near, d);
      atPin = Math.min(atPin, dist(e, pin0));
      if (d < 45) {
        const an = Math.atan2(e[1] - plug[1], e[0] - plug[0]);
        if (last !== null) turn += Math.abs(((an - last + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
        last = an;
      } else last = null;
      if (k > 3 && !q.flying) break;
    }
    assert.ok(near < 35, `it got to the plug (${near.toFixed(0)} px)`);
    assert.ok(turn > 5, `and went round it (${turn.toFixed(1)} rad)`);
    assert.ok(atPin < 30, `then on to the Hop pin (${atPin.toFixed(0)} px)`);
    s = await byPin(page);
    assert.equal(s.act, 'mind');
    assert.deepEqual(s.fix, { si: 0, j: 0 }, 'the spike wire, which goes in Hop');
    assert.equal(s.line, 'Spike and Bar are swapped');
    assert.equal(s.flyTag, 'Spike and Bar are swapped', 'by the pin it says one short line');
    assert.equal(s.tag, '', 'the tab waits for it with its socket empty');
    assert.equal(s.heard, 'Spike and Bar are swapped');
    // the ring it drew is round the plug's tip, right where the plug is drawn, and nearer it than any other wire
    assert.ok(s.ring && dist([s.ring.x, s.ring.y], plug) < 1, 'the ring is round the plug tip');
    const wires = await page.evaluate(() => [0, 1, 2, 3].map(i => demo.hint.wire(i)));
    const d = wires.map(w => fromLine([s.ring.x, s.ring.y], w));
    assert.ok(d[0] < 16 && d[0] <= Math.min(d[1], d[2], d[3]), 'on the spike wire');
    assert.ok(s.to && dist(s.to, pin0) < 20, 'and the ring at the end is on the Hop pin');
    // it waits looking at where the plug goes
    const look = [pin0[0] - s.eye.at[0], pin0[1] - s.eye.at[1]];
    assert.ok(s.eye.look[0] * look[0] + s.eye.look[1] * look[1] > 0, 'the eye looks at the pin');
    const wig = await page.evaluate(async () => {
      const out = [0, 0, 0, 0];
      for (let k = 0; k < 80; k++) {
        await demo.step(1 / 30, 1);
        for (let i = 0; i < 4; i++) out[i] = Math.max(out[i], Math.abs(demo.hint.wig(i)));
      }
      return out;
    });
    assert.ok(wig[0] > 10, 'the spike wire wiggles');
    assert.deepEqual(wig.slice(1), [0, 0, 0]);
    assert.deepEqual(s.ans, []);
    await page.screenshot({ path: `${SHOTS}/hint-line.png` });
    // then it floats back and docks in the tab, which keeps the line and the stars
    s = await settled(page);
    assert.deepEqual([s.fly, s.docked, s.tag], [false, true, 'Spike and Bar are swapped'], 'home, the tab says it');
    assert.ok(dist(s.eye.at, s.socket) < 1, 'the eye is back in its socket');
    assert.ok(Math.abs(s.socket[1] - sock[1]) < 20, 'and the tab stayed where it was, out now with its words');
    assert.equal(s.stars, 3, 'three stars on offer');

    // again: the answer, a path from the spike plug to the Hop pin, and the third star rolls over to empty
    await press(page, 'e', 1.6);
    s = await hint(page);
    assert.deepEqual([s.answer, s.trace, s.line, s.tag], [true, 1, 'Spike → Hop', 'Spike → Hop']);
    assert.equal(s.fly, false, 'the answer comes from the tab');
    assert.equal(s.heard, 'Spike to Hop, two stars max');
    assert.deepEqual(s.ans, [2], 'the answer was seen on level 3');
    assert.equal(s.stars, 2, 'the third star has gone');
    const [from, to] = await page.evaluate(() => demo.hint.path());
    const pin = await page.evaluate(() => demo.pinScreen(0));
    assert.ok(dist(from, plug) < 6, 'the path starts at the spike plug');
    assert.ok(dist(to, pin) < 20, 'and ends in the Hop pin');
    await page.screenshot({ path: `${SHOTS}/hint-answer.png` });
    await press(page, 'e', 1.6);
    s = await hint(page);
    assert.deepEqual([s.act, s.offer, s.fly, s.hidden], ['', '', false, false], 'a third press puts it away');
    assert.ok(s.out < 30, 'the tab tucks back in');
    assert.ok(s.eye.open < 0.5, 'its eye half shut');

    // wired right there is nothing to hint, so it never offers; asked by key it says so
    await page.evaluate(w => demo.setWire(w), SOLUTIONS[2]);
    await step(page, 12, 120);
    assert.equal((await hint(page)).offer, '');
    await press(page, 'e', 1);
    s = await hint(page);
    assert.deepEqual([s.fix, s.line, s.ring], [{ ok: true }, 'Looks right. Run it', null]);
    await press(page, 'Escape');
    assert.equal(await page.evaluate(() => demo.page), 1, 'Esc put it away and did not open Settings');

    // one test, no mistakes: that is three stars, but the answer caps it at two
    await forward(page);
    const r = await runTest(page);
    assert.equal(r.v, 'pass');
    assert.equal(await page.evaluate(() => demo.testRun.stars), 2);
    await forward(page);
    assert.equal(await page.evaluate(() => demo.game.stars[2]), 2);
    assert.deepEqual((await hint(page)).ans, [], 'passing the level gives its next try a clean slate');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('a combo step that is wrong: it circles its reel, and the answer rolls a ghost of it', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await onLevel(page, 14);
    // every wire right, but the combo still calls the burnt Hop
    await page.evaluate(() => {
      const S = demo.hint.solve(14, demo.LEVELS[14].wire, demo.LEVELS[14].combo);
      demo.setWire(S.w);
    });
    await page.keyboard.press('e');
    let s = await settled(page);
    assert.equal(s.fix.step, 1, 'its second move');
    assert.equal(s.line, 'Hop is burnt. Combo still uses it');
    const reel = await page.evaluate(() => demo.reelScreen(1));
    assert.ok(s.ring && dist([s.ring.x, s.ring.y], reel) < 6, 'it went round that reel');
    await press(page, 'e', 1.2);
    s = await hint(page);
    assert.equal(s.line, 'Second move: Leap');
    await press(page, 'e', 0.6);

    // the wrong way round: one answer rolls both reels, and it stays up while you roll the second
    await onLevel(page, 13);
    await page.keyboard.press('e');
    s = await settled(page);
    assert.equal(s.line, 'Combo is backwards');
    const reels = await page.evaluate(() => [demo.reelScreen(0), demo.reelScreen(1)]);
    assert.ok(s.ring && dist([s.ring.x, s.ring.y], [(reels[0][0] + reels[1][0]) / 2, reels[0][1]]) < 6, 'round both');
    await press(page, 'e', 1.2);
    assert.equal((await hint(page)).line, 'Combo: Hop, then Duck');
    await page.evaluate(() => demo.setCombo([0, 0]));
    await step(page, 0.4, 12);
    s = await hint(page);
    assert.deepEqual(
      [s.answer, s.fix.step, s.line],
      [true, 1, 'Combo: Hop, then Duck'],
      'still up for the second reel'
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('after a crash it stays off the Test page; back on the Mind it comes at once, for the wire that crashed', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await onLevel(page, 2);
    await crash(page);
    await step(page, 3, 60);
    let s = await hint(page);
    assert.deepEqual([s.offer, s.hidden], ['', true], 'the Test page is the robot’s: no eye there');
    await press(page, 'e', 1);
    assert.deepEqual([(await hint(page)).act, (await hint(page)).hidden], ['', true], 'E does nothing there');
    const flag = await page.evaluate(() => demo.game.flag);
    // back on the Mind it offers straight away, and its hint goes to the wire that crashed
    await forward(page);
    await step(page, 1.2, 36);
    assert.equal((await hint(page)).offer, 'crash');
    await page.keyboard.press('e');
    s = await settled(page);
    assert.equal(s.fix.si, flag.si);
    assert.equal(s.line, 'Spike and Bar are swapped');
    await page.screenshot({ path: `${SHOTS}/hint-crash.png` });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('follow it and it offers the next thing, or smiles on its way out', async () => {
  const { browser, page, errors } = await openGame();
  try {
    // Mind the gap: Spike sits in Leap, which Gap needs
    await onLevel(page, 3);
    await crash(page);
    await forward(page);
    await step(page, 1.2, 36);
    await page.keyboard.press('e');
    let s = await settled(page);
    assert.equal(s.line, 'Gap needs Leap. Spike is in it');
    await press(page, 'e', 1);
    s = await hint(page);
    assert.deepEqual([s.act, s.answer, s.line, s.ans], ['mind', true, 'Spike → Hop', [3]]);
    // do what it says: there is more to fix, so it stays out and offers again straight away
    await page.evaluate(() => demo.setWire([0, 1, -1, 3]));
    let gone = false;
    for (let k = 0; k < 12; k++) {
      await step(page, 1 / 30, 1);
      gone = gone || (await hint(page)).hidden;
    }
    s = await hint(page);
    assert.deepEqual([s.act, s.offer, gone], ['', 'next', false], 'it stays out, without going away');
    await page.keyboard.press('e');
    assert.equal((await settled(page)).line, 'Plug Gap into Leap');
    // that one too: everything is right, so it smiles and then goes
    await page.evaluate(() => demo.setWire([0, 1, 2, 3]));
    await step(page, 0.4, 12);
    s = await hint(page);
    assert.deepEqual([s.act, s.offer, s.hidden], ['', '', false]);
    assert.ok(s.eye.happy > 0.6, 'a smile');
    await step(page, 2, 60);
    s = await hint(page);
    assert.ok(s.out < 30 && s.eye.happy < 0.2, 'then it tucks back in');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('every level: each line is short and says something specific, and every answer says where', async () => {
  const { browser, page, errors } = await openGame();
  try {
    const bad = await page.evaluate(() => {
      const out = [];
      demo.LEVELS.forEach((Lv, L) => {
        const r = demo.hint.words(L, Lv.wire, Lv.combo || null);
        if (!r || r.fix.ok) return out.push(`level ${L + 1}: nothing to hint as it ships`);
        for (const k of ['mind', 'answer']) {
          const t = r[k];
          if (t.length > 34) out.push(`level ${L + 1} ${k}: too long, "${t}"`);
          if (/wrong pin|has to move|Move the|Change the|^Hint/.test(t)) out.push(`level ${L + 1} ${k}: vague, "${t}"`);
        }
        if (!/^(\w+ to |Pull |First move: |Second move: |Combo: )/.test(r.answer))
          out.push(`level ${L + 1}: the answer does not say where, "${r.answer}"`);
      });
      return out;
    });
    assert.deepEqual(bad, []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// every point of it on screen (the eye, and its label when that is out): nothing the game would take a press for, no
// HTML button, and not the dock
const SIZES = [
  [390, 844],
  [844, 390],
  [1440, 900],
  [2560, 1080],
  [1024, 1366],
  [360, 640],
];
async function clearOfButtons(page, what) {
  const bad = await page.evaluate(() => {
    const s = demo.hint.state,
      out = [],
      W = innerWidth,
      H = innerHeight;
    if (!s.shown) return ['not shown'];
    const vis = el => {
      const c = getComputedStyle(el);
      return c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05 && c.pointerEvents !== 'none';
    };
    const [l, t, r, b] = s.rect;
    if (l < 0 || r > W + 0.5 || t < 0 || b > H + 0.5) out.push('off screen');
    for (const el of document.querySelectorAll('#nav button, #back, #dock button')) {
      const q = el.getBoundingClientRect();
      if (!q.width || !vis(el) || !vis(el.parentElement)) continue;
      if (q.left < r && q.right > l && q.top < b && q.bottom > t) out.push(`covers ${el.id || el.textContent}`);
    }
    const dock = document.querySelector('#dock');
    if (vis(dock)) {
      const q = dock.getBoundingClientRect();
      if (q.height && q.top < b && q.bottom > t) out.push('covers the dock');
    }
    for (let x = l + 2; x < r - 1; x += 6)
      for (let y = t + 2; y < b - 1; y += 6) {
        const id = demo.hint.pressAt(x, y);
        if (id) out.push(`covers ${id} at ${Math.round(x)},${Math.round(y)}`);
      }
    return [...new Set(out)].slice(0, 4);
  });
  assert.deepEqual(bad, [], what);
}

test('neither the tab nor the eye covers the dock, a button, a pin or anything else you press, at every size', async () => {
  for (const [width, height] of SIZES) {
    const { browser, page, errors } = await openGame({ width, height });
    const at = `at ${width}x${height}`;
    try {
      await onLevel(page, 2);
      await step(page, 11, 110);
      // offering, pointed at so its words are out too
      const e = (await settled(page)).socket;
      await page.mouse.move(e[0], e[1]);
      await step(page, 0.4, 12);
      await clearOfButtons(page, `offering ${at}`);
      await page.mouse.move(1, 1);
      await page.keyboard.press('e');
      await byPin(page);
      await clearOfButtons(page, `the eye by the pin ${at}`);
      await settled(page);
      await clearOfButtons(page, `the hint in the tab ${at}`);
      await press(page, 'e', 1.8);
      await clearOfButtons(page, `the answer ${at}`);
      if (width === 390) await page.screenshot({ path: `${SHOTS}/hint-mind-phone.png` });
      await press(page, 'e', 0.6);
      await crash(page);
      await forward(page);
      await step(page, 1.5, 45);
      await clearOfButtons(page, `back from a crash ${at}`);
      await page.keyboard.press('e');
      await byPin(page);
      await clearOfButtons(page, `the crash's hint by the pin ${at}`);
      await settled(page);
      await clearOfButtons(page, `the crash's hint ${at}`);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
});

test('keys and screen readers: a labelled button, E, Enter on it, each thing said in a few words, Esc', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await onLevel(page, 0);
    const el = await page.evaluate(() => {
      const e = document.querySelector('#hint');
      return {
        tag: e.tagName,
        label: e.getAttribute('aria-label'),
        keys: e.getAttribute('aria-keyshortcuts'),
        live: document.querySelector('#hintSay').getAttribute('aria-live'),
        tab: e.tabIndex,
      };
    });
    assert.deepEqual(
      el,
      { tag: 'BUTTON', label: 'Hint', keys: 'E', live: 'polite', tab: 0 },
      'the tab is a button you can tab to'
    );
    await press(page, 'e', 1);
    assert.equal(await page.getAttribute('#hint', 'aria-expanded'), 'true');
    assert.equal(await page.textContent('#hintSay'), 'Plug Spike into Hop or Leap');
    await settled(page);
    await page.focus('#hint');
    await press(page, 'Enter', 1.4);
    assert.equal(await page.textContent('#hintSay'), 'Spike to Hop, two stars max');
    for (const s of (await page.textContent('#hintSay')).split(','))
      assert.ok(s.trim().split(' ').length <= 4, `a few words: "${s}"`);
    await press(page, 'Escape');
    assert.equal(await page.getAttribute('#hint', 'aria-expanded'), 'false');
    assert.equal(await page.evaluate(() => demo.page), 1, 'Esc put it away and did not open Settings');

    // on a touch screen the first tap only asks "Hint?"; the second one takes it
    await onLevel(page, 2);
    await step(page, 11, 110);
    await settled(page);
    const tap = () =>
      page.evaluate(() => {
        const el = document.querySelector('#hint');
        el.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
        el.click();
      });
    await tap();
    await step(page, 0.4, 12);
    let s = await hint(page);
    assert.deepEqual([s.act, s.tag], ['', 'Hint?'], 'the first tap asks');
    await tap();
    await step(page, 0.4, 12);
    assert.equal((await hint(page)).act, 'mind', 'the second takes it');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('reduced motion: the eye stays in the tab, no wiggle, the path is there at once', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(300);
      if (await page.evaluate(() => demo.page === 0 && !demo.busy)) break;
    }
    await page.evaluate(() => demo.step(0.001));
    await onLevel(page, 2);
    await press(page, 'e', 0.3);
    let s = await hint(page);
    assert.deepEqual(
      [s.fly, s.docked, s.tag],
      [false, true, 'Spike and Bar are swapped'],
      'the tab says it, no flight'
    );
    assert.ok(s.ring, 'its ring is drawn at once');
    assert.equal(await page.evaluate(() => demo.hint.wig(0)), 0, 'no wiggle');
    await press(page, 'e', 1 / 30);
    s = await hint(page);
    assert.equal(s.trace, 1, 'the whole path at once');
    assert.equal(s.stars, 2, 'the star goes at once');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('it stays off the Test page and the pages with nothing to hint, out of page changes, and can be switched off', async () => {
  const { browser, page, errors } = await openGame();
  try {
    for (const p of [0, 2, 3, 4]) {
      await page.evaluate(p => demo.settle(p), p);
      await step(page, 1, 30);
      await press(page, 'e', 0.6);
      const s = await hint(page);
      assert.deepEqual([s.act, s.hidden], ['', true], `nothing on page ${p}`);
    }
    // out over the Mind, then a page change: it goes, and its gaze with it
    await onLevel(page, 2);
    await page.keyboard.press('e');
    assert.ok((await settled(page)).ring);
    await page.evaluate(() => demo.go(3));
    await step(page, 0.3, 9);
    let s = await hint(page);
    assert.deepEqual([s.act, s.ring], ['', null]);

    // its switch: the Hints band on Settings, tapped
    const sw = '#setUI [data-set="4"]',
      band = async () => {
        await page.evaluate(() => demo.settle(4));
        await step(page, 1, 30);
        return page.evaluate(b => {
          const r = document.querySelector(b).getBoundingClientRect();
          return [r.left + r.width / 2, r.top + r.height / 2];
        }, sw);
      };
    // the band's own eye, open on the white band: there is white in it (the eye) beside the ink round it
    const eyeWhite = () =>
      page.evaluate(() => {
        const [x, y, r] = demo.hint.band(),
          c = document.querySelector('#c'),
          k = c.width / innerWidth,
          s = document.createElement('canvas');
        s.width = s.height = 24;
        const g = s.getContext('2d', { willReadFrequently: true });
        g.drawImage(c, (x - r * 0.9) * k, (y - r * 0.9) * k, r * 1.8 * k, r * 1.8 * k, 0, 0, 24, 24);
        const d = g.getImageData(0, 0, 24, 24).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) n++;
        return n / 576;
      });
    let b = await band();
    assert.equal(await page.getAttribute(sw, 'aria-checked'), 'true');
    assert.ok((await eyeWhite()) > 0.2, 'the band’s eye is open');
    await page.mouse.click(b[0], b[1]);
    await step(page, 0.6, 18);
    assert.equal((await hint(page)).off, true);
    assert.equal(await page.getAttribute(sw, 'aria-checked'), 'false');
    assert.ok((await eyeWhite()) < 0.02, 'off, it shuts');
    await page.screenshot({ path: `${SHOTS}/hint-band-off.png` });
    await onLevel(page, 2);
    await step(page, 12, 120);
    await press(page, 'e');
    s = await hint(page);
    assert.deepEqual([s.offer, s.act, s.hidden], ['', '', true], 'switched off, it never comes out');
    b = await band();
    await page.mouse.click(b[0], b[1]);
    await step(page, 0.4, 12);
    assert.equal((await hint(page)).off, false);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('every level has an answer, and the answer passes', async () => {
  const { browser, page, errors } = await openGame();
  try {
    const bad = await page.evaluate(() => {
      const out = [];
      demo.LEVELS.forEach((Lv, L) => {
        const S = demo.hint.solve(L, Lv.wire, Lv.combo);
        if (!S) return out.push(`level ${L + 1}: no answer`);
        demo.startLevel(L);
        demo.setWire(S.w);
        if (S.c) demo.setCombo(S.c);
        demo.newRun();
        if (!demo.plan().slots.every(q => q.ok)) out.push(`level ${L + 1}: the answer crashes`);
      });
      return out;
    });
    assert.deepEqual(bad, []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
