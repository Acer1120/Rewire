// Builds the single-file game from src/.
//
//   node tools/build.mjs          -> dist/rewire.html       (what you play and submit)
//   node tools/build.mjs --test   -> dist/rewire.test.html  (the same, plus window.demo for the automated tests)
//   node tools/build.mjs --bench  -> dist/rewire.bench.html (the test build plus the transition bench: pick any
//                                    transition, play, pause, scrub, step frames, loop, see frame times)
//
// How the pieces are joined is in bundle.mjs. No dependencies: plain Node 18 or newer.

import { writeFileSync, mkdirSync } from 'node:fs';
import { Script } from 'node:vm';
import { dirname, join } from 'node:path';
import { ROOT, bundle, where } from './bundle.mjs';

const test = process.argv.includes('--test'),
  bench = process.argv.includes('--bench');
const { html, js, map } = bundle({ test, bench });

// a syntax check first, so a broken build is never written
try {
  new Script(js, { filename: 'bundle.js' }); // compiles without running
} catch (e) {
  const line = +((e.stack || '').match(/bundle\.js:(\d+)/) || [])[1];
  console.error(`Build failed: ${e.message}${line ? ' at ' + where(map, line) : ''}`);
  process.exit(1);
}

const out = join(ROOT, 'dist', bench ? 'rewire.bench.html' : test ? 'rewire.test.html' : 'rewire.html');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(`${out.slice(ROOT.length + 1)}  ${(html.length / 1024).toFixed(0)} KB  from ${map.length} scripts`);
