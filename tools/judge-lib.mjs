// Shared by tools/judge.mjs and tools/soak.mjs: plays one page change frame by frame and scores how it moves.
// See tools/judge.mjs for what each fault means.
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TEST_URL = process.env.URL || pathToFileURL(join(ROOT, 'dist/rewire.test.html')).href;
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const GW = 200,
  GH = 125;
// reads the canvas back small and grey; keeps the last two frames and the mean brightness
const SNAP = `(() => { const c = document.querySelector('#c'); const s = window.__jc || (window.__jc = document.createElement('canvas'));
  s.width = ${GW}; s.height = ${GH}; const x = s.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, ${GW}, ${GH});
  const d = x.getImageData(0, 0, ${GW}, ${GH}).data, n = ${GW * GH}, o = new Uint8Array(n); let L = 0;
  for (let i = 0; i < n; i++) { o[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) | 0; L += o[i]; }
  const a = window.__jcur; window.__jcur = o; let s2 = 0; if (a) for (let i = 0; i < n; i++) s2 += Math.abs(a[i] - o[i]);
  return [a ? s2 / n : 0, L / n, demo.bots()]; })()`;

export const median = a => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[s.length >> 1] : 0;
};

// sounds that mark an impact: a frame that lurches on one of these is the hit itself, not a hitch
const HITS = new Set(['thud', 'crack', 'clunk', 'bonk', 'pop', 'clack']);
export function score(c, D, start, end, d, lum, bots, W, H, cues = []) {
  const hits = cues.filter(q => HITS.has(q[1])).map(q => q[0]),
    nearHit = t => hits.some(h => Math.abs(h - t) < 0.07);
  const faults = [],
    n = d.length,
    peak = Math.max(...d, 0.01),
    hurt = (kind, pts, at) => faults.push({ kind, pts: +pts.toFixed(1), at: at === undefined ? '' : +at.toFixed(2) });
  if (c.name !== 'start' && start > 0.5) hurt('start', Math.min(15, start * 4));
  if (end > 0.5) hurt('end', Math.min(15, end * 4));
  for (let i = 1; i < n - 1; i++) {
    const nb = d.slice(Math.max(0, i - 4), i).concat(d.slice(i + 1, i + 5)),
      m = median(nb);
    if (d[i] > 2 && d[i] > 3.2 * Math.max(m, 0.3) && !nearHit((i + 1) / 60)) hurt('pop', 6, (i + 1) / 60);
  }
  // a flash: most of the screen swapping between light and dark within three frames (a cut, or a strobe)
  for (let i = 3; i < lum.length; i++)
    if (Math.abs(lum[i] - lum[i - 3]) > 75) {
      hurt('flash', 8, i / 60);
      i += 3;
    }
  if (n > 8 && peak > 1.5) {
    const a0 = (d[0] + d[1] + d[2]) / 3,
      a1 = (d[n - 1] + d[n - 2] + d[n - 3]) / 3;
    if (a0 > 0.5 * peak) hurt('hard start', 5);
    if (a1 > 0.4 * peak) hurt('hard stop', 5);
  }
  // a stall: the longest quiet run inside the middle 80%
  let run = 0,
    worst = 0,
    at = 0;
  for (let i = Math.floor(n * 0.1); i < Math.ceil(n * 0.9); i++) {
    if (d[i] < 0.08) {
      run++;
      if (run > worst) ((worst = run), (at = i));
    } else run = 0;
  }
  if (worst / 60 > 0.3) hurt('stall', Math.min(10, (worst / 60) * 20), at / 60);
  // a hitch: one frame stops dead between two moving ones, or leaps ahead of both
  let hitches = 0,
    h1 = 0;
  for (let i = 1; i < n - 1; i++) {
    const lo = Math.min(d[i - 1], d[i + 1]),
      hi = Math.max(d[i - 1], d[i + 1]);
    if (nearHit((i + 1) / 60)) continue;
    if ((lo > 0.3 * peak && lo > 0.6 && d[i] < 0.35 * lo) || (d[i] > 0.3 * peak && d[i] > 1.9 * hi && hi > 0.4)) {
      if (!hitches) h1 = (i + 1) / 60;
      hitches++;
    }
  }
  if (hitches) hurt('hitch', Math.min(12, hitches * 2), h1);
  // robots: match each to the nearest one last frame. A robot that appears or goes only counts if it shows: the frame
  // changes more than the frames around it (a robot handed from a page picture to the transition is not a pop)
  const M = Math.min(W, H),
    seen = i => {
      const k = i - 1,
        nb = d.slice(Math.max(0, k - 3), k).concat(d.slice(k + 1, k + 4));
      return d[k] > 0.5 && d[k] > 1.6 * median(nb) && !nearHit((k + 1) / 60);
    };
  let tele = 0,
    popin = 0;
  for (let i = 1; i < bots.length; i++) {
    const P = bots[i - 1],
      Q = bots[i];
    for (const q of Q) {
      let best = null,
        bd = 1e9;
      for (const p of P) {
        const dd = Math.hypot(q[0] - p[0], q[1] - p[1]) + Math.abs(q[2] - p[2]);
        if (dd < bd) ((bd = dd), (best = p));
      }
      if (!best) {
        if (i > 1 && i < bots.length - 1 && q[2] > 0.04 * M && q[3] > 0.8 && seen(i)) popin++;
        continue;
      }
      // a robot only teleports if it is the same robot: as many as last frame, and about the same size
      const jump = Math.hypot(q[0] - best[0], q[1] - best[1]),
        same = Q.length <= P.length && Math.abs(q[2] - best[2]) < 0.5 * Math.max(q[2], best[2]);
      if (same && jump > Math.max(0.12 * M, 2.2 * q[2]) && q[2] > 0.02 * M) tele++;
    }
    if (i > 1 && i < bots.length - 1)
      for (const p of P) {
        const near = Q.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.max(0.12 * M, 2.2 * p[2]));
        if (!near && p[2] > 0.04 * M && p[3] > 0.8 && seen(i)) popin++;
      }
  }
  if (tele) hurt('teleport', Math.min(16, tele * 4), tele);
  if (popin) hurt('robot pop', Math.min(12, popin * 3), popin);
  // dead time: how long before anything much moves, how long it sits there at the end, and quiet stretches between
  if (n > 8 && peak > 1) {
    const tot = d.reduce((a, b) => a + b, 0),
      reachAbs = v => {
        let c = 0;
        for (let i = 0; i < n; i++) if ((c += d[i]) >= v) return (i + 1) / 60;
        return n / 60;
      },
      reach = f => {
        let c = 0;
        for (let i = 0; i < n; i++) if ((c += d[i]) >= f * tot) return (i + 1) / 60;
        return n / 60;
      },
      t5 = Math.min(reach(0.05), reachAbs(3)),
      tail = D - reach(0.97);
    if (t5 > 0.28) hurt('slow start', Math.min(8, (t5 - 0.28) * 30), t5);
    if (tail > 0.5) hurt('dead tail', Math.min(8, (tail - 0.5) * 25), tail);
    let q = 0,
      qw = 0,
      qa = 0;
    for (let i = Math.floor(n * 0.1); i < Math.ceil(n * 0.9); i++) {
      if (d[i] < 0.06 * peak) {
        q++;
        if (q > qw) ((qw = q), (qa = i));
      } else q = 0;
    }
    if (qw / 60 > 0.35) hurt('lull', Math.min(8, (qw / 60 - 0.35) * 25), qa / 60);
  }
  if (D < 0.45) hurt('too quick', 5, D);
  if (D > 3.6) hurt('drags', Math.min(10, (D - 3.6) * 8), D);
  const total = Math.max(0, 100 - faults.reduce((s, f) => s + f.pts, 0));
  return { score: Math.round(total), faults, peak: +peak.toFixed(1) };
}

// opens the test build at W x H, on the title screen with the clock stopped (as a player who has seen How to play, so
// it does not open by itself)
export async function openAt(W, H) {
  const browser = await chromium.launch({ args: ARGS, executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(TEST_URL);
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('rewire.save.2', JSON.stringify({ seenTut: true, tutV: 2 }));
  });
  await page.reload();
  for (let i = 0; i < 80; i++) {
    await page.waitForTimeout(250);
    if (await page.evaluate(() => demo.page === 0 && !demo.busy)) break;
  }
  await page.evaluate(() => demo.step(0.001));
  return { browser, page, errors };
}
// plays case c ({ name, a, b, and level: the level to start first, if any }) from where the game is now (settle:
// first set page a at rest for 0.8 s) and scores it
export async function measure(page, c, W, H, settle = true) {
  if (c.level !== undefined) await page.evaluate(L => demo.startLevel(L), c.level);
  if (settle) {
    await page.evaluate(a => demo.settle(a), c.a);
    await page.evaluate(() => demo.step(0.8, 48));
  }
  await page.evaluate(SNAP);
  const restA = [];
  for (let k = 0; k < 5; k++) {
    await page.evaluate(() => demo.step(1 / 60));
    restA.push((await page.evaluate(SNAP))[0]);
  }
  await page.evaluate(([n, a, b]) => demo.run(n, a, b), [c.name, c.a, c.b]);
  const D = await page.evaluate(() => demo.trDur),
    cues = await page.evaluate(() => demo.cues),
    way = await page.evaluate(() => demo.diveWay);
  await page.evaluate(() => demo.step(1 / 600));
  const [start0, lum0, b0] = await page.evaluate(SNAP);
  const d = [],
    lum = [lum0],
    bots = [b0];
  let t = 0;
  while ((await page.evaluate(() => demo.busy)) && t < D + 1) {
    await page.evaluate(() => demo.step(1 / 60));
    t += 1 / 60;
    const [dd, L, bb] = await page.evaluate(SNAP);
    d.push(dd);
    lum.push(L);
    bots.push(bb);
  }
  await page.evaluate(() => demo.step(1 / 60));
  const [end0] = await page.evaluate(SNAP);
  const restB = [];
  for (let k = 0; k < 6; k++) {
    await page.evaluate(() => demo.step(1 / 60));
    restB.push((await page.evaluate(SNAP))[0]);
  }
  await page.evaluate(() => demo.bots(false));
  const start = Math.max(0, start0 - median(restA)),
    end = Math.max(0, end0 - median(restB));
  if (process.env.DUMPD)
    console.log(
      c.name,
      JSON.stringify(d.map(v => +v.toFixed(2))),
      JSON.stringify(cues.map(q => [+q[0].toFixed(2), q[1]]))
    );
  const r = score(c, D, start, end, d, lum, bots, W, H, cues);
  return {
    ...c,
    size: `${W}x${H}`,
    dur: +D.toFixed(2),
    start: +start.toFixed(2),
    end: +end.toFixed(2),
    frames: d.length,
    way, // the way the dive went in (0 to 3), or -1
    ...r,
  };
}
