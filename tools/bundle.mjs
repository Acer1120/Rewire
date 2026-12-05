// Shared by build.mjs and lint.mjs: reads src/ and joins it into one page.
//
// The source is split into small files so it is easy to read. The game itself ships as one HTML file
// so it runs offline from a double-click, with nothing to install. bundle() joins the pieces:
//   1. each <link rel="stylesheet"> is replaced by a <style> with that file's CSS
//   2. the font is embedded as base64, so no network request is needed
//   3. every <script src> is replaced by one <script> that runs all the JS inside a single function scope

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const read = p => readFileSync(join(SRC, p), 'utf8');
const isHooks = f => f.endsWith('-test-hooks.js'); // window.demo, for the automated tests only
const isBench = f => /(^|[-/])bench\.(js|css)$/.test(f); // the transition bench, a tool for working on transitions

/**
 * @param {{ test?: boolean, bench?: boolean }} opts  test: keep the test hooks in. bench: add the transition bench (and the hooks)
 * @returns {{ html: string, js: string, map: { file: string, from: number, to: number }[] }}
 *   html: the finished page. js: the joined script. map: which lines of js came from which source file.
 */
export function bundle({ test = false, bench = false } = {}) {
  if (bench) test = true;
  let html = read('index.html')
    .replace(
      /<!--\n  Rewire[\s\S]*?-->\n/,
      "<!--\n  Rewire: fix the robot's wiring.\n  Built from src/ by tools/build.mjs. To change the game, edit the files in src/ and build again.\n-->\n"
    )
    .replace(/<!-- the scripts share one scope[^>]*-->\n/, '');

  // 1 + 2. styles, with the font inlined
  // (Prettier writes the tags as <link ... />, so the slash is optional)
  html = html.replace(/<link rel="stylesheet" href="([^"]+)"\s*\/?>\n?/g, (_, href) => {
    if (!bench && isBench(href)) return '';
    const css = read(href).replace(/url\('\.\.\/assets\/([^']+)'\)/g, (m, file) => {
      const b64 = readFileSync(join(SRC, 'assets', file)).toString('base64');
      return `url(data:font/woff2;base64,${b64})`;
    });
    return `<style>\n${css.trim()}\n</style>\n`;
  });
  html = html.replace(/<\/style>\n\s*<style>\n/g, '\n'); // one style block, not three

  // 3. scripts, in the order index.html lists them
  const files = [...html.matchAll(/<script src="([^"]+)"><\/script>\n?/g)]
    .map(m => m[1])
    .filter(f => (test || !isHooks(f)) && (bench || !isBench(f)));
  if (!files.length) throw new Error('no scripts found in src/index.html');
  const lines = ['(function () {', "'use strict';", ''];
  const map = [];
  for (const f of files) {
    const raw = read(f),
      head = (raw.match(/^'use strict';\n+/) || [''])[0], // each file's own 'use strict' is replaced by the bundle's
      body = raw.slice(head.length).trimEnd().split('\n'),
      skipped = head.split('\n').length - 1;
    if (raw.includes('</script')) throw new Error(`${f} contains "</script", which would end the inline script early`);
    lines.push(`/* ---------- ${f} ---------- */`);
    map.push({ file: 'src/' + f, from: lines.length + 1 - skipped, to: lines.length + body.length });
    lines.push(...body, '');
  }
  lines.push('})();');
  const js = lines.join('\n');

  let first = true;
  html = html.replace(/<script src="[^"]+"><\/script>\n?/g, () => {
    if (!first) return '';
    first = false;
    return `<script>\n${js}\n</script>\n`;
  });
  return { html, js, map };
}

/** turns a line of the joined script back into "src/js/file.js:line" */
export function where(map, line) {
  const m = map.find(e => line >= e.from && line <= e.to);
  return m ? `${m.file}:${line - m.from + 1}` : `bundle:${line}`;
}
