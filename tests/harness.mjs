// Shared helpers for the browser tests. Each test opens the built game in headless Chromium.
//
// The test build (dist/rewire.test.html) has window.demo, which lets a test stop the game's own clock and step time
// by hand. Stepping makes every run exact: a transition or a test lap plays the same way on a fast or slow machine.

import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync } from 'node:fs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TEST_URL = pathToFileURL(join(ROOT, 'dist/rewire.test.html')).href;
export const RELEASE_URL = pathToFileURL(join(ROOT, 'dist/rewire.html')).href;
export const BENCH_URL = pathToFileURL(join(ROOT, 'dist/rewire.bench.html')).href;
export const SHOTS = join(ROOT, 'tests/screenshots');
mkdirSync(SHOTS, { recursive: true });

// software WebGL/canvas flags so the tests also run on machines with no GPU (CI servers)
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/**
 * Opens the game with an empty save (but How to play seen, so it does not open by itself over the title) and waits for
 * the title screen.
 * @param {{ width?: number, height?: number, release?: boolean, bench?: boolean, manual?: boolean, fresh?: boolean,
 *   reducedMotion?: boolean, wait?: boolean }} o
 *   release: open dist/rewire.html (no test hooks) instead of the test build
 *   bench:   open dist/rewire.bench.html (the test build with the transition bench)
 *   manual:  stop the game's clock so the test steps time itself (test build only)
 *   fresh:   a first visit: nothing saved at all, so How to play opens by itself once the opening has landed
 *   reducedMotion: the player's system asks for reduced motion
 *   wait:    false to stop the clock as soon as the game has loaded, while the opening is still to play (test build)
 * @returns {Promise<{ browser, page, errors: string[] }>}  errors collects every console error and uncaught exception
 */
export async function openGame({
  width = 1440,
  height = 900,
  release = false,
  bench = false,
  manual = true,
  fresh = false,
  reducedMotion = false,
  wait = true,
} = {}) {
  const browser = await chromium.launch({ args: ARGS, executablePath: process.env.CHROME_PATH || undefined });
  const page = await browser.newPage({
    viewport: { width, height },
    ...(reducedMotion ? { reducedMotion: 'reduce' } : {}),
  });
  const errors = [];
  page.on('console', m => m.type() === 'error' && errors.push('console: ' + m.text()));
  page.on('pageerror', e => errors.push('page error: ' + e.message));
  await page.goto(release ? RELEASE_URL : bench ? BENCH_URL : TEST_URL);
  await page.evaluate(seen => {
    localStorage.clear();
    if (seen) localStorage.setItem('rewire.save.2', JSON.stringify({ seenTut: true, tutV: 2 }));
  }, !fresh);
  await page.reload();
  if (release) return { browser, page, errors };
  if (!wait) {
    await page.waitForFunction(() => window.demo);
    await page.evaluate(() => demo.step(0.001));
    return { browser, page, errors };
  }
  // wait for the opening transition to land on the title screen
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(300);
    if (await page.evaluate(() => demo.page === 0 && !demo.busy)) break;
  }
  if (manual) await page.evaluate(() => demo.step(0.001));
  return { browser, page, errors };
}

/** moves the game on by `seconds`, in `frames` equal steps */
export const step = (page, seconds, frames = Math.max(1, Math.round(seconds * 30))) =>
  page.evaluate(([s, n]) => demo.step(s, n), [seconds, frames]);

/** steps until no page change is playing (or `max` seconds pass); returns the time it took */
export async function untilIdle(page, max = 8) {
  let t = 0;
  for (let k = 0; t < max; k++) {
    await step(page, 1 / 30, 1);
    t += 1 / 30;
    if (k > 2 && !(await page.evaluate(() => demo.busy))) return t;
  }
  return t;
}

/** presses on: Start, Run test, Next level... whatever the page's main button is, then waits for the page change */
export async function forward(page) {
  await page.evaluate(() => demo.fwd());
  await untilIdle(page);
}

/** steps through a test run until it has a verdict and has met every obstacle (or crashed) */
export async function runTest(page) {
  for (let i = 0; i < 40; i++) {
    await step(page, 0.5, 15);
    const r = await page.evaluate(() => ({ v: demo.testRun.verdict, seen: demo.testRun.seen.slice() }));
    if (r.v === 'fail' || (r.v && r.seen.every(Boolean))) {
      await step(page, 2, 60); // let the result settle in
      return r;
    }
  }
  throw new Error('the test run never finished');
}

/** a right wiring for every level (see tests/solutions.mjs) */
export { SOLUTIONS, solWire, solCombo } from './solutions.mjs';
