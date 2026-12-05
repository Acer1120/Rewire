// Nothing on screen jumps. Steps the game a frame at a time through the moments where things used to pop (the robot
// brain's steps and results, a crash, the rewind back into the Mind, the way back out to the title, the title's Wiring
// panel) and measures how much each frame changes from the last. A frame that changes far more than the frames around
// it is a jump: something switched instead of moving.
//
// Shakes and flashes that are meant to happen in one frame (a hard landing, a crash) are allowed: they are listed by
// the moment they happen, and frames there are not judged.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step } from './harness.mjs';

// how much the main canvas (or the box r of it, in CSS pixels) changed since the last call: the mean difference in
// brightness of a small copy of it
const change = (page, r) =>
  page.evaluate(r => {
    const src = document.getElementById('c'),
      k = src.width / src.getBoundingClientRect().width,
      b = r || { x: 0, y: 0, w: src.width / k, h: src.height / k },
      w = 192,
      h = Math.max(24, Math.round((192 * b.h) / b.w)),
      c = window.__sm || (window.__sm = document.createElement('canvas'));
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    // averaged properly: a quick sample would flicker as thin words and long edges cross its sample points
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, b.x * k, b.y * k, b.w * k, b.h * k, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data,
      now = new Float32Array(w * h);
    for (let i = 0; i < now.length; i++) now[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    const prev = window.__prev;
    window.__prev = now;
    if (!prev) return 0;
    let s = 0;
    for (let i = 0; i < now.length; i++) s += Math.abs(now[i] - prev[i]);
    return s / now.length;
  }, r || null);

// films n frames at 60 a second and returns the frames that jump: [frame, change, change around it]
// meant(): whether this frame is at a moment that is meant to jolt; frames within three of one are not judged.
// r: only watch this box of the screen
async function jumps(page, n, meant = async () => false, r = null) {
  const d = [],
    m = [];
  await change(page, r);
  for (let k = 0; k < n; k++) {
    await step(page, 1 / 60, 1);
    d.push(await change(page, r));
    m.push(await meant());
  }
  const out = [];
  for (let k = 3; k < d.length - 3; k++) {
    const near = [d[k - 3], d[k - 2], d[k + 2], d[k + 3]].sort((a, b) => a - b),
      around = (near[1] + near[2]) / 2;
    if (m.slice(k - 3, k + 4).some(Boolean)) continue;
    if (d[k] > 1.6 && d[k] > 3.2 * Math.max(around, 0.25)) out.push([k, +d[k].toFixed(2), +around.toFixed(2)]);
  }
  return out;
}

test(
  'nothing jumps: the brain, a crash, the rewind into the Mind, and the way back out',
  { timeout: 240_000 },
  async () => {
    const { browser, page, errors } = await openGame();
    try {
      // level 1 as it starts: the spike wire is loose, so the test crashes
      await page.evaluate(() => {
        demo.game.seenTut = true;
        demo.startLevel(0);
        demo.settle(1);
      });
      await step(page, 1, 30);
      await page.evaluate(() => demo.fwd());
      // the drop lands with a thud and a shake (meant), so start once it has
      await step(page, 2.2, 132);
      const run = await jumps(page, 420);
      assert.deepEqual(run, [], 'the brain panel, the dial and the crash move without jumping');

      // back into the Mind: the drop played backwards, then the Mind's words fade in
      await page.evaluate(() => demo.fwd());
      const rise = await jumps(page, 150);
      assert.deepEqual(rise, [], 'the rewind into the Mind lands without anything popping in');

      // and back out to the title: the robot eases from facing the camera back into its run
      await page.evaluate(() => demo.go(0));
      await step(page, 0.9, 54);
      const out = await jumps(page, 60);
      assert.deepEqual(out, [], 'the title robot picks up from where the way out left it');
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
);

test(
  'nothing jumps in the title Wiring panel, through the plug falling out and being fixed',
  { timeout: 240_000 },
  async () => {
    const { browser, page, errors } = await openGame();
    try {
      // the moments meant to jolt: the first hard landing, the plug popping, crashes, and the fix's thump
      const meant = () =>
        page.evaluate(() => {
          const H = demo.homeState(),
            t = demo.clock,
            near = (x, a = 0.12) => x > 0 && t - x > -0.02 && t - x < a;
          // and the intro (its first three seconds), where plugs click into their sockets
          return (
            (H.it > 0 && t - H.it < 3.2) ||
            near(H.jarT, 0.3) ||
            near(H.fallT, 0.3) ||
            (H.crash && t - H.crash.t0 < 0.3) ||
            near(H.goodT, 0.5)
          );
        });
      // the panel only: the robot's own motion has its own test
      const box = await page.evaluate(() => demo.homePanel());
      box.x += 4;
      box.y += 4;
      box.w -= 8;
      box.h -= 8;
      const a = await jumps(page, 540, meant, box);
      assert.deepEqual(a, [], 'the panel moves without jumping while the plug works loose');
      await page.evaluate(() => demo.homePlug(0, 0));
      const b = await jumps(page, 420, meant, box);
      assert.deepEqual(b, [], 'and while it is fixed and comes good');
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
);

test(
  'nothing jumps in the robot brain panel: its steps, its cursor, its rolling lines, a combo and a crash',
  { timeout: 300_000 },
  async () => {
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
    ]) {
      const { browser, page, errors } = await openGame({ width, height });
      try {
        // the panel only, in CSS pixels
        const box = await page.evaluate(() => {
          const g = demo.geo(),
            b = g.TG.brain;
          return {
            x: g.W / 2 + b[0] * g.K + 4,
            y: g.H / 2 + b[1] * g.K + 4,
            w: (b[2] - b[0]) * g.K - 8,
            h: (b[3] - b[1]) * g.K - 8,
          };
        });
        // level 13 wired right: the bar calls the combo (once on a bar alone, once on a bar with a spike behind it)
        await page.evaluate(() => {
          demo.game.seenTut = true;
          demo.startLevel(12);
          demo.setWire([0, 4, 2, 3]);
          demo.setCombo([1, 0]);
          demo.settle(2);
          demo.newRun();
        });
        const clean = await jumps(page, 420, undefined, box);
        assert.deepEqual(clean, [], `${width}x${height}: a clean run with a combo moves without jumping`);
        // level 14 as it ships: the combo's first move meets the spike, so the row is knocked back and turns red
        await page.evaluate(() => {
          demo.startLevel(13);
          demo.settle(2);
          demo.newRun();
        });
        // the crash too: the run keeps its pace through it, and so does the panel
        const crash = await jumps(page, 240, undefined, box);
        assert.deepEqual(crash, [], `${width}x${height}: a crash moves without jumping`);
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
      }
    }
  }
);

// every chapter's way into the Mind, from Levels and from the title, on a laptop and a phone: no frame jumps, except
// on the impacts it means (the lid popping, the reel catching, the bump as you land)
test('every way into the Mind plays without a jump', { timeout: 300_000 }, async () => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    const { browser, page, errors } = await openGame(size);
    try {
      for (const L of [0, 4, 8, 12])
        for (const from of [3, 0]) {
          await page.evaluate(([L, from]) => (demo.startLevel(L), demo.settle(from)), [L, from]);
          await step(page, 0.5, 15);
          await page.evaluate(from => demo.run('dive', from, 1), from);
          const n = Math.round((await page.evaluate(() => demo.trDur)) * 60),
            hits = await page.evaluate(() =>
              demo.cues.filter(c => ['pop', 'thud', 'clack', 'clunk'].includes(c[1])).map(c => c[0])
            ),
            meant = async () => {
              const t = await page.evaluate(() => demo.trT);
              return hits.some(h => Math.abs(h - t) < 0.07);
            };
          assert.deepEqual(await jumps(page, n, meant), [], `level ${L + 1} from page ${from} at ${size.width}`);
          await step(page, 0.5, 15);
        }
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
});
