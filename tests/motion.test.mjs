// The robot moves smoothly: sampled 240 times a second, no part of its pose ever jumps from one sample to the next.
// A pop is one step far bigger than the steps either side of it. That is what a snap between two poses looks like,
// and the eye catches it even when it lasts one frame. Landing hard is allowed to change direction suddenly, so
// this checks for jumps in value only, not in speed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, untilIdle } from './harness.mjs';

// channel: how big one 1/240 s step may be before it counts as a jump, in its own units (pixels, radians, scale)
const CHANNELS = {
  x: 6,
  hy: 5,
  rot: 0.08,
  sx: 0.03,
  sy: 0.03,
  crouch: 0.06,
  tuck: 0.08,
  duck: 0.08,
  f0x: 5,
  f0y: 4,
  f1x: 5,
  f1y: 4,
};
const NAMES = Object.keys(CHANNELS);

/** rows of [t, kind, ...channels] in; a list of the jumps found out */
function pops(rows, skip = () => false) {
  const found = [];
  NAMES.forEach((name, j) => {
    const lim = CHANNELS[name];
    const v = rows.slice(1).map((r, i) => {
      let d = r[2 + j] - rows[i][2 + j];
      if (name === 'rot') d = ((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
      return d;
    });
    for (let i = 1; i < v.length - 1; i++) {
      const near = Math.max(Math.abs(v[i - 1]), Math.abs(v[i + 1]));
      if (Math.abs(v[i]) > lim && Math.abs(v[i]) > 4 * near + lim * 0.3 && !skip(name, v[i]))
        found.push(
          `${name} jumps ${v[i].toFixed(3)} at t=${rows[i][0].toFixed(3)} (${rows[i][1]} -> ${rows[i + 1][1]})`
        );
    }
  });
  return found;
}

// every move, and every way of getting it wrong (levels counted from 0, as demo.startLevel takes them)
const RUNS = [
  { level: 3, wire: [0, 1, 2, 3], what: 'a hop, a leap and a slide' },
  { level: 2, wire: [0, -1, 2, 3], what: 'crashing into a bar and scuttling under it' },
  { level: 6, wire: [0, 1, 2, 3], what: 'Blind pins wired wrong: a crash and a fall into the hole' },
  { level: 5, wire: [0, 1, 2, 3], what: 'a slide and a zap' },
  { level: 12, wire: [0, 4, 2, 3], what: 'a combo: a slide and a hop back to back, and a hop on open floor' },
  { level: 12, wire: [0, 1, 2, 3], what: 'a pair with one move: under the bar and into the spike behind it' },
  { level: 13, wire: [4, 1, 2, 3], combo: [2, 1], what: 'a leap that comes down on the bar behind the spike' },
  { level: 14, wire: [2, 1, 2, 4], combo: [3, 2], what: 'a zap, then a leap with no run-up' },
];

for (const R of RUNS) {
  test(`the test runner moves smoothly: ${R.what}`, { timeout: 120_000 }, async () => {
    const { browser, page, errors } = await openGame();
    try {
      await page.evaluate(
        ([L, w, c]) => {
          demo.startLevel(L);
          demo.game.seenTut = true;
          demo.setWire(w);
          if (c) demo.setCombo(c);
          demo.settle(1);
        },
        [R.level, R.wire, R.combo || null]
      );
      await step(page, 0.3, 9);
      await page.evaluate(() => demo.fwd());
      await untilIdle(page);
      // from just before it starts running, through the whole run, to standing still at the end
      const rows = await page.evaluate(() => demo.poseTrack(demo.pt - 1.2, demo.pt + demo.plan().T + 2, 1 / 240));
      assert.deepEqual(pops(rows), []);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}

test('Run again moves smoothly: powering down into a reel, the wire going home, winding back up on its spot', async () => {
  const { browser, page, errors } = await openGame();
  try {
    for (const [L, w] of [
      [3, [0, 1, 2, 3]], // a clean run, back from where it stopped
      [2, [0, -1, 2, 3]], // a crash
    ]) {
      await page.evaluate(
        ([L, w]) => {
          demo.startLevel(L);
          demo.game.seenTut = true;
          demo.setWire(w);
          demo.settle(1);
        },
        [L, w]
      );
      await step(page, 0.3, 9);
      await page.evaluate(() => demo.fwd());
      await untilIdle(page);
      for (let k = 0; k < 60 && !(await page.evaluate(() => demo.testRun.verdict)); k++) await step(page, 0.5, 15);
      await step(page, 1.3, 39);
      // from the click, down into a reel, home along the floor as wire, back up on its spot and off again
      const rows = await page.evaluate(() => {
        demo.runAgain();
        return demo.poseTrack(demo.pt, demo.pt + 6, 1 / 240);
      });
      assert.ok(rows.some(r => r[1] === 'back'));
      assert.deepEqual(pops(rows), [], `level ${L + 1}`);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('the title robot moves smoothly through its course, crashes included', { timeout: 300_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await step(page, 0.5, 30);
    const rows = [];
    for (let k = 0; k < 6; k++) {
      const part = await page.evaluate(() => demo.homeTrack(4, 1 / 240));
      for (const r of part) rows.push([r[0] + 4 * k, ...r.slice(1)]);
    }
    assert.deepEqual(pops(rows), []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// every pair with every combo, and every single thing with every combo: honest physics makes moves start late, run
// back to back, land on the next thing or scramble past two things at once, and none of it may snap. The poses are
// checked in the page, a lap at a time, with the same rule as pops() above
test('every pair and every combo moves smoothly', { timeout: 300_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    await page.evaluate(() => demo.settle(2));
    const found = await page.evaluate(
      ([CH, src]) => {
        const pops = new Function('rows', 'CH', src),
          out = [],
          S = ['spike', 'bar', 'gap', 'bug'],
          MAIN = { spike: 0, bar: 1, gap: 2, bug: 3 };
        for (const pair of ['bar+spike', 'spike+bar', 'bug+spike', 'bug+gap', 'bar+bug', 'spike+bug', 'gap+bug'])
          for (const single of [false, true])
            for (let c = 0; c < 16; c++) {
              const a = pair.split('+')[0],
                other = ['gap', 'bar', 'spike'].find(t => t !== a),
                w = [-1, -1, -1, -1];
              w[S.indexOf(a)] = 4;
              w[S.indexOf(other)] = MAIN[other];
              demo.LEVELS[12].course = [other, single ? a : pair, other];
              demo.startLevel(12);
              demo.setWire(w);
              demo.setCombo([c >> 2, c & 3]);
              demo.replan();
              demo.newRun();
              const rows = demo.poseTrack(demo.pt + 0.01, demo.pt + demo.plan().T, 1 / 240);
              for (const f of pops(rows, CH)) out.push(`${single ? a : pair} with combo ${c >> 2},${c & 3}: ${f}`);
            }
        return out;
      },
      [
        CHANNELS,
        `const names = Object.keys(CH), found = [];
        names.forEach((name, j) => {
          const lim = CH[name];
          const v = rows.slice(1).map((r, i) => {
            let d = r[2 + j] - rows[i][2 + j];
            if (name === 'rot') d = ((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
            return d;
          });
          for (let i = 1; i < v.length - 1; i++) {
            const near = Math.max(Math.abs(v[i - 1]), Math.abs(v[i + 1]));
            if (Math.abs(v[i]) > lim && Math.abs(v[i]) > 4 * near + lim * 0.3 && !(name === 'x' && Math.abs(v[i]) > 500))
              found.push(name + ' jumps ' + v[i].toFixed(3) + ' at ' + (rows[i][0] - rows[0][0]).toFixed(2) + ' s');
          }
        });
        return found;`,
      ]
    );
    assert.deepEqual(found, []);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// the leap from the Test onto the next stop on Levels: its feet meet the stop with no speed left across, so it never
// lurches on landing, the stop gives under it as fast as it came down, and it squashes once and eases out
test('the leap lands on its stop without a snap', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    for (const L of [0, 6, 13]) {
      await page.evaluate(L => (demo.startLevel(L), demo.settle(2)), L);
      await step(page, 0.8, 24);
      await page.evaluate(() => demo.run('leap', 2, 3));
      const { tL, dur, rows } = await page.evaluate(() => demo.leapTrack(1 / 240));
      // how much its speed on the screen changes from one 1/240 s step to the next, around the landing
      let worst = 0;
      for (let i = 2; i < rows.length; i++) {
        if (Math.abs(rows[i][0] - tL) > 0.06) continue;
        for (const c of [1, 2]) {
          const a = rows[i - 1][c] - rows[i - 2][c],
            b = rows[i][c] - rows[i - 1][c];
          worst = Math.max(worst, Math.abs(b - a));
        }
      }
      assert.ok(worst < 1.5, `level ${L + 1}: its feet change speed by ${worst.toFixed(2)} a step as it lands`);
      // one squash that eases out: once it is at its lowest, it only comes back up
      const after = rows.filter(r => r[0] > tL && r[0] < tL + 0.45),
        lo = after.reduce((m, r, i) => (r[4] < after[m][4] ? i : m), 0),
        back = after.slice(lo + 1).reduce((m, r, i) => Math.max(m, after[lo + i][4] - r[4]), 0);
      assert.ok(after[lo][4] < 0.97, `level ${L + 1}: it squashes as it lands (${after[lo][4].toFixed(3)})`);
      assert.ok(back < 0.01, `level ${L + 1}: no bounce after the squash (${back.toFixed(3)})`);
      const last = rows[rows.length - 1];
      assert.ok(Math.abs(last[0] - dur) < 0.01 && last[8] < 1e-3, 'the stop is back in place at the end');
      await untilIdle(page);
      assert.equal(await page.evaluate(() => demo.page), 3);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
