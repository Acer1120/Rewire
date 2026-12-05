'use strict';

/* ============================================================ the dock and other HTML
   The dock is the strip under each page with what to do next: the current hint on the Mind, the result and its
   explanation on the Test, the level picked on Levels. It is HTML, not canvas, so it is read out by screen readers
   (aria-live) and its buttons can be tabbed to. Also here: the back button and the page-coloured chrome. How to play is
   in 24-how-to-play.js, and Start over is a band on the Settings page (11-page-settings.js). */
// the colour of the HTML over the page (the back button, the links), eased to c1 over half a second after delay
let chromeC = '#FFFFFF';
function setChrome(c1, delay) {
  const c0 = chromeC;
  chromeC = c1;
  tw({ d: 0.5, delay: delay || 0, ease: E.io4, u: p => document.body.style.setProperty('--cc', mix(c0, c1, p)) });
}
// the HTML for page j (0 to 4): the back button's label, and the body classes the CSS keys on
function setNav(j) {
  const to = BACK[j];
  backBtn.classList.toggle('gone', to === undefined);
  if (to !== undefined) backBtn.querySelector('span').textContent = NAMES[to];
  document.body.classList.toggle('onset', j === 4);
  document.body.classList.toggle('onhome', j === 0);
}
const BACK = { 1: 3, 2: 1, 3: 0 },
  NAMES = ['Home', 'Mind', 'Test', 'Levels', 'Settings'],
  backBtn = $('#back');
// the back button (or Backspace): Levels to Home, the Mind to Levels, the Test to the Mind
function goBack() {
  const to = BACK[pageOf(curN)];
  if (to === undefined || busy) return false;
  game.sel = -1;
  return go(to);
}
backBtn.addEventListener('click', e => {
  goBack();
  if (e.detail) e.currentTarget.blur();
});

/* ============================================================ the dock */
const dockEl = $('#dock'),
  howEl = $('#how');
// small line icons for the HTML: SVG wraps a path in a 24 x 24 icon (o.fill, o.sw its stroke width), ICON has one per
// thing, starsHTML is a row of three stars with n filled, cap gives a word a capital
const SVG = (d, o) =>
  `<svg viewBox="0 0 24 24" fill="${(o && o.fill) || 'none'}" stroke="currentColor" stroke-width="${(o && o.sw) || 2.2}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  spike: SVG('<path d="M3 20h18"/><path d="M6.5 19 12 7l5.5 12z" fill="currentColor"/>'),
  bar: SVG('<path d="M12 2v4M3 21h18"/><rect x="6" y="6" width="12" height="9" rx="2" fill="currentColor"/>'),
  gap: SVG('<path d="M2 11h6v9M22 11h-6v9"/>'),
  bug: SVG('<path d="M5 18a7 6 0 0 1 14 0z" fill="currentColor"/><path d="M9 12 7 8M15 12l2-4M5 18H2M19 18h3"/>', {
    sw: 1.8,
  }),
};
const starsHTML = n =>
  `<span class="stars">${[0, 1, 2].map(k => SVG('<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/>', { fill: k < n ? 'currentColor' : 'none', sw: 1.6 })).join('')}</span>`;
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
// a check or a cross centred on (x, y), s from its middle to its ends, as an SVG path (markStroke in 09-parts.js
// draws the same on the canvas, from the same points)
const f2 = v => +v.toFixed(2);
const markD = (ok, x, y, s) =>
  MARK_PTS[ok ? 'ok' : 'bad']
    .map(P => P.map((p, i) => `${i ? 'L' : 'M'}${f2(x + p[0] * s)} ${f2(y + p[1] * s)}`).join(''))
    .join('');
// how a thing went, as SVG shapes in a disc of radius r centred on (cx, cy): the same marks resultMark draws on the
// canvas (09-parts.js), a white check on green for a clean run and a white cross on red for a crash. markSvg is one
// as an icon
const markShapes = (ok, cx, cy, r) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${ok ? OK_GREEN : SP.red}"/><path d="${markD(ok, cx, cy, r * 0.5)}" fill="none" stroke="#fff" stroke-width="${f2(r * 0.22)}" stroke-linecap="round" stroke-linejoin="round"/>`;
const markSvg = ok => `<svg viewBox="0 0 24 24" aria-hidden="true">${markShapes(ok, 12, 12, 12)}</svg>`;
// a dock button for action act (the click handler below), and the dock's usual layout: a heading, a line, the buttons
const btn = (act, label, pri) => `<button class="${pri ? 'pri' : 'sec'}" data-act="${act}">${label}</button>`;
const panel = (h, p, act) => `<div class="c1"><div class="h">${h}</div><p>${p}</p></div><div class="act">${act}</div>`;

function dockMind() {
  const L = game.cur,
    Lv = LEVELS[L],
    f = game.flag && game.flag.L === L ? game.flag : null;
  let hint = Lv.hint;
  // the first level, once the spike is plugged in: what that wire means now, and whether it will do
  if (L === 0 && !game.done[0] && wireOn(0) && game.sel < 0 && !f) {
    const m = pinMove(game.wire[0]),
      now = `Now when it sees a spike, it ${MOVES[m]}s.`;
    hint = BEATS.spike.includes(MOVES[m]) ? `${now} Run a test.` : `${now} ${RULE.spike}`;
  } else if (game.sel >= 0) hint = `Got the ${SENS[game.sel]} plug. Now tap a pin.`;
  else if (f && Lv.combo && f.why) hint = `Last test: ${f.why}`;
  else if (f) hint = `Last test crashed on the ${f.type}. ${Lv.blind ? 'Try another pin.' : RULE[f.type]}`;
  // the level's name and stars are on the page, over its title; the dock has what to do next
  return panel('', hint, btn('learn', 'Let it learn') + btn('run', 'Run test', true));
}
// why it crashed, from the run itself (crashWhy in 05-test-run.js knows about pairs and combos)
const whyOf = q => crashWhy(q);
function dockTest() {
  const R = TR_(),
    P = plan(),
    L = R.L,
    Lv = LEVELS[L],
    next = btn('next', L === NLV - 1 ? 'Finish' : 'Next level', true),
    again = btn('again', 'Run again'); // the run goes once; this sends it back to the start for another go
  if (R.train) {
    const n = (R.lap || 0) + 1;
    if (R.verdict === 'pass')
      return panel(
        `Learned it in ${n} ${n === 1 ? 'lap' : 'laps'}`,
        'That only earns one star. Wire it yourself in one test for three.',
        btn('rewire', 'See its wiring') + next
      );
    if (R.verdict)
      return panel(
        'It gave up',
        '14 laps and it still crashes. See what it kept and finish it yourself.',
        btn('rewire', 'Rewire', true)
      );
    const so = R.hist.length ? ` Mistakes per lap: ${R.hist.join(', ')}.` : '';
    return panel(
      `Learning, lap ${n}`,
      'A wire that crashes moves to a pin it hasn’t tried. The rest stay put.' + so,
      btn('rewire', 'Stop') + btn('fast', R.fast ? 'Normal speed' : 'Speed up', true)
    );
  }
  const bad = P.slots.filter(q => R.seen[q.k] && !q.ok);
  if (!R.verdict)
    return panel(
      'Testing',
      `Level ${L + 1}, ${Lv.name}`,
      btn('rewire', 'Stop') + '<button class="pri" disabled>Running</button>'
    );
  if (R.verdict === 'pass')
    return panel(`Clean run ${starsHTML(R.stars || 1)}`, Lv.learn, again + btn('rewire', 'Wiring') + next);
  return panel(
    bad.length > 1 ? `${bad.length} mistakes` : 'It crashed',
    bad.length ? whyOf(bad[0]) : '',
    btn('learn', 'Let it learn') + again + btn('rewire', 'Rewire', true)
  );
}
function dockLevels() {
  const L = game.cur,
    c = chapterOf(L),
    ch = CHAPTERS[c];
  return panel(
    `<small>Chapter ${c + 1}</small>${ch.name}`,
    ch.lesson,
    btn('play', `${game.done[L] ? 'Replay' : 'Play'} level ${L + 1}`, true)
  );
}
// each page's dock, as HTML (Home and Settings have none)
const DOCKS = [() => '', dockMind, dockTest, dockLevels, () => ''];
let dockHTMLNow = '';
// once a frame: the dock follows the page. A new dock slides in; the same dock with new words only swaps the words
function renderDock() {
  if (dockBgQ && clock >= dockBgQ.t) {
    document.body.style.setProperty('--bg', dockBgQ.bg);
    dockBgQ = null;
  }
  if (!loaded) return;
  dockEl.classList.toggle('busy', busy);
  document.body.classList.toggle('tr', busy && !trHanding());
  if (busy) {
    dockWasBusy = true;
    return;
  }
  const html = DOCKS[pageOf(curN)]();
  if (html === dockHTMLNow) return;
  dockHTMLNow = html;
  const el = document.createElement('div');
  el.className = 'in';
  el.innerHTML = html;
  const cur = dockEl.querySelector('.in:not(.leave)');
  // a change on the same page with the same parts (plugging a wire changes the hint, say): only the parts that changed
  // are swapped, each with a small slide; the heading and the buttons that stay the same stay put, and nothing blinks
  if (!dockWasBusy && cur && dockSameShape(cur, el)) {
    dockPatch(cur, el);
    return;
  }
  // a new page swaps at once (the dock rises in with it); a whole new set of parts slides the old words out
  for (const old of [...dockEl.querySelectorAll('.in:not(.leave)')]) {
    if (dockWasBusy) old.remove();
    else {
      el.classList.add('next');
      old.classList.add('leave');
      old.inert = true;
      setTimeout(() => old.remove(), 320);
    }
  }
  if (dockWasBusy) el.classList.add('arrive');
  dockEl.appendChild(el);
  dockWasBusy = false;
}
// two docks with the same parts in the same places: the same tags, classes and buttons, whatever their words
const dockShape = n =>
  [...n.children]
    .map(
      c =>
        c.tagName +
        '.' +
        c.className +
        '[' +
        [...c.children].map(d => d.tagName + '.' + d.className + (d.dataset.act || '')).join(',') +
        ']'
    )
    .join('|');
const dockSameShape = (a, b) => dockShape(a) === dockShape(b);
// swaps the parts of dock cur that differ from el, each with a small slide
function dockPatch(cur, el) {
  [...el.children].forEach((nc, i) => {
    const oc = cur.children[i];
    [...nc.children].forEach((nd, j) => {
      const od = oc.children[j];
      if (od.outerHTML === nd.outerHTML) return;
      // a button keeps its place and just takes the new words and state, so it never blinks under the pointer
      if (od.tagName === 'BUTTON') {
        od.innerHTML = nd.innerHTML;
        od.disabled = nd.disabled;
        od.className = nd.className;
        return;
      }
      // the old words lift away quickly and the new ones slide up just behind them, so the two never pile up
      const ghost = od.cloneNode(true),
        pr = oc.getBoundingClientRect(),
        r = od.getBoundingClientRect();
      Object.assign(ghost.style, {
        position: 'absolute',
        left: r.left - pr.left + 'px',
        top: r.top - pr.top + 'px',
        width: r.width + 'px',
        margin: '0',
        pointerEvents: 'none',
      });
      ghost.classList.add('ghost');
      ghost.setAttribute('aria-hidden', 'true');
      nd.classList.add('swap');
      od.replaceWith(nd);
      oc.appendChild(ghost);
      setTimeout(() => ghost.remove(), 260);
    });
  });
}
let dockWasBusy = true;
let dockBgQ = null;
// the dock's colour on page n
const dockBg = n => world(n).dock || world(n).bg;
dockEl.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b || busy) return;
  const act = b.dataset.act;
  audioOn();
  if (act === 'run') fwd();
  else if (act === 'learn') {
    if (pageOf(curN) === 2) {
      startTraining(TR_());
      sfx('unlock');
    } else {
      game.trainNext = true;
      fwd();
    }
  } else if (act === 'again') {
    runAgain(); // (the way back has its own sounds)
  } else if (act === 'rewire') go(1);
  else if (act === 'fast') {
    const R = TR_();
    R.fast = !R.fast;
    sfx('tick', { p: R.fast ? 1.5 : 1.1, v: 0.5 });
  } else if (act === 'next' || act === 'play') fwd();
});
