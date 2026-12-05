// Proves every level can be solved, without a browser: it runs the game's own plan() (src/js/05-test-run.js) on
// every wiring of every level, on a wide screen and a tall one, and checks that
//   - the wiring a level ships with crashes
//   - the solution in tests/solutions.mjs runs clean
//   - every clean wiring of a level with a pair calls the combo for it (one move can't clear a pair)
//   - Let it learn (trial and error, as the game runs it) gets through each combo level
// It also tries every combo on every pair, so you can see which ones really clear it.
//
//   node tools/check-levels.mjs        prints a report, exits 1 if something is wrong
//
// tests/check-levels.test.mjs runs the same checks with npm test.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './bundle.mjs';
import { SOLUTIONS, solWire, solCombo } from '../tests/solutions.mjs';

const src = f => readFileSync(join(ROOT, 'src/js', f), 'utf8').replace(/^'use strict';\n/, '');

/** loads the rules and the planner on their own, with stand-ins for the few page things they touch */
export function loadRules() {
  const core = src('01-core.js'),
    robot = src('03-robot.js'),
    // the easing curves and the jump's height curve, taken as they are from the game
    E = core.slice(core.indexOf('const E = {'), core.indexOf('};', core.indexOf('const E = {')) + 2),
    jumpY = robot.match(/const jumpY = [^\n]+\n/)[0],
    RB = robot.match(/const RB = (\d+)/)[1];
  const body = `
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sat = x => clamp(x, 0, 1), lerp = (a, b, t) => a + (b - a) * t;
    const sm = t => t * t * t * (t * (t * 6 - 15) + 10), TAU = Math.PI * 2;
    ${E}
    ${jumpY}
    const RB = ${RB};
    let PORT = false, clock = 0, pt = 0;
    const testGeo = () => ({ x0: PORT ? -400 : -730 });
    const localStorage = { getItem: () => null, setItem() {} };
    const sfx = () => {}, cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    ${src('04-game.js')}
    ${src('05-test-run.js')}
    return {
      LEVELS, PAIRS, COMBO, MOVES, SENS, BEATS, MAIN, partsOf, crashWhy,
      // plans one lap of level L with this wiring and combo, on a tall screen if port
      plan(L, wire, combo, port, lv) {
        PORT = !!port;
        testRun = { L, lv, wire: wire.slice(), combo: combo ? combo.slice() : null, seen: [false, false, false] };
        planC.key = '';
        return plan();
      },
      // Let it learn on level L, lap by lap as the game does it: the lap it first runs clean, or 0 if it gives up
      learn(L) {
        PORT = false;
        const Lv = LEVELS[L];
        testRun = { L, wire: Lv.wire.slice(), combo: Lv.combo ? Lv.combo.slice() : null, verdict: null, base: 0 };
        Object.assign(testRun, { train: true, hist: [], lap: 0, partial: false, tried: [[], [], [], []] });
        Object.assign(testRun, { ctried: [[], []], keep: [false, false, false, false], changed: [], cchanged: [] });
        planC.key = '';
        for (let lap = 1; lap <= 14; lap++) {
          const P = plan();
          if (P.slots.every(q => q.ok)) return lap;
          testRun.seen = [true, true, true];
          lapEnd(testRun, P);
        }
        return 0;
      },
    };`;
  return new Function(body)();
}

const MOVE_N = ['hop', 'duck', 'leap', 'zap'];
const say = c => (c ? `(${c.map(m => MOVE_N[m]).join(', ')})` : '');

/** every check, as { problems: string[], lines: string[] } */
export function checkLevels() {
  const G = loadRules(),
    problems = [],
    lines = [];
  const clean = P => P.slots.every(q => q.ok);
  // every pair against every combo, on its own course, wide and tall
  lines.push('Pairs: the combos that clear each one (wide | tall)');
  const pairWins = {};
  for (const pair of G.PAIRS) {
    const [a, b] = G.partsOf(pair),
      // the pair in each of the three places on a course, with something easy wired right in the other two
      other = ['gap', 'bar', 'spike'].find(t => t !== a),
      wire = [-1, -1, -1, -1];
    wire[G.SENS.indexOf(a)] = G.COMBO;
    wire[G.SENS.indexOf(other)] = G.MOVES.indexOf(G.MAIN[other]);
    const wins = [false, true].map(port => {
      const out = [];
      for (let m1 = 0; m1 < 4; m1++)
        for (let m2 = 0; m2 < 4; m2++) {
          const ok = [0, 1, 2].every(k => {
            const course = [other, other, other];
            course[k] = pair;
            return clean(G.plan('pair' + k, wire, [m1, m2], port, { course }));
          });
          if (ok) out.push([m1, m2]);
        }
      return out;
    });
    pairWins[pair] = wins;
    lines.push(`  ${pair.padEnd(10)} ${wins[0].map(say).join(' ')}  |  ${wins[1].map(say).join(' ')}`);
    const want = [G.MOVES.indexOf(G.MAIN[a]), G.MOVES.indexOf(G.MAIN[b])];
    for (const [k, w] of wins.entries()) {
      if (!w.some(c => c[0] === want[0] && c[1] === want[1]))
        problems.push(`${pair}: ${say(want)} does not clear it on a ${k ? 'tall' : 'wide'} screen`);
      if (w.length > 2) problems.push(`${pair}: ${w.length} different combos clear it, which is too easy`);
    }
  }
  // the levels
  lines.push('', 'Levels: clean wirings (wire as [spike, bar, gap, bug] pins, then the combo)');
  G.LEVELS.forEach((Lv, L) => {
    const sol = SOLUTIONS[L],
      on = [0, 1, 2, 3].filter(i => Lv.course.some(e => G.partsOf(e)[0] === G.SENS[i])),
      pins = [-1, 0, 1, 2, 3].concat(Lv.combo ? [G.COMBO] : []).filter(j => !(Lv.dead || []).includes(j)),
      combos = Lv.combo ? [...Array(16)].map((_, k) => [k >> 2, k & 3]) : [null];
    for (const port of [false, true]) {
      const tag = `level ${L + 1} (${port ? 'tall' : 'wide'})`;
      if (!sol) {
        problems.push(`${tag}: no solution in tests/solutions.mjs`);
        continue;
      }
      if (clean(G.plan(L, Lv.wire, Lv.combo, port))) problems.push(`${tag}: runs clean as it ships`);
      if (!clean(G.plan(L, solWire(sol), solCombo(sol) || Lv.combo, port)))
        problems.push(`${tag}: the solution in tests/solutions.mjs crashes`);
      // every wiring of the sensors that are on the course
      const wins = [];
      const tryW = (i, w) => {
        if (i === on.length) {
          const used = w.filter(v => v >= 0);
          if (!Lv.share && new Set(used).size !== used.length) return;
          for (const c of combos) if (clean(G.plan(L, w, c, port))) wins.push([w.slice(), c]);
          return;
        }
        for (const j of pins) {
          w[on[i]] = j;
          tryW(i + 1, w);
        }
        w[on[i]] = -1;
      };
      tryW(0, [-1, -1, -1, -1]);
      // a sensor that sees the front of a pair has to call the combo
      Lv.course.forEach(e => {
        const [a, b] = G.partsOf(e);
        if (b && wins.some(([w]) => w[G.SENS.indexOf(a)] !== G.COMBO))
          problems.push(`${tag}: the ${e} pair can be cleared without the combo`);
      });
      if (!wins.length) problems.push(`${tag}: nothing runs clean`);
      if (!port) {
        const combosUsed = [...new Set(wins.map(([, c]) => say(c)))];
        lines.push(
          `  ${String(L + 1).padStart(2)} ${Lv.name.padEnd(16)} ${String(wins.length).padStart(3)} clean wiring${wins.length === 1 ? ' ' : 's'}` +
            (Lv.combo ? `, combos that work: ${combosUsed.join(' ')}` : '')
        );
      }
    }
  });
  // Let it learn: how often trial and error gets through each combo level within its fourteen laps
  lines.push('', 'Let it learn on the combo levels (500 tries each): how often it gets there, and in how many laps');
  G.LEVELS.forEach((Lv, L) => {
    if (!Lv.combo) return;
    const laps = [...Array(500)].map(() => G.learn(L)),
      won = laps.filter(n => n > 0);
    if (won.length < 0.95 * laps.length) problems.push(`level ${L + 1}: Let it learn gets there too rarely`);
    lines.push(
      `  ${String(L + 1).padStart(2)} ${Lv.name.padEnd(16)} ${((100 * won.length) / laps.length).toFixed(0)}%, ` +
        `about ${(won.reduce((a, b) => a + b, 0) / Math.max(1, won.length)).toFixed(1)} laps`
    );
  });
  return { problems, lines, pairWins };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { problems, lines } = checkLevels();
  console.log(lines.join('\n'));
  console.log(problems.length ? '\nProblems:\n  ' + problems.join('\n  ') : '\nEvery level checks out.');
  process.exit(problems.length ? 1 : 0);
}
