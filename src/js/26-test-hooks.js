'use strict';

/* ============================================================ test hooks
   window.demo lets the automated tests in tests/ drive the game: step time by hand (demo.step), jump to a page,
   set the wiring, play any transition (demo.run), and read the game state. Only the test build has this file;
   tools/build.mjs leaves it out of dist/rewire.html. */
// every robot drawn straight onto the screen, so tools/judge.mjs can check that no robot ever teleports or pops in:
// [x, y, size, alpha] in CSS pixels, collected until demo.bots() reads them
let botLog = null;
const drawBot0 = drawBot;
// eslint-disable-next-line no-func-assign
drawBot = function (x, yb, S, p) {
  if (botLog && ctx === mainCtx) {
    const m = ctx.getTransform(),
      bx = x + ((p && p.x) || 0),
      a = ctx.globalAlpha * (p && p.a !== undefined ? p.a : 1);
    if (a > 0.05)
      botLog.push([
        (m.a * bx + m.c * yb + m.e) / DPR,
        (m.b * bx + m.d * yb + m.f) / DPR,
        (S * Math.hypot(m.a, m.b)) / DPR,
        a,
      ]);
  }
  return drawBot0(x, yb, S, p);
};
// every transition by name, so a test can run any one of them
const ALL = {
  start: START,
  dive: DIVE,
  'dive-out': DIVE_OUT,
  boot: BOOT,
  leap: LEAP,
  'set-home': SET_INS[0],
  'set-mind': SET_INS[1],
  'set-test': SET_INS[2],
  'set-levels': SET_INS[3],
  'out-home': SET_OUTS[0],
  'out-mind': SET_OUTS[1],
  'out-test': SET_OUTS[2],
  'out-levels': SET_OUTS[3],
  anagram: ANAGRAM,
  dash: DASH,
  home: HOMEWARD,
  rise: RISE,
  wipe: WIPE,
};
window.demo = {
  geo: () => ({ K, W, H, Hd: H / K, MG: mindGeo(), TG: testGeo() }),
  game,
  get testRun() {
    return testRun;
  },
  plan,
  startLevel,
  passLevel,
  resetGame,
  dropWire,
  LEVELS,
  // the test runner's pose right now (height, turn, squash...), for checking motion
  pose() {
    const G = testGeo();
    return runnerPose(pt, G.x0, -G.x0);
  },
  // the runner's pose sampled over a stretch of page time, for checking motion is smooth: [t, kind, channels...]
  poseTrack(t0, t1, dt) {
    const G = testGeo(),
      out = [];
    for (let t = t0; t <= t1; t += dt) {
      const p = runnerPose(t, G.x0, -G.x0);
      out.push([
        t,
        p.kind,
        p.x,
        p.hy,
        p.rot,
        p.sx,
        p.sy,
        p.crouch,
        p.tuck || 0,
        p.duck || 0,
        p.feet[0][0],
        p.feet[0][1],
        p.feet[1][0],
        p.feet[1][1],
        p.look[0],
        p.look[1],
      ]);
    }
    return out;
  },
  // the course camera as last drawn: its zoom, and the point on the course in the middle of the screen (course units),
  // so a test can tell how fast it zooms and pans
  cam: () => lastCam && { z: lastCam.z, mid: lastCam.F[0] - lastCam.Fs[0] / lastCam.z },
  // how each thing on the course has come out so far, as the Test page shows it (thingFx): [{ type, k, a, w }]
  things() {
    const R = testRun,
      P = plan(),
      c = lapT(pt, P);
    return P.things.map((q, i) => Object.assign({ type: q.type }, thingFx(R, P, q, i, pt, c)));
  },
  // Run again on the Test page, and back to the start of the run (as coming back from Settings does)
  runAgain: () => runAgain(),
  // the wire on Run again's way back right now (rewindWire): its line, how thick, and its plug; null when there is none
  wire() {
    const G = testGeo();
    return rewindWire(testRun, pt, G.x0, -G.x0);
  },
  runFromStart: () => runFromStart(testRun),
  // what the robot's brain panel is showing right now: the step it is on, and (says) what its line reads
  brain() {
    const P = plan(),
      b = brainAt(P, lapT(pt, P), brainFrom(testRun, P));
    return {
      phase: b.phase,
      line: b.line,
      n: b.n,
      si: b.q ? b.q.si : -1,
      ok: b.q ? b.q.ok : null,
      sub: b.sub === undefined ? -1 : b.sub,
      says: brainSays(testRun, brainShow(testRun, P, b)),
    };
  },
  room: name => openRoom(name),
  // the room open over the page (a Chapter screen opens by itself after a move), and closing it at once
  get roomOn() {
    return roomOn;
  },
  closeRoom: () => closeRoom(),
  // a room or How to play on its way in or out: which, which way (1 in, -1 out), how far in, how long, going back
  get rm() {
    return rmv ? { name: rmv.name, dir: rmv.dir, t: rmTime(), dur: rmv.s.dur, back: !!rmv.rew } : null;
  },
  closeHow: () => closeHow(),
  // Start over: its state, and whether How to play is waiting to open by itself (a first visit)
  get startOver() {
    return { k: SO.k, held: SO.t0 >= 0, gone: SO.gone, word: setWord(SET_GO), first: FIRST.on };
  },
  // How to play: open it, move to a step, and read what it shows
  how: start => showHow(!!start),
  howGo: k => howGo(k),
  // How to play's state, and where its parts are on screen (24-how-to-play.js)
  howT: HOW_T,
  howState: () => HOW_T.state,
  runner() {
    const G = testGeo(),
      q = runnerPose(pt, G.x0, -G.x0);
    return toS(q.x / 1.0 - cur.cx / 0.84, G.gy - cur.cy / 0.84);
  },
  get names() {
    return Object.keys(ALL);
  },
  setWire(w) {
    game.wire = w.slice();
    save();
  },
  // forget the cached lap plan (after changing a level's course by hand)
  replan() {
    planC.key = '';
  },
  setCombo(c) {
    game.combo = c ? c.slice() : null;
    save();
  },
  // where a combo reel is on screen, in CSS pixels
  reelScreen(k) {
    const r = mindGeo().fn.reels[k];
    return toS(r[0] - cur.cx, r[1] - cur.cy);
  },
  // a fresh test run with the level and wiring as they are now, starting from this moment
  newRun() {
    newTestRun(false);
    testRun.base = pt;
    return { L: testRun.L, T: plan().T };
  },
  trackTest,
  plugScreen(i) {
    const G = mindGeo(),
      e = cablePts(G, clock, 0, 0)[i][3],
      x = wireOn(i) ? e[0] - 14 : e[0];
    return toS(x - cur.cx, e[1] - cur.cy);
  },
  pinScreen(j) {
    const p = mindGeo().pinL[j];
    return toS(p[0] - cur.cx, p[1] - cur.cy);
  },
  async step(s, n) {
    manual = true;
    n = n || 1;
    for (let i = 0; i < n; i++) {
      tick(s / n);
      if (i % 6 === 5) await new Promise(r => setTimeout(r, 0));
    }
  },
  // the robots drawn since the last call (see botLog above); bots(false) stops collecting
  bots(on) {
    const out = botLog || [];
    botLog = on === false ? null : [];
    return out;
  },
  homeState: () => HM,
  // where the title's Wiring panel is on screen, in CSS pixels
  homePanel: () => {
    const p = panelGeo(homeLay()).p;
    return { x: (p.x - cur.cx) * K + W / 2, y: (p.y - cur.cy) * K + H / 2, w: p.w * K, h: p.h * K };
  },
  homePlug: (i, j) => homePlug(i, j),
  // the title robot's pose, stepping the page dt at a time for secs: same channels as poseTrack
  homeTrack(secs, dt) {
    manual = true;
    const out = [];
    for (let t = 0; t <= secs; t += dt) {
      tick(dt);
      const P = homePose(homeLay()),
        lk = P.look || [0, 0];
      out.push(
        [
          t,
          HM.crash ? 'crash' : 'run',
          HM.x + P.x,
          P.lift,
          P.rot,
          P.sx,
          P.sy,
          P.crouch,
          P.tuck || 0,
          P.duck || 0,
        ].concat(P.feet[0], P.feet[1], lk)
      );
    }
    return out;
  },
  homeTo(i, j) {
    homePlug(i, j);
  },
  plugAt(i) {
    const PG = panelGeo(homeLay()),
      e = plugPos(PG, i).p,
      s0 = toS(e[0] - cur.cx, e[1] - cur.cy);
    return s0;
  },
  pinAtS(j) {
    const PG = panelGeo(homeLay()),
      s0 = toS(PG.pinX - cur.cx, PG.ys[j] - cur.cy);
    return s0;
  },
  hitAt: () => hitAt(),
  play() {
    manual = false;
    last = performance.now();
  },
  go,
  fwd,
  SFX,
  AU,
  get sndOpts() {
    return opts;
  },
  // plays page change name from page from to page to. From -1 (the opening) it plays as it does on a real load, with
  // nothing loaded yet, so a click or a key skips it
  run(name, from, to) {
    if (TR) return false;
    FIRST.on = false; // a test that sets the game up itself does not want How to play coming by itself
    curN = 4 + from;
    loaded = from >= 0;
    busy = false;
    document.body.classList.remove('bare');
    startTr(ALL[name], 4 + from, 4 + to, { org: [W / 2, H / 2] });
    return true;
  },
  settle(page) {
    TR = null;
    FIRST.on = false;
    curN = 4 + page;
    loaded = true;
    busy = false;
    if (page === 0 && HM.it < 0) homeIntroStart();
    chromeC = world(curN).chrome || '#FFFFFF';
    document.body.style.setProperty('--cc', chromeC);
    document.body.style.setProperty('--bg', dockBg(curN));
    document.body.classList.remove('bare');
    setNav(page);
    dockHTMLNow = '';
  },
  get page() {
    return loaded ? pageOf(curN) : -1;
  },
  get busy() {
    return busy;
  },
  get tr() {
    return TR ? TR.tr.name : '';
  },
  get trT() {
    return TR ? clock - TR.t0 : -1;
  },
  // the playing run's sound cues, [time, name]: the judge reads the impacts off them
  get cues() {
    return TR ? TR.cues.map(c => [c[0], c[1]]) : [];
  },
  // the way into the Mind the playing dive took (0 to 3), or -1; and pinning one way for every dive
  get diveWay() {
    return TR && TR.tr === DIVE ? TR.st.k : -1;
  },
  setDiveWay(k) {
    DIVE.way = k;
  },
  // the playing leap's robot, every dt seconds from start to end: { tJ, tL, dur, rows: [t, x, y (its feet on the screen,
  // in page units from the middle), size, sy, sx, crouch, rot, the stop's dip] }, or null if no leap is playing
  leapTrack(dt) {
    if (!TR || TR.tr !== LEAP) return null;
    const s = TR.st,
      rows = [];
    for (let t = 0; t <= s.dur + 1e-6; t += dt) {
      const b = LEAP.bot(t, s),
        c = s.cam(t),
        q = b.pose;
      rows.push([t, b.x - c[0], b.y - c[1], b.S, q.sy, q.sx, q.crouch, q.rot, LEAP.dip(t, s)]);
    }
    return { tJ: s.tJ, tL: s.tL, dur: s.dur, rows };
  },
  get trDur() {
    return TR ? ((TR.st && TR.st.dur) || TR.tr.dur) * (TR.tr.slow || 1) : 0;
  },
  get last() {
    return lastTr;
  },
  get clock() {
    return clock;
  },
  set clock(v) {
    clock = v;
  },
  get pt() {
    return pt;
  },
  set pt(v) {
    pt = v;
  },
  opts,
  st,
  hint: HINT_T, // the hint (21-hint.js)
};
