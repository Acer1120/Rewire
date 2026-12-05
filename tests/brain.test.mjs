// The robot brain on the Test page: for each thing on the course it senses, checks its rules in order until one
// matches, acts, and shows the result, in step with the robot. Its line, the result disc and the dock always tell the
// same story.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, step, SHOTS } from './harness.mjs';

test('the brain runs sense, check, act, result for every thing, in order', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    // level 4: spike, gap, bar, wired right
    await page.evaluate(() => {
      demo.startLevel(3);
      demo.game.seenTut = true;
      demo.setWire([0, 1, 2, 3]);
      demo.settle(1);
    });
    await step(page, 0.3, 9);
    await page.evaluate(() => demo.fwd()); // watch from the moment it drops in
    const seen = [];
    let shot = false;
    for (let k = 0; k < 400; k++) {
      await step(page, 1 / 30, 1);
      const b = await page.evaluate(() => demo.brain());
      const last = seen[seen.length - 1];
      if (
        b.phase !== 'wait' &&
        b.phase !== 'ready' &&
        (!last || last.n !== b.n || last.phase !== b.phase || last.line !== b.line)
      )
        seen.push(b);
      if (!shot && b.phase === 'check' && b.n === 2) {
        await page.screenshot({ path: `${SHOTS}/brain-checking.png` });
        shot = true;
      }
      if (await page.evaluate(() => demo.testRun.verdict === 'pass')) break;
    }
    // each thing's line reads what it saw, the move it did and a check
    const said = await page.evaluate(() => demo.brain().says);
    assert.deepEqual(
      said,
      { type: 'bar', move: 'duck()', mark: 'ok', why: 'Clean run' },
      'a clean run ends on a check'
    );
    for (const [n, si] of [
      [1, 0],
      [2, 2],
      [3, 1],
    ]) {
      const mine = seen.filter(b => b.n === n);
      assert.deepEqual(
        [...new Set(mine.map(b => b.phase))],
        ['sense', 'check', 'act', 'result'],
        `thing ${n} goes through all four steps in order`
      );
      // checking goes down the rules one at a time and stops at the one that matches
      const lines = mine.filter(b => b.phase === 'check').map(b => b.line);
      assert.deepEqual(lines, [...Array(si + 1).keys()], `thing ${n} checks rules 1 to ${si + 1}`);
      assert.equal(mine.find(b => b.phase === 'result').ok, true);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// the end of a run, read three ways: the brain's line, the disc (the verdict) and the dock's heading
const story = page =>
  page.evaluate(() => ({
    verdict: demo.testRun.verdict,
    says: demo.brain().says,
    dock: document.querySelector('#dock .h') ? document.querySelector('#dock .h').textContent : '',
  }));

test('the brain line, the disc and the dock agree at the end of a run', { timeout: 120_000 }, async () => {
  const { browser, page, errors } = await openGame();
  try {
    // level 1 as it ships: the spike is loose, so every spike is a crash
    await page.evaluate(() => {
      demo.startLevel(0);
      demo.settle(2);
      demo.newRun();
    });
    await step(page, 9, 270);
    let s = await story(page);
    assert.equal(s.verdict, 'fail');
    assert.deepEqual(s.says, { type: 'spike', move: 'nothing', mark: 'bad', why: 'Nothing plugged in' });
    assert.doesNotMatch(s.dock, /Clean/);

    // a run left over from long ago, shown again on another level's page: it is judged on what it really did, so it
    // is never a clean run while the brain shows a crash
    await page.evaluate(() => {
      demo.settle(0);
      demo.startLevel(0);
      demo.newRun();
    });
    await step(page, 20, 120);
    await page.evaluate(() => {
      demo.startLevel(5);
      demo.settle(2);
    });
    await step(page, 4, 40);
    s = await story(page);
    assert.notEqual(s.verdict, 'pass', 'a crashed run never reads as clean');
    if (s.verdict) assert.equal(s.says.mark, 'bad');
    assert.doesNotMatch(s.dock, /Clean/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
