'use strict';

/* ============================================================ How to play
   Six tiny challenges on a little stage. You do each one; nobody does it for you:
     Sense  a spike rolls up to the robot: tap its sensor
     Wire   plug the spike's wire into Hop
     Run    press Run, and it clears the spike
     Fix    it falls in a gap: find the wire that did it, fix it, run it again
     Ask    the hint's tab on the side of the stage asks "Hint?": click it, and its eye flies out to the plug's tip
            and the pin it goes in, then comes home
     Go     a little course of your own: plug in the rest and run it
   A step moves on by itself once it is done. There is no Next and no wall of words: one short line says what to do,
   or what the wiring you just made means, and the stage answers every move. Skip (or Esc) leaves at any moment. The
   hint (21-hint.js) is here on every step: stall, or crash, and its tab slides out. Ask is where you meet it.
   How to play is four files: this one has the words, the HTML around the stage, opening, moving on and closing, and
   what the hint asks of it; 24-how-steps.js works out what the stage shows; 24-how-play-along.js is your hands on
   it; and 24-how-draw.js lays it out and draws it. Everything on the stage runs on the game clock, so the tests can
   step through it. */

// each step's line (what to do), and what it says once it is done
const HOW_STEPS = [
  { tab: 'Sense', say: 'Tap the spike sensor', done: 'It sees the spike.' },
  { tab: 'Wire', say: 'Plug Spike into Hop', done: 'Now when it sees a spike, it hops.' },
  { tab: 'Run', say: 'Press Run', done: 'It saw the spike and hopped.' },
  { tab: 'Fix', say: 'Watch it run', done: 'Now it leaps over gaps.' },
  { tab: 'Ask', say: 'Stuck? Click the eye', done: 'Ask it when you’re stuck.' },
  { tab: 'Go', say: 'Plug in Bar and Bug', done: 'It got past all three.' },
];
// the steps that need a name: Ask, where you meet the hint, and Go, the last
const HOW_ASK = 4,
  HOW_GO = 5;
// the keys for each step, shown once you press a key
const HOW_KEYS = [
  '<kbd>1</kbd> taps Spike',
  '<kbd>1</kbd> picks the wire, <kbd>1</kbd> puts it in Hop',
  '<kbd>Enter</kbd> runs',
  '<kbd>1</kbd>–<kbd>4</kbd> picks a wire, then a pin · <kbd>0</kbd> pulls it out · <kbd>Enter</kbd> runs',
  '<kbd>E</kbd> asks for a hint',
  '<kbd>1</kbd>–<kbd>4</kbd> picks a wire, then a pin · <kbd>0</kbd> pulls it out · <kbd>Enter</kbd> runs',
];
const HOW_N = HOW_STEPS.length,
  HOW_MOVE = 0.85, // seconds the stage's parts take to move to the next step's places
  HOW_HOLD = 1.5, // seconds a done step stays, to enjoy it, before the next comes in
  HOW_STALL = 6; // seconds without getting anywhere before the hint offers
// How to play's state: whether it is open, the step showing and the move to it, when each step started, whether it
// is done, the line showing, and its canvas (cv)
const how = {
  on: false,
  k: 0, // the step showing
  from: 0, // the step it is moving away from
  kT: -9, // when the move between them started
  sT: Array(HOW_N).fill(0), // when each step started
  doneT: -1, // when the step showing was done (-1: not yet)
  progT: 0, // when you last got anywhere (for the hint)
  start: false, // opened by Start: closing it starts the level
  say: '',
  prevWire: [-1, -1, -1, -1], // the wiring of the step it is moving away from
  cv: null,
  runs: {},
  tips: [null, null, null, null], // where each plug's tip is drawn on the stage (for the hint)
};

/* ------------------------------------------------------------ the HTML around the stage */
const howQ = s => howEl.querySelector(s);
function howShell() {
  return `<div class="hw-top">
    <ol class="hw-pips" aria-hidden="true">${HOW_STEPS.map(() => '<li></li>').join('')}</ol>
    <button class="hw-x" data-hgo="skip" aria-keyshortcuts="Escape"><span>Skip</span></button>
  </div>
  <h2 class="hw-say" aria-live="polite" tabindex="-1"></h2>
  <div class="hw-main">
    <figure class="hw-fig">
      <canvas aria-hidden="true"></canvas>
      <button class="hw-run" data-hgo="run" aria-keyshortcuts="Enter" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10-6.5z"/></svg><span>Run</span></button>
    </figure>
  </div>
  <div class="hw-foot">
    <button class="hw-go" data-hgo="go" hidden></button>
    <p class="hw-keys"></p>
  </div>`;
}
const howCanAnim = () => !RM && typeof Element !== 'undefined' && Element.prototype.animate;
// what wire i does now, in words: "Now when it sees a bar, it ducks." (or that it does nothing, pulled out)
const howMeans = i =>
  play.wire[i] >= 0
    ? `Now when it sees a ${SENS[i]}, it ${HINT_VERB[play.wire[i]]}s.`
    : `Now it does nothing at ${SENS[i]}s.`;
// what the robot did at the thing it crashed on, and what to do about it: "It ducked at the gap. Move Gap’s plug."
// ("It ran into the bar. Plug Bar in." with no wire for it). again: it crashed the same way before
function howCrashSay(r, again) {
  const q = withRun(r.R, P => P.slots.find(z => !z.ok));
  if (!q) return 'It crashed. Move a plug.';
  const j = play.wire[q.si],
    name = cap(SENS[q.si]);
  if (j < 0) return `${again ? 'Still running' : 'It ran'} into the ${q.type}. Plug ${name} in.`;
  const did = again
    ? `Still ${['hopping', 'ducking', 'leaping', 'zapping'][j]}`
    : `It ${['hopped', 'ducked', 'leapt', 'zapped'][j]}`;
  return `${did} at the ${q.type}. Move ${name}’s plug.`;
}
// the line for the step as things stand: what to do, what the wiring you just made means, what went wrong, or that
// it is done
function howSayNow() {
  const k = how.k,
    r = play.run && play.run.k === k ? play.run : null;
  if (how.doneT >= 0) return { t: HOW_STEPS[k].done, ok: true };
  // Wire: the wrong pin, and why
  if (k === 1 && play.nope && clock - play.nope.t0 < 1.8)
    return { t: `${['Hopping', 'Ducking', 'Leaping', 'Zapping'][play.nope.j]} won’t clear a spike.` };
  if (k >= 2 && (playRunning() || play.queue)) return { t: 'Watch it run' };
  if (k === HOW_ASK && HINT.act && HINT.act.k === 'how') return { t: 'Watch where it goes' };
  if (k === 3 || k === HOW_GO) {
    if (play.last >= 0) return { t: howMeans(play.last) };
    if (r && r.crashed) return { t: howCrashSay(r, play.runs > 1) };
  }
  return { t: HOW_STEPS[k].say };
}
// puts the line up: the old words roll up out of their windows and the new ones roll up into place, one after another,
// like a row of reels. A done line has a check in front of it
function howSetSay() {
  const S = howSayNow(),
    key = S.t + (S.ok ? '!' : '');
  if (key === how.say) return;
  how.say = key;
  const el = howQ('.hw-say');
  if (!el) return;
  const words = S.t
    .split(' ')
    .map(w => `<span class="w"><span>${w}</span></span>`)
    .join(' ');
  el.classList.toggle('ok', !!S.ok);
  el.innerHTML = (S.ok ? `<span class="w mk"><span>${markSvg(true)}</span></span> ` : '') + words;
  howFitSay(el);
  if (!howCanAnim()) return;
  el.querySelectorAll('.w > span').forEach((w, i) =>
    w.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], {
      duration: 520,
      delay: i * 55,
      easing: 'cubic-bezier(.2,1.3,.4,1)',
      fill: 'backwards',
    })
  );
}
// a long line shrinks until it fits on one line, so the stage under it never moves
function howFitSay(el) {
  el.style.setProperty('--fit', '1');
  const w = el.scrollWidth,
    c = el.clientWidth;
  if (w > c + 1) el.style.setProperty('--fit', Math.max(0.5, (c / w) * 0.98).toFixed(3));
}
addEventListener('resize', () => how.on && howFitSay(howQ('.hw-say')));
// the pips: the steps done, and a longer one for the step you are on
function howPips() {
  howEl.querySelectorAll('.hw-pips li').forEach((li, i) => {
    li.classList.toggle('done', i < how.k || (i === how.k && how.doneT >= 0));
    li.classList.toggle('now', i === how.k);
  });
  const t = howQ('.hw-pips');
  if (t) t.parentElement.setAttribute('aria-label', `Step ${how.k + 1} of ${HOW_N}: ${HOW_STEPS[how.k].tab}`);
}
// the keys line for the step showing
function howKeysLine() {
  const el = howQ('.hw-keys');
  if (el) el.innerHTML = HOW_KEYS[how.k];
}
// the Run key sits in the course window's top right corner, where the stage says it is (right and top, so its own
// press can move it); it shows on the steps that run, while the robot is ready. The hint can ring it
function howPlaceRun() {
  const b = howQ('.hw-run'),
    L = how.Lnow,
    V = how.V;
  if (!b || !L || !V) return;
  const C = L.course,
    on =
      how.k >= 2 && how.k !== HOW_ASK && how.doneT < 0 && !playBusy() && !play.queue && clock - how.kT > HOW_MOVE * 0.6,
    a = HINT.act,
    ring = !!(a && a.k === 'how' && a.step === how.k && how.k >= 2 && howHintShow().run);
  b.style.fontSize = clamp(18 * V.s, 12, 16).toFixed(1) + 'px';
  b.style.right = ((V.w - C.x - C.w + 14) * V.s).toFixed(1) + 'px';
  b.style.top = ((C.y + 14) * V.s).toFixed(1) + 'px';
  if (b.classList.contains('on') !== on) {
    b.classList.toggle('on', on);
    b.tabIndex = on ? 0 : -1;
  }
  b.classList.toggle('ring', ring);
}

/* ------------------------------------------------------------ opening, moving on, closing */
// opens How to play at its first step; thenStart: closing it starts the level (it was opened by Start)
function showHow(thenStart) {
  // already up (it opened by itself) and now Start is pressed: finishing it starts the level
  if (how.on && thenStart) how.start = true;
  if (how.on || busy || rmBusy()) return;
  how.on = true;
  how.start = !!thenStart;
  how.k = how.from = 0;
  how.kT = clock - HOW_MOVE;
  how.sT = Array(HOW_N).fill(clock + 0.35);
  how.doneT = -1;
  how.progT = clock + 0.9;
  how.say = '';
  how.from0 = document.activeElement;
  play.wire = [-1, -1, -1, -1];
  play.run = play.back = null;
  playReset(0);
  howEl.innerHTML = howShell();
  how.cv = howQ('canvas');
  howEl.inert = false;
  howEl.classList.remove('out', 'kb');
  howEl.classList.add('on');
  document.body.classList.add('inroom');
  howPips();
  howKeysLine();
  // it comes in pulled down out of the title's Wiring panel (24-room-moves.js); the line rolls in once it is down
  rmPlay(howEl, 'how', 1);
  howSetSay();
  setTimeout(() => {
    const b = howQ('.hw-say');
    if (b && how.on) b.focus({ preventScroll: true });
  }, 80);
}
// moves to step k, from wherever the stage is now
function howGo(k) {
  k = clamp(k, 0, HOW_N - 1);
  if (!how.on || k === how.k) return;
  how.from = how.k;
  how.k = k;
  how.kT = clock;
  how.sT[k] = clock;
  how.doneT = -1;
  how.progT = clock + HOW_MOVE;
  playReset(k);
  howPips();
  howKeysLine();
  howSetSay();
  sfx('tick', { p: 1 + 0.08 * k, v: 0.4 });
  sfx('whoosh', { d: 0.3, v: 0.15 });
}
// the step showing is done: its line says so, and the next step comes in a moment later (the last one offers to go)
function howDone() {
  if (how.doneT >= 0) return;
  how.doneT = clock;
  how.progT = clock;
  howPips();
  howSetSay();
  if (how.k === HOW_GO) {
    const b = howQ('.hw-go');
    b.textContent = how.start ? `Play level ${game.cur + 1}` : 'Done';
    b.hidden = false;
    setTimeout(() => how.on && b.focus({ preventScroll: true }), 60);
    sfx('shimmer', { v: 0.5, dt: 0.2 });
  }
}
// closes How to play with its own way out, and starts the level if Start opened it
function closeHow() {
  if (!how.on) return;
  how.on = false;
  howEl.classList.add('out');
  howEl.inert = true;
  document.body.classList.remove('inroom');
  const f = how.from0;
  if (f && f.isConnected && f !== document.body && !howEl.contains(f)) f.focus({ preventScroll: true });
  else if (howEl.contains(document.activeElement)) document.activeElement.blur();
  // it counts as seen once it has been played to the end, or level 1 is fixed. Skipped before that, Start (or the
  // robot) brings it up again next time
  if ((how.k === HOW_N - 1 && how.doneT >= 0) || game.done[0]) game.seenTut = true;
  save();
  // opened by Start: once it has gone, the first level starts. Until then a page change is on its way
  const start = how.start && !busy;
  if (start) busy = true;
  const done = () => {
    howEl.classList.remove('on', 'out');
    howEl.innerHTML = '';
    howEl.inert = false;
    how.cv = null;
    if (!start) return;
    busy = false;
    if (pageOf(curN) === 0) fwd();
    else go(1);
  };
  if (!rmBack(done)) rmPlay(howEl, 'how', -1, done);
}
// a key while How to play is open: Esc leaves, digits wire (or tap), Enter and Space run (or finish)
function howKey(e) {
  if (!/^(Shift|Control|Alt|Meta|Tab)$/.test(e.key)) howEl.classList.add('kb');
  const onBtn = e.target && e.target.closest && e.target.closest('button');
  if (e.key === 'Escape') closeHow();
  else if (/^[0-4]$/.test(e.key)) howDigit(+e.key);
  else if (e.key === 'Enter' || e.key === ' ' || e.key === 'r' || e.key === 'R') {
    if (onBtn && e.key !== 'r' && e.key !== 'R') return;
    if (how.k === HOW_N - 1 && how.doneT >= 0) closeHow();
    else playRun();
  } else return;
  e.preventDefault();
}
howEl.addEventListener('click', e => {
  const b = e.target.closest('[data-hgo]');
  if (!b) return;
  const g = b.dataset.hgo;
  if (g === 'skip' || g === 'go') closeHow();
  else if (g === 'run') playRun();
  if (e.detail) b.blur();
});
// each frame it is up: the robot and the runs, the line, moving on once a step has been enjoyed, and the stage
function tickHow() {
  if (!how.on) return;
  playTick();
  // Ask is done once the eye has been out and is home again
  const a = HINT.act;
  if (how.k === HOW_ASK && how.doneT < 0 && a && a.k === 'how' && a.step === HOW_ASK && a.dockT >= 0) howDone();
  if (how.doneT >= 0 && how.k < HOW_N - 1 && clock - how.doneT > HOW_HOLD) howGo(how.k + 1);
  howSetSay();
  drawHow();
  howPlaceRun();
}

/* ------------------------------------------------------------ what the hint asks of How to play (21-hint.js) */
// whether the hint should offer now: you have got nowhere for a while, or it just crashed. Not while the stage is
// moving, you are holding a plug, or the robot is busy
function howHintOffer() {
  if (!how.on || how.doneT >= 0 || clock - how.kT < HOW_MOVE) return '';
  // Ask: the tab comes out on the stage's side and asks
  if (how.k === HOW_ASK) return 'intro';
  if (play.hold >= 0 || playBusy() || play.queue) return '';
  if (play.crashT > how.progT - 0.01 && clock - play.crashT > 1.1) return 'crash';
  return clock - how.progT > HOW_STALL ? 'stuck' : '';
}
// the first wire on this step's course that will not get its thing past: { i, j (the pin it needs) }, or null
function howWrong() {
  for (const type of HOW_COURSE[how.k]) {
    const i = SENS.indexOf(type),
      w = play.wire[i];
    if (w < 0 || !BEATS[type].includes(MOVES[w])) return { i, j: MOVES.indexOf(MAIN[type]), loose: w < 0 };
  }
  return null;
}
// the hint for the step showing, or its answer: { line (for the hint's label), say (for screen readers) }
function howHintFor(ans) {
  const k = how.k,
    w = howWrong(),
    plain = s => ({ line: s, say: hintPlain(s) });
  if (k === 0) return plain(ans ? `Tap the ${hintName(0)} tag` : `${hintName(0)} is the blue tag`);
  if (k === 2 || !w) return plain(ans ? 'Press Run or Enter' : k === 2 ? 'Press Run' : 'Looks right. Run it');
  if (ans) return { line: `${hintName(w.i)}${HINT_TO}${MOVE_N[w.j]}`, say: `${SENS_N[w.i]} to ${MOVE_N[w.j]}` };
  if (k === 1) return plain(`Grab the ${hintName(0)} plug`);
  if (k === HOW_ASK) return plain(`${hintName(w.i)} goes in ${MOVE_N[w.j]}`);
  // the levels' own words (21-hint.js): where a loose wire goes, or what the pin it is in can't do
  if (w.loose) return plain(`Plug ${hintName(w.i)} into ${MOVE_N[w.j]}`);
  return plain(`${MOVE_N[play.wire[w.i]]} can’t ${HINT_DO[SENS[w.i]]} a ${hintThing(w.i)}`);
}
// what the hint is about on the step showing: it goes away once that changes (you moved the wire it meant)
const howHintKey = () => how.k + ':' + JSON.stringify(howWrong());
// what the hint shows on the stage for the step showing: what its eye circles (stage units: the tag, or the tip of the
// plug to move), and with the answer, the way from that plug to its pin, rings round a tag, or a ring round Run
function howHintShow() {
  const a = HINT.act;
  if (!how.on || !a || a.k !== 'how' || a.step !== how.k || how.doneT >= 0 || !how.Lnow) return {};
  const L = how.Lnow,
    k = how.k,
    w = howWrong(),
    ans = a.ans >= 0;
  if (k === 0) {
    const T = tagAt(L, 0);
    return ans ? { tag: 0 } : { lens: [T.xc, T.y, T.w * 0.62] };
  }
  if (k === 2 || !w) return ans ? { run: true } : { run: true, lens: null };
  if (ans) return { plug: w.i, pin: w.j };
  const p = howTip(w.i);
  return { lens: [p[0], p[1], 40] };
}
// the tip of wire i's plug on the stage, exactly where it is drawn (24-how-draw.js keeps it up to date)
const howTip = i => (how.tips && how.tips[i]) || [how.endsNow[i].x, how.endsNow[i].y];
// what the hint's eye aims at here, on screen (see hintAimNow in 21-hint-show.js): the tag to tap, Run, or the tip of
// the plug to move and the pin it goes in. a.offer: what it would show, without where it goes
function howHintAim(a) {
  const L = how.Lnow,
    V = how.V;
  if (!how.on || !L || !V || !how.cv) return null;
  const k = how.k,
    w = howWrong(),
    S = q => HOW_T.toScreen(q);
  if (k === 0) {
    const T = tagAt(L, 0);
    return { c: S([T.xc, T.y]), rx: (T.w * V.s) / 2 + 14, ry: (T.h * V.s) / 2 + 12 };
  }
  if (k === 2 || !w) {
    const b = hintBox(howQ('.hw-run.on'));
    if (!b) return { look: S([L.course.x + L.course.w / 2, L.course.y + L.course.h / 2]) };
    return { c: hintMid(b), rx: (b[2] - b[0]) / 2 + 14, ry: (b[3] - b[1]) / 2 + 12 };
  }
  const r = 11 * V.s + 13,
    q = pinAt(L, w.j);
  return { c: S(howTip(w.i)), rx: r, ry: r, to: a.offer ? null : S([q[0] - 12, q[1]]), inL: true, col: CABC[w.i] };
}
// what the hint must not cover here, on screen: what you press (Skip, Run, the button at the end, the tags, plugs and
// pins), and what it should rather not (the stage, the line)
function howHintKeep() {
  const hard = [],
    soft = [],
    box = el => {
      const b = el && el.getBoundingClientRect();
      return b && b.width > 0 && b.height > 0 ? [b.left, b.top, b.right, b.bottom] : null;
    };
  for (const s of ['.hw-x', '.hw-run.on', '.hw-go:not([hidden])']) {
    const b = box(howQ(s));
    if (b) hard.push(b);
  }
  for (const s of ['.hw-fig', '.hw-say']) {
    const b = box(howQ(s));
    if (b) soft.push(b);
  }
  const L = how.Lnow,
    V = how.V,
    c = how.cv && how.cv.getBoundingClientRect();
  if (L && V && c) {
    const S = (x, y, r) => [
      c.left + (x - r) * V.s,
      c.top + (y - r) * V.s,
      c.left + (x + r) * V.s,
      c.top + (y + r) * V.s,
    ];
    for (let i = 0; i < 4; i++) {
      const T = tagAt(L, i);
      hard.push([
        c.left + T.x0 * V.s,
        c.top + (T.y - T.h / 2) * V.s,
        c.left + T.x1 * V.s,
        c.top + (T.y + T.h / 2) * V.s,
      ]);
      if (how.endsNow && HOW_SHOW[how.k][i]) hard.push(S(how.endsNow[i].x, how.endsNow[i].y, GRAB_R));
    }
    if (L.chip.cs > 40) for (let j = 0; j < 4; j++) hard.push(S(pinAt(L, j)[0], pinAt(L, j)[1], DROP_R * 0.7));
    // the way its answer will draw from the plug to the pin (see howPath in 24-how-draw.js)
    const w = HINT.act && HINT.act.k === 'how' && how.k !== 0 && how.k !== 2 ? howWrong() : null;
    if (w) {
      const p = howTip(w.i),
        q = pinAt(L, w.j),
        m = [(p[0] + q[0]) / 2, Math.min(p[1], q[1]) - 60];
      for (let n = 0; n <= 10; n++) {
        const u = n / 10,
          v = 1 - u;
        hard.push(
          S(
            v * v * (p[0] + 14) + 2 * u * v * m[0] + u * u * (q[0] - 18),
            v * v * p[1] + 2 * u * v * m[1] + u * u * q[1],
            12
          )
        );
      }
    }
  }
  return { hard, soft };
}

// for the tests (window.demo.howT in the test build): what it shows, and where its parts are on screen
const HOW_T = {
  get state() {
    return {
      on: how.on,
      k: how.k,
      done: how.doneT >= 0,
      say: ((howQ('.hw-say') || {}).textContent || '').trim(),
      wire: play.wire.slice(),
      hold: play.hold,
      sel: play.sel,
      busy: playBusy() || play.queue,
      crashed: !!(play.run && play.run.k === how.k && play.run.crashed) && !play.queue && !play.back,
      clean: !!(play.run && play.run.k === how.k && play.run.clean),
      robot: how.botW && how.cv ? HOW_T.toScreen(how.botW) : null,
      run: !!howQ('.hw-run.on'),
      ringRun: !!howQ('.hw-run.ring'),
      go: (howQ('.hw-go:not([hidden])') || {}).textContent || '',
      show: howHintShow(),
    };
  },
  // a point on the stage, on screen
  toScreen(q) {
    const r = how.cv.getBoundingClientRect(),
      V = howView(r.width, r.height);
    return [r.left + q[0] * V.s, r.top + q[1] * V.s];
  },
  geo() {
    const L = how.Lnow,
      S = q => HOW_T.toScreen(q);
    return {
      tags: [0, 1, 2, 3].map(i => S([tagAt(L, i).xc, tagAt(L, i).y])),
      plugs: how.endsNow.map(e => S([e.x, e.y])),
      pins: [0, 1, 2, 3].map(j => S(pinAt(L, j))),
      spike: how.spikeW ? S(how.spikeW) : null,
    };
  },
};
