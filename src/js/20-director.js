'use strict';

/* ============================================================ director
   Runs page changes. startTr draws both pages into off-screen buffers and hands them to a transition; runTr plays it
   each frame; finishTr makes the new page live. go() and fwd() pick which transition fits the move (see pick()),
   and queue a second change if one is already playing. The five pages are numbered 0 to 4 (home, mind, test, levels,
   settings); curN, the page showing, is that number plus 4, and pageOf() turns any page id back into 0 to 4. */
// TR: the page change playing (null for none), lastTr its name. queued: a change asked for while one was playing.
// loaded: the opening has played. busy: a page change is playing, so the page takes no input. lastInput: when the
// player last did anything (the robot knocks on the glass after a while)
let TR = null,
  lastTr = '',
  queued = null,
  curN = 3,
  loaded = false,
  busy = true,
  lastInput = 0;
// a Set of the part names in list a (an empty one for none)
const asSet = a => new Set(a || []);
// Hooks for the transition bench (26-bench.js, only in the bench build): it can hold a run still at time tp, play the whole
// game slower, and hear when a run ends and when a frame is done. In the game itself these stay as they are and cost nothing.
const TRH = { paused: false, tp: 0, speed: 1, end: null, tick: null, frame: null };
// starts page change tr from page id nA to nB: draws both pages, runs its setup, and plays it from the next frame.
// extra goes to the run (extra.org: where the click was)
function startTr(tr, nA, nB, extra) {
  busy = true;
  // the HTML on top goes quiet at once, in this same frame, before the next page's chrome is set
  dockEl.classList.add('busy');
  document.body.classList.add('tr');
  parW = 0;
  const A = { n: nA, buf: bufA, bg: world(nA).bg },
    B = { n: nB, buf: bufB, bg: world(nB).bg };
  const run = { tr, t0: clock, A, B, extra: extra || {}, fired: new Set() };
  if (pageOf(nB) === 2 && pageOf(nA) !== 4 && tr !== BOOT) newTestRun(false);
  // back from Settings, the run starts again from the beginning (before the way back reads where the robot is)
  if (pageOf(nB) === 2 && pageOf(nA) === 4) runFromStart(testRun);
  // leaving the Test while the robot is rewinding as wire: it is back on its spot at once, so the way out has a robot
  if (pageOf(nA) === 2 && testRun && testRun.back && pt < testRun.back.t1) runFromStart(testRun);
  wdrag = null;
  renderTo(bufA, nA, { hide: asSet(resolve(tr.hideA, 0, null)) });
  run.st = tr.setup ? tr.setup(A, B, run) : {};
  if (typeof tr.hideA === 'function') renderTo(bufA, nA, { hide: asSet(resolve(tr.hideA, 0, run.st)) });
  run.cues = [...(tr.cues || []), ...((run.st && run.st.cues) || [])].sort((a, b) => a[0] - b[0]);
  run.ci = 0;
  renderTo(bufB, nB, { hide: asSet(resolve(tr.hideB, 0, run.st)) });
  TR = run;
  lastTr = tr.name;
  if (nB >= 4) {
    setNav(pageOf(nB));
    setChrome(world(nB).chrome || '#FFFFFF', ((run.st && run.st.dur) || tr.dur) * 0.5 * (tr.slow || 1));
  }
}
// once a frame while a page change plays: its events and sounds, both pages drawn again where needed, then its frame
function runTr() {
  const run = TR,
    tr = run.tr,
    k = tr.slow || 1,
    s = run.st,
    D = (s && s.dur) || tr.dur;
  if (TRH.paused) run.t0 = clock - TRH.tp * k; // held still on the bench: the page around it keeps living, the run doesn't move
  // cut short (skipTr): the rest plays out in FF_T seconds. It carries on from the speed it was going, picks up, and
  // eases into its last frame (a curve with that slope at the start and none at the end)
  let t = Math.min(D, (clock - run.t0) / k);
  const ff = run.ff;
  if (ff) {
    const u = sat((clock - ff.c0) / FF_T),
      v0 = Math.min(1, FF_T / k / Math.max(1e-3, D - ff.t));
    t = lerp(ff.t, D, v0 * u + (3 - 2 * v0) * u * u + (v0 - 2) * u * u * u);
  }
  run.t = t;
  for (const [at, fn] of tr.events || [])
    if (t >= at && !run.fired.has(at)) {
      run.fired.add(at);
      fn();
    }
  {
    const la = 0.05 / k;
    while (run.ci < run.cues.length && run.cues[run.ci][0] <= t + la) {
      const c = run.cues[run.ci++];
      if (t - c[0] < 0.2) sfx(c[1], Object.assign({}, c[2], { dt: Math.max(0, (c[0] - t) * k) }));
    }
  }
  if (tr.kickAt !== null && !run.fired.has('kick')) {
    const ka = s && s.kickAt !== undefined ? s.kickAt : tr.kickAt === undefined ? D - 0.3 : tr.kickAt;
    if (t >= ka) {
      run.fired.add('kick');
      kickT[world(run.B.n).name] = hc - (t - ka) * k;
    }
  }
  // the opening hands over to the page as it lands: the links come in while it plays out
  if (s && s.handAt !== undefined && t >= s.handAt && !run.fired.has('hand')) {
    run.fired.add('hand');
    document.body.classList.add('settle');
    document.body.classList.remove('tr');
  }
  const need = v => (v === undefined ? true : typeof v === 'function' ? v(t) : v);
  if (need(tr.needA) || world(run.A.n).live)
    renderTo(bufA, run.A.n, { hide: asSet(resolve(tr.hideA, t, s)), params: tr.paramsA ? tr.paramsA(t, s) : null });
  if (!tr.drawsB && (need(tr.needB) || world(run.B.n).live))
    renderTo(bufB, run.B.n, {
      hide: asSet(resolve(tr.hideB, t, s)),
      params: tr.paramsB ? tr.paramsB(t, s) : null,
      intro: tr.introB ? k => tr.introB(k, t, s) : null,
    });
  ctx = mainCtx;
  ctx.globalAlpha = 1;
  tr.draw(t, run.A, run.B, s, run);
  if (!TRH.paused && (ff ? clock - ff.c0 >= FF_T : clock - run.t0 >= D * k)) finishTr();
}
// how long a page change cut short takes to play out the rest
const FF_T = 0.32;
// a click or a key while a page change that can be cut short is playing (the opening, tr.skip): it hurries to its end
// and its sounds stop. Not on the bench, which plays runs on purpose. Gives back whether it did
function skipTr() {
  const run = TR;
  if (!run || !run.tr.skip || run.ff || TRH.paused || run.extra.bench || run.t === undefined) return false;
  run.ff = { c0: clock, t: run.t };
  run.ci = run.cues.length;
  run.tr.skip(run.st, clock + FF_T);
  return true;
}
// the playing page change has reached the moment it hands the screen to its page (s.handAt), so the page's HTML on
// top may come in while it lands
const trHanding = () => !!TR && !!TR.st && TR.st.handAt !== undefined && TR.t >= TR.st.handAt;
// the page change is over: the new page is live, and a Chapter or Ending screen or a queued change follows
function finishTr() {
  const run = TR;
  curN = run.B.n;
  postIn = run.tr.postIn ? { n: curN, t: clock, keys: run.tr.postIn } : null;
  TR = null;
  busy = false;
  loaded = true;
  if (pageOf(curN) !== 0) {
    // the title robot stays as it was left (stood still, if Start stopped it) until the title comes back
    HM.drag = null;
    HM.sel = -1;
  } else {
    if (HM.it < 0) homeIntroStart();
    // back on the title after Start (or Settings) stopped it: it sets off again from standing, easing into its run
    if ((HM.stop >= 0 || HM.away >= 0) && HM.it > 0) {
      HM.resumeT = clock;
      HM.run0 = clock;
    }
    HM.stop = -1;
    HM.away = -1;
    if (HM.run0 < 0) HM.run0 = clock;
  }
  lastInput = Math.max(lastInput, clock);
  // the links and the dock take no clicks for a moment after landing, so a double click can't carry on to them
  document.body.classList.add('settle');
  clearTimeout(finishTr.st);
  finishTr.st = setTimeout(() => document.body.classList.remove('settle'), 350);
  autoRooms();
  dockBgQ = null;
  document.body.style.setProperty('--bg', dockBg(curN));
  dockHTMLNow = '';
  if (queued) {
    const q = queued;
    queued = null;
    tw({ delay: 0.15, d: 0 }).then(q);
  }
  if (TRH.end) TRH.end(run);
}
// the page the main button goes on to from each page: Home to the Mind, the Mind to the Test, the Test to Levels,
// Levels to the Mind
const NEXT = [1, 2, 3, 1];
// Which transition goes from page jA to page j. Into the mind (from Home or Levels) dives into the robot's eye, and
// back out is a move of its own. Mind to Test drops the robot through the floor; Test back to Mind rewinds that drop.
// A clean run leaps up out of the test onto the Levels page. Each page has its own way into Settings, built from its
// own parts, and its own way back out (18-transition-settings.js). Between Home and Levels the name itself changes,
// letter by letter (19-transition-anagram.js). From the Test straight home (the H key) the robot clocks out and jumps
// home itself (19-transition-home.js). Anything else (Home or Levels straight to the Test) is the dash: the robot
// sprints across a start line into the course (19-transition-others.js). With reduced motion on, every change is a
// quick fade.
function pick(jA, j) {
  if (RM) return WIPE;
  if (j === 4) return SET_INS[jA];
  if (jA === 4) return SET_OUTS[j];
  if (j === 1 && (jA === 0 || jA === 3)) return DIVE;
  if (jA === 1 && (j === 0 || j === 3)) return DIVE_OUT;
  if (jA === 1 && j === 2) return BOOT;
  if (jA === 2 && j === 3) return LEAP;
  if (jA === 2 && j === 1) return RISE;
  if ((jA === 3 && j === 0) || (jA === 0 && j === 3)) return ANAGRAM;
  if (jA === 2 && j === 0) return HOMEWARD;
  return DASH;
}
// goes to page j (0 to 4) with the page change that fits; org: where the click was, in CSS pixels, for the changes
// that start from it. If a change is already playing it goes once that one is over. Gives back whether it started
function go(j, org) {
  if (!loaded) return false;
  if (busy) {
    queued = () => go(j, org);
    return false;
  }
  const jA = pageOf(curN);
  if (j === jA) return false;
  startTr(pick(jA, j), curN, 4 + j, { org });
  return true;
}
let retP = 0; // the page Settings goes back to
// forward, the main button on every page: Home and Levels go into the mind (Levels starts the level fresh), the mind
// runs the test, and the test goes on to Levels once it is clean or back into the mind to fix it. org as for go
const fwd = org => {
  const j = pageOf(curN);
  if (j === 4) return go(retP);
  if (j === 2) {
    const R = TR_();
    if (R.verdict === 'pass') {
      if (busy) return false;
      passLevel();
      hintPassed(R.L); // the hint: a passed level's next try can earn three stars again
      return go(3, org);
    }
    if (R.verdict === 'fail') return go(1, org);
    st.knockT = clock;
    return false;
  }
  if (j === 3 && !busy) startLevel(game.cur);
  return go(NEXT[j], org);
};
// the corner icon: into settings from wherever you are, and back out to the same page
function openSet() {
  if (!loaded) return false;
  if (busy) return false;
  const j = pageOf(curN);
  if (j === 4) return go(retP);
  retP = j;
  return go(4);
}
