'use strict';

/* ============================================================ input
   Mouse, touch and keyboard. Pointer positions are turned into world units (wpt) and checked against the hit boxes
   each page registers while it draws (hitAt). Dragging a plug, dragging a settings band, tapping the hero to go on,
   and every keyboard shortcut are handled here. The keys are listed in docs/USER_GUIDE.md. */
// mx, my: the pointer from the middle of the screen (-1 to 1 each way), and smx, smy the same eased, for parallax.
// parW: how much parallax there is (none while a page change plays). ptr: the pointer in CSS pixels (-1: none)
let mx = 0,
  my = 0,
  smx = 0,
  smy = 0,
  parW = 0;
const ptr = { x: -1, y: -1 };
// the pointer in world units, on the page as it is drawn now
const wpt = () => ({ x: (ptr.x - W / 2) / K + cur.cx, y: (ptr.y - H / 2) / K + cur.cy });
// the id of the hit box under the pointer (the last one drawn wins), or null
const hitAt = () => {
  if (ptr.x < 0) return null;
  const w = wpt();
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (w.x >= h[1] && w.x <= h[1] + h[3] && w.y >= h[2] && w.y <= h[2] + h[4]) return h[0];
  }
  return null;
};
// whether the pointer is on the page's hero, the thing you press to go on
const onPortal = () => {
  if (busy || !cur.p || ptr.x < 0 || !loaded) return false;
  const w = wpt(),
    p = cur.p;
  // (tx, ty): where it can be pressed, if that moves with it (the title's robot)
  return Math.hypot(w.x - (p.tx === undefined ? p.x : p.tx), w.y - (p.ty === undefined ? p.y : p.ty)) < p.r;
};
let drag = null;
cv.addEventListener('pointermove', e => {
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  mx = (ptr.x / W) * 2 - 1;
  my = (ptr.y / H) * 2 - 1;
  lastInput = clock;
  if (HM.drag) {
    const w = wpt();
    if (!HM.drag.live && Math.hypot(w.x - HM.drag.x0, w.y - HM.drag.y0) > 6) HM.drag.live = true;
    HM.drag.x = w.x;
    HM.drag.y = w.y;
    return;
  }
  if (wdrag) {
    const w = wpt();
    if (!wdrag.live && Math.hypot(w.x - wdrag.x0, w.y - wdrag.y0) > 6) wdrag.live = true;
    wdrag.x = w.x;
    wdrag.y = w.y;
    return;
  }
  // holding Start over: sliding off the band lets go of it
  if (SO.by === 'ptr' && hitAt() !== 'reset') soUp('ptr');
  if (!drag) return;
  const w = wpt();
  if (drag.id === 'speed' || drag.id === 'sound') {
    const h = drag.h;
    opts[drag.id] = sat((w.x - h[1]) / h[3]);
  }
  if (drag.id === 'dial') {
    const a = Math.atan2(w.y - cur.p.y, w.x - cur.p.x);
    let da = a - drag.a;
    if (da > Math.PI) da -= TAU;
    if (da < -Math.PI) da += TAU;
    drag.a = a;
    drag.moved += Math.abs(da);
    if (drag.moved > 0.06) {
      opts.dial += da;
      const k = Math.floor(opts.dial / (7.5 * DEG));
      if (drag.k === undefined) drag.k = k;
      else if (k !== drag.k) {
        drag.k = k;
        sfx('ratchet', { v: 0.6 });
      }
    }
  }
});
cv.addEventListener('pointerdown', e => {
  ptr.x = e.clientX;
  ptr.y = e.clientY;
  lastInput = clock;
  // a click while the game opens hurries the opening to its end. A click on Start (or the robot) is not lost: Start
  // is pressed as soon as the title has landed (startSoon, in 27-start.js)
  if (!loaded) {
    if (hitAt() === 'start' || onStartSpot()) startSoon = true;
    skipTr();
    return;
  }
  if (busy) return;
  cv.setPointerCapture(e.pointerId);
  const id = hitAt(),
    w = wpt(),
    page = pageOf(curN);
  if (id === 'settings' || id === 'close') {
    openSet();
    return;
  }
  // wiring: with a plug picked up, a tap near a pin plugs it in. Otherwise grab a plug: drag it to a pin, or tap it to pick it up
  if (page === 1) {
    if (game.sel >= 0) {
      const j = pinNear(mindGeo(), w.x, w.y);
      if (j >= 0) {
        plugInto(game.sel, j);
        return;
      }
    }
    if (id && id.startsWith('plug')) {
      const i = +id.slice(4);
      wdrag = { i, x: w.x, y: w.y, x0: w.x, y0: w.y, live: false };
      sfx('pop', { p: 0.8 + 0.1 * i, v: 0.5 });
      return;
    }
    // a combo reel: it rolls on to the next move
    if (id && /^reel\d$/.test(id)) {
      rollReel(+id.slice(4), 1);
      return;
    }
    if (game.sel >= 0 && !onPortal()) {
      game.sel = -1;
      sfx('tick', { p: 0.8, v: 0.4 });
      return;
    }
  }
  if (page === 0) {
    if (id && id.startsWith('hp') && !id.startsWith('hpin') && HM.stop < 0 && HM.fell) {
      const i = +id.slice(2);
      HM.drag = { i, x: w.x, y: w.y, x0: w.x, y0: w.y, live: false };
      HM.rel[i] = null;
      sfx('pop', { p: 0.8 + 0.1 * i, v: 0.5 });
      return;
    }
    if (id && id.startsWith('hpin') && HM.sel >= 0) {
      homePlug(HM.sel, +id.slice(4));
      return;
    }
    if (id === 'how') {
      showHow(false);
      return;
    }
    if (id === 'start' || onPortal()) {
      homeStart();
      return;
    }
  }
  // a stop on the level path: play that level, if it is open
  if (page === 3 && id && /^node\d+$/.test(id)) {
    const L = +id.slice(4);
    if (unlocked(L)) {
      startLevel(L);
      go(1, [e.clientX, e.clientY]);
    } else {
      st.nodeShake[L] = clock;
      sfx('bonk');
    }
    return;
  }
  if (onPortal() && page !== 4) {
    fwd([e.clientX, e.clientY]);
    return;
  }
  if (!id) return;
  if (id === 'start') {
    if (!game.seenTut) showHow(true);
    else fwd([e.clientX, e.clientY]);
  } else if (id === 'shake' || id === 'big' || id === 'hint') setToggle(SET_K.indexOf(id));
  else if (id === 'reset') soDown('ptr');
  else if (id === 'speed' || id === 'sound') {
    const h = hits.find(q => q[0] === id);
    drag = { id, h };
    opts[id] = sat((w.x - h[1]) / h[3]);
  }
});
// a plug let go: onto the nearest pin if it is close (swapping with whatever was there), otherwise left hanging
function dropWire(i, x, y) {
  const G = mindGeo(),
    j = pinNear(G, x, y);
  plugInto(i, j);
  // let go away from a pin (or on a burnt one): it stays about where you left it, not back at its old spot
  if (game.wire[i] < 0) leaveLoose(G, i, j >= 0 ? x - 70 : x, y);
}
// plugs Mind wire i into pin j (-1 pulls it out): a wire already in that pin swaps over (unless two may share), a burnt
// pin refuses it
function plugInto(i, j) {
  const from = game.wire[i],
    L = lvl();
  if (j < 0) {
    if (from >= 0) {
      game.wire[i] = -1;
      sfx('twang');
    }
  } else if (pinDead(j)) {
    sfx('bonk');
    st.deadT = clock;
    st.deadJ = j;
  } else if (from !== j) {
    const k = L.share ? -1 : game.wire.indexOf(j);
    if (k >= 0 && k !== i) {
      game.wire[k] = from;
      sfx('pop', { p: 0.7, v: 0.4, dt: 0.06 });
    }
    game.wire[i] = j;
    sfx('clunk', { p: 1.1 + 0.1 * j, v: 0.7 });
  }
  if (game.flag && game.flag.si === i && game.wire[i] !== from) game.flag = null;
  game.sel = -1;
  save();
}
addEventListener('pointerup', () => {
  if (HM.drag) {
    const d = HM.drag;
    HM.drag = null;
    if (d.live) homePlug(d.i, pinNearHome(d.x, d.y));
    else {
      HM.sel = HM.sel === d.i ? -1 : d.i;
    }
  }
  if (wdrag) {
    const d = wdrag;
    wdrag = null;
    if (pageOf(curN) === 1 && !busy) {
      if (d.live) dropWire(d.i, d.x, d.y);
      else game.sel = game.sel === d.i ? -1 : d.i;
    }
  }
  drag = null;
  soUp('ptr');
});
addEventListener('keydown', e => {
  // any key but a modifier while the game opens hurries the opening to its end
  if (!loaded) {
    if (!/^(Shift|Control|Alt|Meta)$/.test(e.key)) skipTr();
    return;
  }
  lastInput = clock;
  const j = pageOf(curN);
  // a room or How to play on its way out takes no keys, so a second Esc does not carry on into Settings. Another
  // room's key still works: that room opens once this one has gone
  if (rmBusy() && !roomOn && !how.on) {
    if (/^[lpgLPG]$/.test(e.key) && !e.metaKey && !e.ctrlKey)
      openRoom({ l: 'lab', p: 'progress', g: 'learn' }[e.key.toLowerCase()]);
    else if (e.key === 'Escape') e.preventDefault();
    return;
  }
  if (roomOn) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeRoom();
    }
    return;
  }
  if (!busy && !howEl.classList.contains('on') && !e.metaKey && !e.ctrlKey && /^[lpgLPG]$/.test(e.key)) {
    openRoom({ l: 'lab', p: 'progress', g: 'learn' }[e.key.toLowerCase()]);
    return;
  }
  if (how.on) {
    howKey(e);
    return;
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    if (j === 0) homeStart();
    else fwd();
  } else if (e.key === 'h' || e.key === 'H') go(0);
  else if (e.key === 'Escape' && j === 1 && game.sel >= 0) game.sel = -1;
  else if (e.key === 'Escape' || e.key === 's' || e.key === 'S') openSet();
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'Backspace') {
    if (j === 4) openSet();
    else if (j === 1 && game.sel >= 0) {
      if (e.key === 'Backspace') plugInto(game.sel, -1);
    } else goBack();
  }
  // on the mind, the keys wire too: 1-4 picks a sensor wire, then 1-4 picks the pin (5 is Combo); 0 or Backspace
  // pulls it out. Q and W roll the combo's first and second move (with Shift, back the other way)
  else if (j === 1 && !busy && /^[1-4]$/.test(e.key)) {
    const k = +e.key - 1;
    if (game.sel < 0) {
      game.sel = k;
      sfx('pop', { p: 0.8 + 0.1 * k, v: 0.5 });
    } else plugInto(game.sel, k);
  } else if (j === 1 && !busy && game.sel >= 0 && e.key === '5' && hasCombo()) plugInto(game.sel, COMBO);
  else if (j === 1 && !busy && hasCombo() && /^[qwQW]$/.test(e.key))
    rollReel(e.key.toLowerCase() === 'q' ? 0 : 1, e.shiftKey ? -1 : 1);
  else if (j === 1 && !busy && game.sel >= 0 && (e.key === '0' || e.key === 'Delete')) plugInto(game.sel, -1);
  else if (
    (e.key === 'Enter' || e.key === ' ') &&
    !(document.activeElement && document.activeElement.tagName === 'BUTTON')
  ) {
    if (j === 0) homeStart();
    else fwd();
  }
});
addEventListener('pointerdown', audioOn, true);
addEventListener('keydown', audioOn, true);
// the robot knocking on the glass after a while with nothing pressed: how far the page's hero bumps right now
function knockAmt() {
  const u = clock - st.knockT,
    b = x => (x > 0 && x < 0.1 ? Math.sin((Math.PI * x) / 0.1) * 0.07 : 0);
  return b(u) + b(u - 0.22);
}
