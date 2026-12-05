// Replays a walk from a soak report and scores each move, to check a failure and its fix.
//   node tools/replay.mjs 1457x1271 "0.66s then dive 0>1" "0.48s then dive-out 1>0" "level 2 wired 1,-1,1,3" ...
import { openAt, measure } from './judge-lib.mjs';

const [W, H] = process.argv[2].split('x').map(Number);
const { browser, page, errors } = await openAt(W, H);
for (const s of process.argv.slice(3)) {
  let m = s.match(/^level (\d+) wired (.+)$/);
  if (m) {
    await page.evaluate(([L, w]) => (demo.startLevel(L), demo.setWire(w)), [+m[1] - 1, m[2].split(',').map(Number)]);
    continue;
  }
  if (s === 'closed a room') {
    await page.evaluate(() => demo.closeRoom());
    await page.evaluate(() => demo.step(1.2, 72));
    continue;
  }
  m = s.match(/^([\d.]+)s then (\S+) (\d)>(\d)$/);
  const wait = +m[1];
  await page.evaluate(w => demo.step(w, Math.max(1, Math.round(w * 60))), wait);
  const r = await measure(page, { name: m[2], a: +m[3], b: +m[4], label: `${m[2]} ${m[3]}>${m[4]}` }, W, H, false);
  console.log(
    r.score,
    r.label,
    'start',
    r.start,
    'end',
    r.end,
    r.faults.map(f => `${f.kind}@${f.at} -${f.pts}`).join(', ')
  );
}
if (errors.length) console.log(errors);
await browser.close();
