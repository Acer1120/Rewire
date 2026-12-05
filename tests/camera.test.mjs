// The Test page's camera: it lands on the whole course, comes in on the robot while it runs, is wide in good time for
// a leap so the robot stays clear of the brain panel, and eases out to the whole course again before the result
// lands. Every change is slow: the zoom never changes faster than CAM_MAX a second, its speed changes smoothly, and
// it pans without jolting. Checked frame by frame at 60 a second on a laptop, a phone and a phone on its side.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, SHOTS } from './harness.mjs';

const CAM_MAX = 0.8, // the fastest the zoom may change, a second
  CAM_ACC = 4, // and the fastest that speed may change, a second
  PAN_ACC = 4000; // how fast the pan may speed up or slow down, in course units a second a second

// drops in from the Mind and films the run until its result is in: per frame the zoom, the pan, the robot's height
// and how close the top of it gets to the brain panel on screen (page units, below 0 is under the panel)
async function film(page) {
  await page.evaluate(() => demo.fwd());
  return page.evaluate(async () => {
    const out = [],
      g = demo.geo(),
      gap = g.TG.gy - g.TG.brain[3];
    let landed = -1;
    for (let k = 0; k < 60 * 30; k++) {
      await demo.step(1 / 60, 1);
      if (demo.busy) continue;
      if (landed < 0) landed = k;
      const c = demo.cam(),
        p = demo.pose(),
        z = c ? c.z : 1;
      out.push({ z, mid: c ? c.mid : 0, hy: p.hy, clear: gap - (p.hy + 44 * 1.8) * z, v: demo.testRun.verdict });
      if (demo.testRun.verdict) break;
    }
    return out;
  });
}
// the fastest the zoom and pan change over a run filmed at 60 a second
function rates(rows) {
  const dt = 1 / 60;
  let v = 0,
    a = 0,
    pa = 0;
  for (let i = 2; i < rows.length; i++) {
    v = Math.max(v, Math.abs(rows[i].z - rows[i - 1].z) / dt);
    a = Math.max(a, Math.abs(rows[i].z - 2 * rows[i - 1].z + rows[i - 2].z) / dt / dt);
    // the pan: the point on the course in the middle of the screen
    pa = Math.max(pa, Math.abs(rows[i].mid - 2 * rows[i - 1].mid + rows[i - 2].mid) / dt / dt);
  }
  return { v, a, pa };
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [844, 390],
]) {
  test(`${width}x${height}: the camera comes in slowly, is wide for the leap, and eases out before the result`, async () => {
    const { browser, page, errors } = await openGame({ width, height });
    try {
      // level 4: spike, gap, bar, wired right, so it hops, leaps and ducks
      await page.evaluate(() => {
        demo.startLevel(3);
        demo.game.seenTut = true;
        demo.setWire([0, 1, 2, 3]);
        demo.settle(1);
      });
      await step(page, 0.3, 9);
      const rows = await film(page);
      assert.ok(rows[0].z < 1.02, 'the drop lands on the whole course');
      const close = Math.max(...rows.map(r => r.z));
      assert.ok(close > 1.2, `it comes in on the robot while it runs (got ${close.toFixed(2)})`);
      // (once it is in: on the whole course a leap is as high as the page lets it be)
      const tight = Math.min(...rows.filter(r => r.z > 1.001).map(r => r.clear));
      assert.ok(tight >= 0, `while it is in, the robot stays under the brain panel (closest ${tight.toFixed(1)})`);
      const r = rates(rows);
      assert.ok(r.v < CAM_MAX, `the zoom changes slowly (fastest ${r.v.toFixed(2)} a second)`);
      assert.ok(r.a < CAM_ACC, `and changes speed smoothly (${r.a.toFixed(2)})`);
      assert.ok(r.pa < PAN_ACC, `the pan speeds up and slows down smoothly (${r.pa.toFixed(0)})`);
      const end = rows[rows.length - 1];
      assert.equal(end.v, 'pass');
      assert.ok(end.z < 1.005, 'it is back on the whole course when the result lands');
      if (width === 1440) await page.screenshot({ path: `${SHOTS}/test-result.png` });
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}

test('a crash has no punch in and no freeze: the camera and the run keep their pace', async () => {
  const { browser, page, errors } = await openGame();
  try {
    // level 3 as it ships: it crashes, then scrambles on to the end of the course
    await page.evaluate(() => {
      demo.startLevel(2);
      demo.game.seenTut = true;
      demo.settle(1);
    });
    await step(page, 0.3, 9);
    await page.evaluate(() => demo.fwd());
    const rows = await page.evaluate(async () => {
      const out = [];
      for (let k = 0; k < 60 * 30; k++) {
        const pt = demo.pt;
        await demo.step(1 / 60, 1);
        if (demo.busy) continue;
        const c = demo.cam();
        out.push({ z: c ? c.z : 1, mid: c ? c.mid : 0, dpt: demo.pt - pt, v: demo.testRun.verdict });
        if (demo.testRun.verdict) break;
      }
      return out;
    });
    assert.equal(rows[rows.length - 1].v, 'fail');
    const r = rates(rows);
    assert.ok(r.v < CAM_MAX, `the zoom changes slowly (fastest ${r.v.toFixed(2)} a second)`);
    assert.ok(r.a < CAM_ACC, `and changes speed smoothly (${r.a.toFixed(2)})`);
    const dpt = rows.map(q => q.dpt);
    assert.ok(Math.max(...dpt) - Math.min(...dpt) < 1e-9, 'time on the course runs at one speed the whole way');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Run again: the camera stays on the whole course while the robot powers down, then follows its wire home as slowly as ever', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => {
      demo.startLevel(3);
      demo.game.seenTut = true;
      demo.setWire([0, 1, 2, 3]);
      demo.settle(1);
    });
    await step(page, 0.3, 9);
    await film(page);
    await step(page, 1, 60);
    // from the click, through the way back, and on into the run that follows it
    const rows = await page.evaluate(async () => {
      demo.runAgain();
      const out = [];
      for (let k = 0; k < 60 * 8; k++) {
        await demo.step(1 / 60, 1);
        const c = demo.cam();
        out.push({ z: c ? c.z : 1, mid: c ? c.mid : 0, kind: demo.pose().kind, size: demo.pose().size });
      }
      return out;
    });
    const trip = rows.filter(r => r.kind === 'back');
    assert.ok(trip.length > 30, 'it went back');
    const reel = trip.slice(
      0,
      trip.findIndex(r => r.size < 0.02)
    );
    assert.ok(reel.length > 10 && reel.every(r => r.z < 1.005), 'wide while it powers down where it stopped');
    assert.ok(
      trip.every(r => r.z < 1.15),
      'and only starting to come in on its way back'
    );
    assert.ok(Math.max(...rows.map(r => r.z)) > 1.2, 'and in on the robot once it is running again');
    const r = rates(rows);
    assert.ok(r.v < CAM_MAX, `the zoom changes slowly (fastest ${r.v.toFixed(2)} a second)`);
    assert.ok(r.a < CAM_ACC, `and changes speed smoothly (${r.a.toFixed(2)})`);
    assert.ok(r.pa < PAN_ACC, `the pan speeds up and slows down smoothly (${r.pa.toFixed(0)})`);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
