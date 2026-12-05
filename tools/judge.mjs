// The smoothness judge: plays every page change frame by frame at several screen sizes and scores how it moves.
//
//   node tools/judge.mjs                      every transition at every size
//   node tools/judge.mjs set-home:0:4 leap    only these (name or name:from:to)
//   SIZES=1440x900,390x844 node tools/judge.mjs
//   JSON=out.json node tools/judge.mjs        also write every number to a file
//   node tools/judge.mjs dive@ch3:0:1         a transition that plays its own way per chapter (the dive), on a level
//                                             of that chapter (CH_LEVEL)
//
// Needs dist/rewire.test.html (npm run build:test). Each frame is read back from the canvas at 200x125 in grey, and
// every robot drawn on screen is logged (demo.bots). From those it scores what makes motion feel bad:
//   start, end    the first frame against the old page at rest, the frame after the end against the last frame
//   pop           one frame that changes far more than the frames around it (unless it is an impact: a frame on a
//                 thud, crack, clunk or pop in the run's own sound cues is the hit itself)
//   flash         most of the screen swapping between light and dark within three frames
//   hard start    full speed on the first frames, no ease in
//   hard stop     still moving fast on the last frames, no ease out
//   stall         a stretch in the middle where nothing moves
//   hitch         a frame where the motion stops dead and then carries on, or one that jumps ahead
//   teleport      a robot that moves further in one frame than it could
//   pop in/out    a robot that appears or vanishes mid-air at full size
//   slow start    over 0.28 s before 5% of all its motion (or a little in absolute terms) has happened: the click
//                 seems not to have landed
//   dead tail     over 0.5 s after 97% of its motion: it sits there before the page is yours
//   lull          over 0.35 s in the middle moving at under 6% of its peak
//   length        under 0.45 s is too quick to read, over 3.6 s drags
// A live page keeps moving at rest (the robot runs), so start and end count only the jump beyond how much that page
// changes in an ordinary frame.
// Each fault costs points off 100. The table lists every transition at every size, worst first.
import { writeFileSync } from 'node:fs';
import { openAt, measure } from './judge-lib.mjs';

const SIZES = (process.env.SIZES || '1440x900,1280x720,390x844,2560x1080,1024x1366,800x600')
  .split(',')
  .map(s => s.split('x').map(Number));
const ROUTES = {
  // start (the opening) is left out: it plays from loading, which a settled page can't stand in for

  dive: [0, 1],
  'dive-out': [1, 0],
  boot: [1, 2],
  rise: [2, 1],
  leap: [2, 3],
  'set-home': [0, 4],
  'set-mind': [1, 4],
  'set-test': [2, 4],
  'set-levels': [3, 4],
  'out-home': [4, 0],
  'out-mind': [4, 1],
  'out-test': [4, 2],
  'out-levels': [4, 3],
  anagram: [0, 3],
  'anagram:3:0': [3, 0],
  'dive:3:1': [3, 1],
  'dive-out:1:3': [1, 3],
  // the dive has a way in for each chapter: each one from Levels, and the ones the plain cases above don't play from Home
  'dive@ch1': [3, 1],
  'dive@ch2': [3, 1],
  'dive@ch3': [3, 1],
  'dive@ch4': [3, 1],
  'dive@ch2:0:1': [0, 1],
  'dive@ch3:0:1': [0, 1],
  'dive@ch4:0:1': [0, 1],
  // the leap onto a stop further along the map
  'leap@ch2': [2, 3],
  'leap@ch4': [2, 3],
  dash: [0, 2],
  'dash:3:2': [3, 2],
  home: [2, 0],
};
let cases = process.argv.slice(2);
if (!cases.length) cases = Object.keys(ROUTES);
// the level a case plays on when it names a chapter (name@chN): one from each chapter, odd and even levels both
const CH_LEVEL = { ch1: 1, ch2: 4, ch3: 9, ch4: 13 };
cases = cases.map(c => {
  const [full, a, b] = c.split(':'),
    [name, ch] = full.split('@');
  const r = a !== undefined ? [+a, +b] : ROUTES[c] || ROUTES[full] || ROUTES[name];
  return { name, a: r[0], b: r[1], level: ch ? CH_LEVEL[ch] : undefined, label: `${full} ${r[0]}>${r[1]}` };
});

async function judge(W, H) {
  const { browser, page, errors } = await openAt(W, H);
  const out = [];
  for (const c of cases) out.push(await measure(page, c, W, H));
  await browser.close();
  return { out, errors };
}

const all = [],
  errs = [];
await Promise.all(
  SIZES.map(async ([W, H]) => {
    const { out, errors } = await judge(W, H);
    all.push(...out);
    errs.push(...errors.map(e => `${W}x${H}: ${e}`));
  })
);
all.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('score', 6) + pad('transition', 22) + pad('size', 11) + pad('dur', 6) + 'faults');
for (const r of all)
  console.log(
    pad(r.score, 6) +
      pad(r.label, 22) +
      pad(r.size, 11) +
      pad(r.dur, 6) +
      r.faults.map(f => `${f.kind}${f.at !== '' ? '@' + f.at : ''} -${f.pts}`).join(', ')
  );
const mean = all.reduce((s, r) => s + r.score, 0) / Math.max(1, all.length);
console.log(`\n${all.length} runs, mean ${mean.toFixed(1)}, under 90: ${all.filter(r => r.score < 90).length}`);
if (errs.length) console.log('errors:\n' + errs.slice(0, 10).join('\n'));
if (process.env.JSON) writeFileSync(process.env.JSON, JSON.stringify(all, null, 1));
