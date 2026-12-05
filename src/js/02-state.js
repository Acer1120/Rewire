'use strict';

/* ============================================================ shared state
   hov    how far each hover effect has eased in
   opts   the settings: speed, sound volume, screen shake and big text (shakeA / bigA ease towards them)
   st     timers for little effects: hop marks, shaking nodes, knocks, the last dead pin tried
   bigA, bigV    the Big text setting's spring, which the pages' sizes follow
   shakeT0       when the screen last shook (22-input.js, 25-loop.js)
   kickT         when each page last got a kick from a page change landing on it, by page name (its letters pop)
   tempo()       how fast the robot runs at the Speed setting: 0.4 to 1.6 times */
const hov = { portal: 0, start: 0, set: 0, how: 0, hplug: -1, tip: 0, tipI: 0, reel: -1 };
const opts = { speed: 0.62, sound: 0.45, shake: 1, big: 0, shakeA: 1, bigA: 0, dial: 0 };
const st = { hopT: [], nodeShake: Array(16).fill(-9), knockT: -99, deadT: -9, deadJ: -1 };
let bigA = 0,
  bigV = 0,
  shakeT0 = -9;
const kickT = {};
const tempo = () => lerp(0.4, 1.6, opts.speed);
