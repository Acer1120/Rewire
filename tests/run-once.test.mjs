// A test run goes once: the robot runs the course one time and stops at the end, and the page waits. Run again sends
// it back to the start as its own wire, never a cut and never a run back: it powers down into a reel, a plug pulls
// the wire back along the floor while the course resets behind it, and the wire winds back up into the robot on its
// spot. Settings and back starts the run from the beginning. Learning goes lap after lap on purpose, with the same
// way back between laps.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle, SHOTS } from './harness.mjs';

// steps the game a frame at a time (60 a second) for at most secs, calling look() in the page each frame, until
// done(row) is true; gives back the rows
const film = (page, secs, look, done) =>
  page.evaluate(
    async ([secs, look, done]) => {
      const L = new Function('return (' + look + ')()'),
        D = new Function('r', 'return (' + done + ')(r)'),
        out = [];
      for (let k = 0; k < secs * 60; k++) {
        await demo.step(1 / 60, 1);
        const r = L();
        out.push(r);
        if (D(r)) break;
      }
      return out;
    },
    [secs, look.toString(), done.toString()]
  );
const pose = () => {
  const p = demo.pose(),
    R = demo.testRun;
  return {
    kind: p.kind,
    x: p.x,
    hh: p.hh,
    hy: p.hy,
    stopped: !!p.stopped,
    size: p.size === undefined ? 1 : p.size,
    squint: p.squint || 0,
    legs: p.legs === undefined ? 1 : p.legs,
    round: p.round || 0,
    plug: (w => (w && w.plug[3] > 0.99 ? w.plug[0] : null))(demo.wire()), // (its nose, while it is full size)
    v: R.verdict,
    lap: R.lap || 0,
    seen: R.seen.filter(Boolean).length,
    busy: demo.busy,
  };
};
// the biggest move the robot makes from one frame to the next, in page units (only where it can be seen, if asked:
// on the way back it is all wire for a while, and there is no robot to see)
const SEEN = 0.02;
const biggestStep = (rows, seen) =>
  Math.max(
    ...rows.slice(1).map((r, i) => (seen && (r.size < SEEN || rows[i].size < SEEN) ? 0 : Math.abs(r.x - rows[i].x)))
  );

// level 3 as it ships: it crashes on the course, then scrambles on to the end
async function crashRun(page) {
  await page.evaluate(() => {
    demo.startLevel(2);
    demo.game.seenTut = true;
    demo.settle(1);
  });
  await step(page, 0.3, 9);
  await page.evaluate(() => demo.fwd());
  await untilIdle(page);
}

test('a run goes once: it stops at the end, its result lands after it stops, and the page waits', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await crashRun(page);
    const run = await film(page, 30, pose, r => !!r.v);
    const end = run[run.length - 1];
    assert.equal(end.v, 'fail');
    assert.ok(end.stopped, 'the result lands once the robot has stopped');
    assert.ok(
      end.hh > 11.5,
      `it ran on to the end of the course after the crash (stopped at hop ${end.hh.toFixed(2)})`
    );
    assert.ok(biggestStep(run) < 20, 'it never jumps back to the start on its own');
    // what it hit keeps the dent, what it got past has settled
    const fx = await page.evaluate(() => demo.things());
    assert.ok(
      fx.some(q => q.k === 'hit' && q.a === 1),
      'the thing it crashed into shows it'
    );
    // and then it waits: nothing moves on, nothing is judged again
    const wait = await film(page, 4, pose, () => false);
    assert.ok(
      wait.every(r => Math.abs(r.x - end.x) < 1e-6 && r.v === 'fail' && r.seen === 3),
      'it stays where it stopped'
    );
    assert.equal(await page.locator('#dock button[data-act="again"]').count(), 1, 'the dock offers Run again');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Run again: the robot rewinds to the start as its own wire, and the run goes again', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await crashRun(page);
    await film(page, 30, pose, r => !!r.v);
    await step(page, 1, 60);
    const stop = await page.evaluate(() => demo.pose().x);
    await page.locator('#dock button[data-act="again"]').click();
    const trip = await film(page, 8, pose, r => r.kind !== 'back');
    assert.equal(trip[0].kind, 'back', 'it sets off back at once');
    assert.ok(Math.abs(trip[0].x - stop) < 8, 'from where it stopped');
    assert.ok(
      trip.length > 50 && trip.length < 86,
      `it is quick: a little over a second before it sets off again (${trip.length} frames)`
    );
    assert.ok(biggestStep(trip, true) < 14, `no jumps while it can be seen (biggest ${biggestStep(trip, true)})`);
    // it powers down where it stopped: eye shut, legs folded, rounded into a reel, which shrinks away as the wire
    // comes off it
    const first = trip.slice(
      0,
      trip.findIndex(r => r.size < SEEN)
    );
    assert.ok(first.length > 10, 'the reel shows for a while');
    assert.ok(
      first.every(r => Math.abs(r.x - stop) < 8),
      'all of that where it stopped'
    );
    assert.ok(
      first.some(r => r.squint >= 0.99 && r.legs < 0.01 && r.round > 0.99),
      'eye shut, legs folded, a reel'
    );
    assert.ok(
      first.every((r, i) => i === 0 || r.size <= first[i - 1].size + 1e-9),
      'the reel only shrinks'
    );
    assert.ok(
      trip.some(r => r.size < SEEN),
      'for a while it is all wire'
    );
    // the plug leads the wire back along the floor, only ever towards the start
    const plug = trip.map(r => r.plug).filter(x => x !== null);
    assert.ok(plug.length > 20, 'the plug leads the wire');
    assert.ok(
      plug.every((x, i) => i === 0 || x <= plug[i - 1] + 1e-6),
      'and only heads back to the start'
    );
    assert.ok(Math.min(...plug) < Math.min(...trip.map(r => r.x)) + 40, 'all the way to its spot');
    // at the start the wire winds back up into the robot, which powers up on its spot
    const last = trip.slice(trip.findLastIndex(r => r.size < SEEN) + 1);
    assert.ok(
      last.every((r, i) => i === 0 || r.size >= last[i - 1].size - 1e-9),
      'the reel at the start only grows'
    );
    assert.ok(
      last.every(r => r.hh < 2.1),
      'on its start spot'
    );
    const end = trip[trip.length - 1];
    assert.ok(end.hh < 2.2, `and sets off from there with no stop (hop ${end.hh.toFixed(2)}, ${end.kind})`);
    assert.ok(end.size === 1 && end.squint === 0 && end.legs === 1 && end.round === 0, 'itself again, eye open');
    assert.ok(
      trip.slice(0, -1).every(r => r.v === null && r.seen === 0),
      'the last result is cleared as it goes'
    );
    assert.equal(await page.evaluate(() => demo.wire()), null, 'and no wire is left on the course');
    const fx = await page.evaluate(() => demo.things());
    assert.ok(
      fx.every(q => q.k === 'new' || q.a < 1e-6),
      'every thing on the course has sprung back up as new behind the wire'
    );
    await page.screenshot({ path: `${SHOTS}/run-again.png` });
    // and the same test runs again, once, to the same result
    const again = await film(page, 30, pose, r => !!r.v);
    assert.ok(biggestStep(again) < 20);
    assert.equal(again[again.length - 1].v, 'fail');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Settings and back puts the robot at the start of the run, standing, ready to go', async () => {
  const { browser, page, errors } = await openGame();
  try {
    await crashRun(page);
    await step(page, 2.5, 150); // well into the run
    const mid = await page.evaluate(() => demo.pose().hh);
    assert.ok(mid > 3, 'it is partway along');
    await page.evaluate(() => demo.go(4));
    await untilIdle(page);
    await step(page, 1, 60);
    await page.evaluate(() => demo.go(2));
    await untilIdle(page);
    const back = await page.evaluate(() => ({
      kind: demo.pose().kind,
      hh: demo.pose().hh,
      seen: demo.testRun.seen.filter(Boolean).length,
      v: demo.testRun.verdict,
    }));
    assert.equal(back.kind, 'hold', 'standing on its spot');
    assert.ok(back.hh < 2.1, `at the start of the course (hop ${back.hh.toFixed(2)})`);
    assert.equal(back.seen, 0, 'nothing met yet');
    assert.equal(back.v, null);
    // a beat later it sets off from there
    const run = await film(page, 3, pose, () => false);
    assert.ok(run[run.length - 1].hh > back.hh + 1, 'and it sets off');
    assert.ok(biggestStep(run) < 20);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('learning goes lap after lap, rewinding to the start between laps', { timeout: 240_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => {
      demo.startLevel(2);
      demo.game.seenTut = true;
      demo.game.trainNext = true;
      demo.settle(1);
    });
    await step(page, 0.3, 9);
    await page.evaluate(() => demo.fwd());
    await untilIdle(page);
    const rows = await film(page, 150, pose, r => !!r.v);
    const end = rows[rows.length - 1];
    assert.equal(end.v, 'pass', 'it learns it');
    assert.ok(end.lap >= 1, 'in more than one lap');
    assert.ok(biggestStep(rows, true) < 20, `no jumps from lap to lap (biggest ${biggestStep(rows, true).toFixed(1)})`);
    // each new lap starts with the way back
    for (let n = 1; n <= end.lap; n++) {
      const i = rows.findIndex(r => r.lap === n);
      assert.equal(rows[i].kind, 'back', `lap ${n + 1} starts with the way back`);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
