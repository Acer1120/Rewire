'use strict';

/* ============================================================ the game
   Four sensors come in on the four wires: spike, bar, gap and bug. The four pins on the chip are four moves: hop, duck, leap and zap.
   A level is a course of three things and a wiring with mistakes in it. You rewire it in the mind and run it in the test: the robot meets
   each thing and does whatever move that thing's sensor is plugged into. A wrong move, or no wire at all, is a mistake.
   Chapter 4 adds pairs (two things too close to land between, written 'bar+spike') and a fifth pin, Combo: a tiny function
   the player writes, two moves it does back to back. */
// the four sensors (and the things they sense) and the four moves, in pin order, with their names as shown
const SENS = ['spike', 'bar', 'gap', 'bug'],
  SENS_N = ['Spike', 'Bar', 'Gap', 'Bug'];
const MOVES = ['hop', 'duck', 'leap', 'zap'],
  MOVE_N = ['Hop', 'Duck', 'Leap', 'Zap'];
const BEATS = { spike: ['hop', 'leap'], bar: ['duck'], gap: ['leap'], bug: ['zap'] }; // which moves get past which thing
// the combo's pin comes after the four moves. A wire on it runs the level's combo: two moves, one after the other
const COMBO = 4;
// the pairs a course can have. The sensor only sees the first thing; each one here can be cleared by a combo
const PAIRS = ['bar+spike', 'spike+bar', 'bug+spike', 'bug+gap', 'bar+bug', 'spike+bug', 'gap+bug'];
const partsOf = entry => entry.split('+'); // 'bar+spike' -> ['bar', 'spike']
const sensedOf = course => course.map(e => partsOf(e)[0]); // the things a course's sensors see
// four chapters, four levels each. Chapter 3 adds burnt pins (no wire will go in) and lets two wires share a pin.
// Chapter 4 adds pairs and the combo.
const CHAPTERS = [
  {
    name: 'Inputs and outputs',
    short: 'Inputs',
    from: 0,
    lesson: 'A sensor does nothing till it’s wired to a move.',
  },
  {
    name: 'Debugging',
    short: 'Debugging',
    from: 4,
    lesson: 'When it crashes, find the wire that did it. Fix just that one.',
  },
  {
    name: 'One move, many jobs',
    short: 'Sharing',
    from: 8,
    lesson: 'Pins burn out. Then one move may have to do two jobs.',
  },
  {
    name: 'Moves in a row',
    short: 'Combos',
    from: 12,
    lesson: 'Some things need two moves. Combo does both, in the order you write.',
  },
];
/* the sixteen levels. Each is { name, course, wire, hint, learn } and, where it needs them:
     course  three entries, each a thing ('spike') or a pair ('bar+spike')
     wire    the broken wiring it ships with: for each sensor, the pin its wire is in (-1: loose; 4: Combo)
     pins    which move each pin really does, when the labels lie (default [0, 1, 2, 3])
     blind   the pins' labels are burnt off until a test shows them
     dead    burnt pins: no wire goes in, and a combo step on that move does nothing
     share   two wires may share a pin
     combo   the level has the Combo pin, and this is the combo it ships with: [first move, second move]
   docs/LEVELS.md has every level with its answer. */
const LEVELS = [
  {
    name: 'Plug it in',
    course: ['spike', 'spike', 'spike'],
    wire: [-1, 1, 2, 3],
    hint: 'Spike isn’t plugged in. Drag it onto Hop.',
    learn: 'A wire is a rule. Spike into Hop means: when it sees a spike, it hops.',
  },
  {
    name: 'Duck',
    course: ['bar', 'spike', 'bar'],
    wire: [0, -1, 2, 3],
    hint: 'Bar’s unplugged. Bars hang low, so it has to duck.',
    learn: 'Each thing gets its own rule.',
  },
  {
    name: 'Crossed wires',
    course: ['spike', 'bar', 'spike'],
    wire: [1, 0, 2, 3],
    hint: 'Two wires are swapped. Run a test to see which.',
    learn: 'The crash showed you the wrong wire.',
  },
  {
    name: 'Mind the gap',
    course: ['spike', 'gap', 'bar'],
    wire: [2, 1, -1, 3],
    hint: 'Gaps need Leap, but Spike is in it.',
    learn: 'One fix can break another. Test after each change.',
  },
  {
    name: 'Bug hunt',
    course: ['bug', 'spike', 'bug'],
    wire: [3, 1, 2, 0],
    hint: 'Bugs jump at you. Only Zap stops them.',
    learn: 'Two moves beat spikes. Only one beats bugs.',
  },
  {
    name: 'Scrambled',
    course: ['bar', 'bug', 'gap'],
    wire: [3, 2, 0, 1],
    hint: 'Every wire is wrong. You know what each one needs.',
    learn: 'Fix what you’re sure of first, then test the rest.',
  },
  {
    name: 'Blind pins',
    course: ['bar', 'gap', 'spike'],
    pins: [2, 3, 0, 1],
    blind: true,
    wire: [0, 1, 2, 3],
    hint: 'The labels burnt off. Run a test and watch each pin.',
    learn: 'Can’t see how it works? Run it and watch.',
  },
  {
    name: 'No mistakes',
    course: ['gap', 'bug', 'bar'],
    pins: [3, 0, 1, 2],
    blind: true,
    wire: [-1, 3, 0, -1],
    hint: 'No labels and two loose wires. Try to do it in two tests.',
    learn: 'Watch each test closely and you need fewer.',
  },
  {
    name: 'Burnt pin',
    course: ['spike', 'gap', 'spike'],
    dead: [0],
    share: true,
    wire: [-1, 1, 2, 3],
    hint: 'Hop is burnt out. Find another move for spikes. Wires can share a pin now.',
    learn: 'No Hop? Leap works too.',
  },
  {
    name: 'Two jobs',
    course: ['spike', 'bug', 'gap'],
    dead: [0],
    share: true,
    wire: [1, -1, 3, 2],
    hint: 'No Hop again. Three wires are wrong. One pin does two jobs.',
    learn: 'Leap took spikes and gaps. One move did two jobs.',
  },
  {
    name: 'Blind and burnt',
    course: ['gap', 'spike', 'bar'],
    pins: [1, 2, 3, 0],
    dead: [3],
    blind: true,
    share: true,
    wire: [0, 2, 1, -1],
    hint: 'No labels and a burnt pin. Wires can share.',
    learn: 'One test can answer two questions.',
  },
  {
    name: 'Final test',
    course: ['bug', 'gap', 'bar'],
    pins: [2, 0, 3, 1],
    dead: [1],
    blind: true,
    share: true,
    wire: [2, 0, -1, -1],
    hint: 'All of it at once. Use as few tests as you can.',
    learn: 'One good test can show everything that’s wrong.',
  },
  // combo levels: combo is the function as the level ships it, as move numbers (0 hop, 1 duck, 2 leap, 3 zap)
  {
    name: 'Two in a row',
    course: ['bar', 'bar+spike', 'spike'],
    combo: [1, 0],
    share: true,
    wire: [0, 1, 2, 3],
    hint: 'A spike comes right after the second bar. Duck can’t clear both. Combo can duck, then hop.',
    learn: 'One wire, two moves. Combo is a function, and the bar called it.',
  },
  {
    name: 'Write it',
    course: ['spike+bar', 'bug', 'spike+bar'],
    combo: [1, 0],
    share: true,
    wire: [4, 1, 2, 3],
    hint: 'Spike first, then a bar. Combo does its moves in order. Tap a move to change it.',
    learn: 'The same two moves in the wrong order crash.',
  },
  {
    name: 'Shared pin',
    course: ['bug+spike', 'gap', 'spike'],
    combo: [3, 0],
    dead: [0],
    share: true,
    wire: [-1, 1, 2, 4],
    hint: 'Hop is burnt out, but Combo still uses it. Leap clears spikes too.',
    learn: 'Fix a function once, and every wire that uses it is fixed.',
  },
  {
    name: 'Last run',
    course: ['gap', 'bar+spike', 'bug'],
    pins: [3, 2, 1, 0],
    dead: [3],
    blind: true,
    combo: [1, 0],
    share: true,
    wire: [-1, 4, 2, 1],
    hint: 'No labels, a burnt pin and a combo. Watch the first test, then fix it all.',
    learn: 'That was the last one. It runs clean now.',
  },
];
const NLV = LEVELS.length;
// the chapter level L is in (0 to 3)
const chapterOf = L => {
  let c = 0;
  CHAPTERS.forEach((ch, k) => {
    if (L >= ch.from) c = k;
  });
  return c;
};
const parOf = L => (LEVELS[L].blind ? 2 : 1); // the fewest tests a perfect player needs
// the hint caps a level at two stars once you have seen its answer (hintCap in 21-hint.js)
const starsFor = (L, n) => Math.min(hintCap(L), n <= parOf(L) ? 3 : n <= parOf(L) + 2 ? 2 : 1);
const comboOf = L => (LEVELS[L].combo ? LEVELS[L].combo.slice() : null); // the combo a level ships with
// the player's game, saved as it changes: the level on (cur), its wiring and combo as they are now, and for every
// level whether it is done, its tests, its stars and the pins a test has shown (known). flag: what the last failed
// test pointed at ({ L, si: the sensor, type, mv, n, why, combo, step }). sel: the wire picked up by keys or a tap. seenTut: How to play has been seen.
// seen: the Chapter and Ending screens already shown
const game = {
  cur: 0,
  wire: LEVELS[0].wire.slice(),
  combo: null, // the current level's combo, as the player has written it (null on levels without one)
  done: [],
  tests: [],
  stars: [],
  known: [],
  flag: null,
  sel: -1,
  seenTut: false,
  guide: {},
  testsAll: 0,
  trainNext: false,
};
// writes the game to local storage (it may be refused, in a private window: then it just isn't kept)
const SAVE = 'rewire.save.2';
// How to play's version. A save that saw an older one (before the hint step) gets the new one once
const TUT_V = 2;
function save() {
  try {
    localStorage.setItem(
      SAVE,
      JSON.stringify({
        cur: game.cur,
        wire: game.wire,
        combo: game.combo,
        nlv: NLV,
        done: game.done,
        tests: game.tests,
        stars: game.stars,
        known: game.known,
        flag: game.flag,
        seenTut: game.seenTut,
        tutV: TUT_V,
        guide: game.guide,
        testsAll: game.testsAll,
        labRuns: game.labRuns || 0,
        trained: !!game.trained,
        lab: game.labSave || null,
        seen: game.seen || {},
      })
    );
  } catch (e) {}
}
// whether w could be level L's wiring (a save is not trusted), and whether c could be a combo
const validWire = (w, L) =>
  Array.isArray(w) &&
  w.length === 4 &&
  w.every(
    v =>
      Number.isInteger(v) && v >= -1 && v < (LEVELS[L].combo ? 5 : 4) && !(v >= 0 && (LEVELS[L].dead || []).includes(v))
  ) &&
  (LEVELS[L].share || w.filter(v => v >= 0).length === new Set(w.filter(v => v >= 0)).size);
const validCombo = c => Array.isArray(c) && c.length === 2 && c.every(v => Number.isInteger(v) && v >= 0 && v < 4);
// loads the save, keeping only what makes sense for the levels there are now
(function load() {
  try {
    const o = JSON.parse(localStorage.getItem(SAVE) || 'null');
    if (!o) return;
    if (Number.isInteger(o.cur) && o.cur >= 0 && o.cur < NLV) game.cur = o.cur;
    game.wire = validWire(o.wire, game.cur) ? o.wire : LEVELS[game.cur].wire.slice();
    game.combo = LEVELS[game.cur].combo ? (validCombo(o.combo) ? o.combo : comboOf(game.cur)) : null;
    for (const k of ['done', 'tests', 'stars', 'known']) if (Array.isArray(o[k])) game[k] = o[k].slice(0, NLV);
    // a save from before there were this many levels, that had fixed its last one: on to the first new level
    const had = Number.isInteger(o.nlv) ? o.nlv : 12;
    if (had < NLV && game.cur === had - 1 && game.done[game.cur]) {
      game.cur = had;
      game.wire = LEVELS[had].wire.slice();
      game.combo = comboOf(had);
      o.flag = null;
    }
    if (o.flag && o.flag.L === game.cur) game.flag = o.flag;
    game.seenTut = !!o.seenTut && o.tutV === TUT_V;
    if (o.guide && typeof o.guide === 'object') game.guide = o.guide;
    game.testsAll = +o.testsAll || 0;
    game.labRuns = +o.labRuns || 0;
    game.trained = !!o.trained;
    game.labSaved = o.lab || null;
    if (o.seen && typeof o.seen === 'object') game.seen = o.seen;
    game.labSave = game.labSaved;
  } catch (e) {}
})();
// about a level (the one being played when L is left out): lvl its data, pinMove the move pin j really does (COMBO
// for the Combo pin), pinDead whether pin j is burnt, hasCombo whether it has the Combo pin
const lvl = L => LEVELS[L === undefined ? game.cur : L];
const pinMove = (j, L) => (j === COMBO ? COMBO : (lvl(L).pins || [0, 1, 2, 3])[j]);
const pinDead = (j, L) => (lvl(L).dead || []).includes(j);
const hasCombo = L => !!lvl(L).combo;
// a move whose pin is burnt out: wired or called from a combo, it does nothing
const moveDead = (m, L) => (lvl(L).dead || []).some(j => pinMove(j, L) === m);
// whether level L can be played, how many are fixed, whether sensor i's wire is plugged in, and whether pin j's
// label is showing (a blind level hides it until a test shows what it does)
const unlocked = L => L === 0 || !!game.done[L] || !!game.done[L - 1];
const doneCount = () => LEVELS.filter((_, i) => game.done[i]).length;
const wireOn = i => game.wire[i] >= 0;
const knownPin = (j, L) => {
  L = L === undefined ? game.cur : L;
  return j === COMBO || !lvl(L).blind || (game.known[L] || []).includes(j);
};
// a level started from the map: the broken wiring it ships with, and a fresh count of tests
function startLevel(L) {
  game.cur = clamp(L, 0, NLV - 1);
  game.wire = LEVELS[game.cur].wire.slice();
  game.combo = comboOf(game.cur);
  game.tests[game.cur] = 0;
  game.flag = null;
  game.sel = -1;
  save();
}
// Start over (11-page-settings.js): back to a new game, saved
function resetGame() {
  Object.assign(game, {
    cur: 0,
    wire: LEVELS[0].wire.slice(),
    combo: null,
    done: [],
    tests: [],
    stars: [],
    known: [],
    flag: null,
    sel: -1,
    seenTut: false,
    guide: {},
    testsAll: 0,
    trainNext: false,
    seen: {},
    labRuns: 0,
    trained: false,
    labSave: null,
    labSaved: null,
  });
  testRun = null;
  save();
}
// the rule each thing needs, said the way the test page says it
const RULE = {
  spike: 'Spikes need Hop or Leap.',
  bar: 'Bars need Duck.',
  gap: 'Gaps need Leap.',
  bug: 'Bugs need Zap.',
};
// the move each thing calls for first, and the rule for a pair said the same way: "A bar then a spike needs Duck,
// then Hop." (a single thing gets its own rule)
const MAIN = { spike: 'hop', bar: 'duck', gap: 'leap', bug: 'zap' };
const pairRule = entry => {
  const [a, b] = partsOf(entry);
  return b ? `A ${a} then a ${b} needs ${cap(MAIN[a])}, then ${cap(MAIN[b])}.` : RULE[a];
};
