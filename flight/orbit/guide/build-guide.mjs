#!/usr/bin/env node
// build-guide.mjs: the manual, as a PDF. It flies the core for the drawings' numbers, reads the instruments off the built
// page, takes the photographs through the page's windows, draws everything else from the craft's and the Ring's own
// geometry, lays the pages out in headless Chrome, looks them over, and prints them only if nothing is wrong with them.
// src/manual.mjs is the book in its order; src/manual.css says why it looks as it does. MIT.
//
//   node flight/orbit/guide/build-guide.mjs [--page flight/orbit/build-web/index.html] [--out flight/orbit/guide/out]
//        [--plates [name,name]] [--panels] [--keep] [--draft] [--jobs 3] [--gpu] [--browser <path>] [--list]
//
// Build the page first (flight/orbit/README.md, "Build and test"). The typefaces come by npm ci, once, pinned by exact
// version (package.json). What a run makes is kept in out/ and made again only when what it was made from has changed:
// the flights with the core, the instruments with the page, each photograph with the page or with its own line in
// src/plates.mjs. A photograph is 3,000 by 2,000 pixels at the page's best tier, drawn in software unless --gpu, half a
// minute to two each: all of them a quarter of an hour, --jobs at a time. While working on the words, --keep uses the
// photographs and instruments there are.
//
//   --plates        take the photographs again, all or those named
//   --panels        read the instruments again
//   --keep          leave stale photographs and instruments as they are
//   --draft         print it with its faults listed; without this a fault stops the press
//   --list          name the pages and the photographs, and stop
//
// Nothing it writes is committed (out/). Exit 0 when made, 1 when something failed, 2 for a usage error.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { fontCss, print, sheet } from './src/bind.mjs';
import { facts } from './src/facts.mjs';
import { TITLE, manual } from './src/manual.mjs';
import { readPanels } from './src/panels.mjs';
import { PLATES, PLATE_NAMES, takePlates } from './src/plates.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const PDF_NAME = 'Runway-to-Ring-manual.pdf';
export const HEAVIEST = 40e6;   // bytes: a file people can send one another
const sha = (...parts) => { const h = createHash('sha256'); for (const p of parts) h.update(p); return h.digest('hex').slice(0, 16); };
/** What a photograph is made from: the page, its address and every line run in the page up to it. */
export const plateMark = (pageMark, name) => { const s = PLATES.find((q) => q.shots.some((x) => x.name === name)), upto = s.shots.slice(0, s.shots.findIndex((x) => x.name === name) + 1); return sha(pageMark, s.query, JSON.stringify(upto.map((x) => x.run))); };

/** The whole book, from what is in out/: a Book. */
export async function bookFrom({ out, log = console.log }) {
  const panels = JSON.parse(readFileSync(join(out, 'panels.json'), 'utf8'));
  return manual(await facts({ out, log, world: process.env.MANUAL_WORLD ?? panels.world }), { extra: { panels, out } });
}
export const htmlOf = (book, { out, loose = false }) => book.html({ css: fontCss() + sheet(), title: TITLE, loose, plates: (n) => pathToFileURL(join(out, 'plates', `${n}.jpg`)).href });

async function main() {
  let a;
  try {
    a = parseArgs({ allowPositionals: true, options: { page: { type: 'string' }, out: { type: 'string' }, plates: { type: 'boolean' }, panels: { type: 'boolean' }, keep: { type: 'boolean' }, draft: { type: 'boolean' }, jobs: { type: 'string' }, gpu: { type: 'boolean' }, browser: { type: 'string' }, list: { type: 'boolean' } } });
    if (a.positionals.length > (a.values.plates ? 1 : 0)) throw new Error(`what is "${a.positionals.join(' ')}"?`);
  } catch (e) { console.error(e.message); return 2; }
  const v = a.values, out = resolve(v.out ?? join(here, 'out')), pagePath = resolve(v.page ?? join(here, '..', 'build-web', 'index.html')), named = v.plates && a.positionals[0] ? a.positionals[0].split(',') : null;
  const strangers = (named ?? []).filter((n) => !PLATE_NAMES.includes(n));
  if (strangers.length) { console.error(`no such photograph: ${strangers.join(', ')}. There are ${PLATE_NAMES.join(', ')}`); return 2; }
  if (!existsSync(join(here, 'node_modules', '@fontsource'))) execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: here, stdio: 'inherit' });
  mkdirSync(out, { recursive: true });
  if (!existsSync(pagePath)) { console.error(`no page at ${pagePath}: build it first (flight/orbit/README.md, "Build and test")`); return 1; }

  const ledger = join(out, 'made.json'), made = existsSync(ledger) ? JSON.parse(readFileSync(ledger, 'utf8')) : { plates: {} }, save = () => writeFileSync(ledger, JSON.stringify(made, null, 1));
  const pageMark = sha(readFileSync(pagePath));
  const panelMark = sha(pageMark, readFileSync(join(here, 'src', 'panels.mjs'))), panelFile = join(out, 'panels.json');
  if (v.list) {
    for (const s of PLATES) for (const x of s.shots) console.log(`photograph ${x.name.padEnd(9)} ${x.about}`);
    if (existsSync(panelFile)) (await bookFrom({ out })).pages.forEach((p, i) => console.log(`page ${String(i + 1).padStart(2)} ${p.id.padEnd(11)} ${p.title ?? ''}`));
    return 0;
  }
  if (v.panels || !existsSync(panelFile) || (made.panels !== panelMark && !v.keep)) {
    console.log('reading the instruments off the page');
    writeFileSync(panelFile, JSON.stringify(await readPanels({ pagePath, browserPath: v.browser })));
    made.panels = panelMark; save();
  }
  const there = (n) => existsSync(join(out, 'plates', `${n}.jpg`)), want = PLATE_NAMES.filter((n) => (v.plates ? !named || named.includes(n) : !there(n) || (made.plates[n] !== plateMark(pageMark, n) && !v.keep)));
  if (want.length) {
    console.log(`taking ${want.length} photographs: ${want.join(', ')}`);
    const queue = PLATES.map((s) => s.shots.map((x) => x.name).filter((n) => want.includes(n))).filter((l) => l.length);
    await Promise.all(Array.from({ length: Math.max(1, Math.min(8, Number(v.jobs ?? 3) || 1)) }, async () => {
      while (queue.length) { const only = queue.shift(); for (const n of await takePlates({ pagePath, out, only, gpu: v.gpu, browserPath: v.browser })) made.plates[n] = plateMark(pageMark, n); save(); }
    }));
  }
  const book = await bookFrom({ out }), missing = PLATE_NAMES.filter((n) => !book.pages.some((p) => p.plate === n));
  if (missing.length) console.log(`  not used: ${missing.join(', ')}`);
  const r = await print({ book, html: htmlOf(book, { out }), out, name: PDF_NAME, browserPath: v.browser, strict: !v.draft });
  const size = statSync(r.path).size;
  if (size > HEAVIEST) throw new Error(`${(size / 1e6).toFixed(1)} MB, over ${HEAVIEST / 1e6}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(1); });
