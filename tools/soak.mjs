// The soak test: page changes played one after another the way a player hits them, at random screen shapes, from
// random game states, with random waits in between, every frame of every one scored by the smoothness judge
// (tools/judge-lib.mjs). Anything under the bar is written down with all it takes to repeat it.
//
//   node tools/soak.mjs                  until stopped, 3 browsers at once
//   RUNS=600 WORKERS=4 node tools/soak.mjs
//   SEED=7 node tools/soak.mjs           the same walk again
//   OUT=soak.json                        where the report goes (default soak-report.json), rewritten as it runs
//
// Each browser picks a screen shape (anything from a small phone to an ultrawide), walks the game's own routes for a
// while (Home, Mind, Test, Levels, Settings and back the way you came), now and then starting a different level or
// rewiring it at random, and waits anything from one frame to three seconds before each move, so moves land mid-jump,
// mid-crash, mid-landing and mid-intro. Then it picks another shape. Half the dives go into a level picked at random
// first, so every way in gets played; the report counts each one on its own.
import { writeFileSync } from 'node:fs';
import { openAt, measure } from './judge-lib.mjs';

const RUNS = +(process.env.RUNS || 1e9),
  WORKERS = +(process.env.WORKERS || 3),
  SEED = +(process.env.SEED || Date.now() % 1e6),
  OUT = process.env.OUT || 'soak-report.json',
  BAR = +(process.env.BAR || 92);
// a small seeded random number generator, so a failing walk can be repeated exactly
const rng = seed => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// where you can go from each page, and how
const MOVES = {
  0: [
    ['dive', 1],
    ['anagram', 3],
    ['dash', 2],
    ['set-home', 4],
  ],
  1: [
    ['boot', 2],
    ['dive-out', 0],
    ['dive-out', 3],
    ['set-mind', 4],
  ],
  2: [
    ['leap', 3],
    ['rise', 1],
    ['home', 0],
    ['set-test', 4],
  ],
  3: [
    ['dive', 1],
    ['anagram', 0],
    ['dash', 2],
    ['set-levels', 4],
  ],
};
const OUTS = ['out-home', 'out-mind', 'out-test', 'out-levels'];
const total = {
  runs: 0,
  frames: 0,
  checks: 0,
  fails: [],
  errors: [],
  worst: [],
  byName: {},
  t0: Date.now(),
  seed: SEED,
};
const save = () =>
  writeFileSync(
    OUT,
    JSON.stringify(
      {
        ...total,
        minutes: +((Date.now() - total.t0) / 60000).toFixed(1),
        worst: total.worst.slice(0, 30),
        fails: total.fails.slice(-200),
      },
      null,
      1
    )
  );
let stop = false;
process.on('SIGINT', () => (stop = true));

async function worker(k) {
  const R = rng(SEED * 31 + k);
  while (!stop && total.runs < RUNS) {
    // a screen shape: width from 320 to 2800, aspect from tall phone to ultrawide
    const aspect = Math.exp(Math.log(0.42) + R() * (Math.log(2.6) - Math.log(0.42))),
      W = Math.round(320 + R() * R() * 2480),
      H = Math.round(Math.min(1600, Math.max(480, W / aspect)));
    let b;
    try {
      b = await openAt(W, H);
    } catch (e) {
      total.errors.push(`open ${W}x${H}: ${e.message}`);
      continue;
    }
    const { browser, page, errors } = b,
      walk = [];
    let at = 0,
      prev = 0;
    try {
      for (let m = 0; m < 14 && !stop && total.runs < RUNS; m++) {
        // now and then, a different level or a random rewiring
        if (R() < 0.2 && at !== 4) {
          const L = Math.floor(R() * 16),
            w = [0, 1, 2, 3].map(() => Math.floor(R() * 5) - 1);
          await page.evaluate(([L, w]) => (demo.startLevel(L), demo.setWire(w)), [L, w]);
          walk.push(`level ${L + 1} wired ${w.join(',')}`);
        }
        // wait: sometimes a frame, sometimes long enough to crash or to finish an intro
        const r = R(),
          wait = r < 0.25 ? 1 / 60 + R() * 0.15 : r < 0.7 ? 0.2 + R() * 1 : 1.2 + R() * 2;
        await page.evaluate(w => demo.step(w, Math.max(1, Math.round(w * 60))), wait);
        // a Chapter or Ending screen that opened by itself is closed first, as a player would
        if (await page.evaluate(() => demo.roomOn)) {
          await page.evaluate(() => demo.closeRoom());
          await page.evaluate(() => demo.step(1.2, 72));
          walk.push('closed a room');
        }
        const [name, to] = at === 4 ? [OUTS[prev], prev] : MOVES[at][Math.floor(R() * MOVES[at].length)];
        // a dive goes into the level you pick, as Levels starts it: now and then a level from any chapter
        if (name === 'dive' && R() < 0.5) {
          const L = Math.floor(R() * 16);
          await page.evaluate(L => demo.startLevel(L), L);
          walk.push(`level ${L + 1}`);
        }
        const res = await measure(page, { name, a: at, b: to, label: `${name} ${at}>${to}` }, W, H, false);
        walk.push(`${wait.toFixed(2)}s then ${name} ${at}>${to}`);
        total.runs++;
        total.frames += res.frames;
        total.checks += res.frames * 9 + 4; // nine checks a frame, four a run
        const key = res.way >= 0 ? `${name}@ch${res.way + 1}` : name,
          bn = (total.byName[key] = total.byName[key] || { runs: 0, sum: 0, min: 100 });
        bn.runs++;
        bn.sum += res.score;
        bn.min = Math.min(bn.min, res.score);
        const bad = res.score < BAR || res.faults.some(f => /pop|teleport|hitch|flash/.test(f.kind));
        if (bad) {
          total.fails.push({
            seed: SEED,
            worker: k,
            size: res.size,
            score: res.score,
            faults: res.faults,
            walk: walk.slice(),
          });
          total.worst.push({ score: res.score, label: res.label, size: res.size, faults: res.faults.map(f => f.kind) });
          total.worst.sort((a, b) => a.score - b.score);
        }
        if (errors.length)
          total.errors.push(...errors.splice(0).map(e => `${W}x${H} after ${walk.slice(-3).join(' / ')}: ${e}`));
        if (to === 4) prev = at;
        at = to;
        if (total.runs % 25 === 0) {
          save();
          console.log(
            `${total.runs} runs, ${total.frames} frames, ${total.checks} checks, ${total.fails.length} under the bar, ${total.errors.length} errors`
          );
        }
      }
    } catch (e) {
      total.errors.push(`${W}x${H}: ${e.message}`);
    }
    await browser.close().catch(() => {});
  }
}
await Promise.all(Array.from({ length: WORKERS }, (_, k) => worker(k)));
save();
const names = Object.entries(total.byName)
  .map(
    ([n, v]) =>
      `${n.padEnd(12)} ${String(v.runs).padStart(5)} runs, mean ${(v.sum / v.runs).toFixed(1)}, worst ${v.min}`
  )
  .join('\n');
console.log(
  `\n${total.runs} runs, ${total.frames} frames, ${total.checks} checks, ${total.fails.length} under ${BAR}, ${total.errors.length} errors\n${names}`
);
