'use strict';

/* ============================================================ the frame loop
   tick(dt) moves everything on by dt seconds and draws one frame: tweens, the current page or transition,
   hover effects and the cursor. loop() calls it once per animation frame, and drops the pixel ratio to 1 if
   frames keep taking too long. resize() works out the scale K whenever the window changes. */
// moves the whole game on dt seconds and draws the frame (the tests call it by hand through demo.step)
let lastHover = null;
function tick(dt) {
  clock += dt;
  runTweens();
  if (loaded || TR) homeUpdate(dt);
  let held = 0;
  if (TR) {
    const k = TR.tr.slow || 1,
      t1 = (clock - TR.t0) / k,
      t0 = t1 - dt / k;
    for (const h of TR.tr.holds || []) held += Math.max(0, Math.min(t1, h[1]) - Math.max(t0, h[0])) * k;
  }
  const fastK = testRun && testRun.train && testRun.fast && !testRun.verdict && !busy && pageOf(curN) === 2 ? 3 : 1;
  // (the Test page's run plays at one steady speed: nothing on it slows or stops the pages' time)
  pt += (dt - held) * tempo() * fastK;
  hc += dt - held;
  const k = 1 - Math.exp(-dt / 0.35);
  smx += (mx - smx) * k;
  smy += (my - smy) * k;
  parW += ((busy ? 0 : 1) - parW) * (1 - Math.exp(-dt / 0.3));
  bigV += (190 * (opts.big - bigA) - 15 * bigV) * dt;
  bigA += bigV * dt;
  opts.shakeA += (opts.shake - opts.shakeA) * (1 - Math.exp(-dt / 0.09));
  opts.bigA += (opts.big - opts.bigA) * (1 - Math.exp(-dt / 0.09));
  {
    const u = clock - shakeT0;
    SHX = u < 0.3 && SK() ? 8 * Math.exp(-10 * u) * Math.sin(u * 55) : 0;
    SHY = u < 0.3 && SK() ? 5 * Math.exp(-10 * u) * Math.cos(u * 47) : 0;
  }
  if (!loaded && !TR && clock - lastInput > 12) lastInput = clock;
  if (loaded && !busy && clock - lastInput > 12 && st.knockT < 0) {
    st.knockT = clock;
    sfx('clunk', { p: 1.7, v: 0.35 });
    sfx('clunk', { p: 1.7, v: 0.35, dt: 0.22 });
  }
  auVol();
  if (loaded) {
    const R = TR_(),
      into =
        TR &&
        pageOf(TR.B.n) === 2 &&
        pageOf(TR.A.n) !== 4 &&
        (clock - TR.t0) / (TR.tr.slow || 1) >= ((TR.st && TR.st.tLand) || 0);
    if ((!busy && pageOf(curN) === 2) || into) {
      if (clock - (R.seenAt || -9) > 0.25) R.lastC = null;
      R.seenAt = clock;
      trackTest();
    }
  }
  if (TR) {
    runTr();
  } else if (!loaded) {
    frame(0, 0);
    fillAll(C.ink);
  } else if (rmCovers()) {
    hits = [];
  } else {
    // a room on its way in or out may leave parts of the page out (it draws them itself), or draw the page its own way
    const R = rmPage();
    frame(R.kx, R.ky);
    fillAll(world(curN).bg);
    hits = [];
    if (R.own) R.own(R.hide, R.params);
    else drawWorld(curN, DF(), { main: true, hide: R.hide, params: R.params });
    if (R.on) hits = []; // the page takes no clicks while a room comes or goes over it
  }
  renderDock();
  rmDraw();
  tickReels();
  tickRooms();
  tickHow();
  firstTick(); // How to play by itself on a first visit (27-start.js)
  setTick(dt); // Start over and the controls over the Settings bands (11-page-settings.js)
  hintTick(dt); // the hint, waiting off the edge of the screen (21-hint.js)
  if (TRH.tick) TRH.tick(); // the bench starts its runs here, after this frame is drawn, the same as a click would
  // hover
  const kh = 1 - Math.exp(-dt / 0.11),
    id = busy || !loaded ? null : hitAt(),
    op = onPortal(),
    page = pageOf(curN);
  {
    const ni = page !== 3 ? -1 : id && /^node\d+$/.test(id) ? +id.slice(4) : op ? game.cur : -1;
    if (ni >= 0) hov.tipI = ni;
    hov.tip += ((ni >= 0 ? 1 : 0) - hov.tip) * kh;
  }
  hov.portal += ((op && page !== 4 ? 1 : 0) - hov.portal) * kh;
  hov.start += ((id === 'start' ? 1 : 0) - hov.start) * kh;
  hov.set += ((id === 'settings' || id === 'close' ? 1 : 0) - hov.set) * kh;
  hov.how += ((id === 'how' ? 1 : 0) - hov.how) * kh;
  hov.hplug = page === 0 && id && /^hp\d$/.test(id) ? +id.slice(2) : -1;
  hov.reel = page === 1 && id && /^reel\d$/.test(id) ? +id.slice(4) : -1;
  if (id !== lastHover) {
    if (id && page === 0 && /^L\d$/.test(id)) {
      st.hopT[+id.slice(1)] = clock;
      sfx('pop', { p: 1 + 0.08 * +id.slice(1), v: 0.3 });
    }
    if (id && page === 3 && /^node\d+$/.test(id) && !unlocked(+id.slice(4))) st.nodeShake[+id.slice(4)] = clock;
    lastHover = id;
  }
  cv.style.cursor =
    (HM.drag && HM.drag.live) || (wdrag && wdrag.live)
      ? 'grabbing'
      : page === 0 && id && /^hp\d$/.test(id)
        ? 'grab'
        : page === 1 && id && id.startsWith('plug')
          ? 'grab'
          : (op && page !== 4) || (id && !/^L\d+$/.test(id))
            ? 'pointer'
            : '';
}
// last: when the last frame came (ms). manual: the tests drive tick themselves, so the loop leaves it alone
let last = 0,
  manual = false,
  slow = [],
  dprCap = 2;
// once per animation frame: tick by the time since the last one (at most a twentieth of a second, so a stall never
// jumps ahead), and watch how long frames take
function loop(ts) {
  requestAnimationFrame(loop);
  const raw = ts - last,
    dt = Math.min(raw / 1000, 1 / 20);
  last = ts;
  if (manual) return;
  const w0 = performance.now();
  tick(dt * TRH.speed);
  if (TRH.frame) TRH.frame(raw, performance.now() - w0); // how long frames take, for the bench
  if (raw < 200) {
    slow.push(raw);
    if (slow.length > 60) slow.shift();
    if (slow.length === 60 && dprCap > 1 && slow.reduce((a, b) => a + b, 0) / 60 > 20) {
      dprCap = 1;
      slow = [];
      resize();
    }
  }
}
// the window changed: the dock's height, the canvas's size, the scale K and which layout (PORT) to use
function resize() {
  // a phone on its side gets a slimmer dock (smaller words and buttons, see app.css), so the page keeps its room
  const tall = innerWidth < innerHeight * 0.85,
    dk = tall
      ? Math.min(236, Math.round(innerHeight * 0.28))
      : innerHeight < 540 && innerWidth >= innerHeight
        ? Math.max(96, Math.round(innerHeight * 0.25))
        : Math.max(138, Math.min(168, Math.round(innerHeight * 0.17)));
  document.body.style.setProperty('--dock', dk + 'px');
  W = innerWidth;
  H = innerHeight;
  DPR = Math.min(devicePixelRatio || 1, dprCap);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  PORT = W < H * 0.85;
  K = PORT ? Math.min(W / 900, H / 1500) : Math.min(W / 1600, H / 900);
  DOCKW = dk / K;
  // the HTML on top (the links, the back button, the dock, the rooms) lines up with the canvas's own left column,
  // where every page's title starts, so on a wide screen it doesn't sit out at the edge on its own
  document.documentElement.style.setProperty('--mx', Math.round(Math.max(16, W / 2 - (PORT ? 400 : 730) * K)) + 'px');
}
addEventListener('resize', resize);
