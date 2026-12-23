// bind.mjs: the book made into a PDF. The typefaces go in from guide/node_modules by address, the page is laid out in
// headless Chrome, looked over by check.mjs, and printed with its outline, its links and its letters as letters. MIT.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Browser } from './outside.mjs';
import { RULES, inspect } from './check.mjs';
import { lineOf } from './horizon.mjs';

const here = dirname(fileURLToPath(import.meta.url));
// The families, and the names their files carry inside a PDF: a letter from any other face is one the family has not
// got, and the browser went and found it somewhere else on the machine.
export const FACES = [
  ['encode-sans-expanded', 'Encode Sans Expanded', [100, 200, 300]], ['encode-sans', 'Encode Sans', [400, 600]],
  ['encode-sans-semi-condensed', 'Encode Sans Semi Condensed', [400, 600]], ['b612', 'B612', [400]],
  ['jetbrains-mono', 'JetBrains Mono', [400]],   // what the screen and a file say in columns; and the instruments' Greek letters, which B612 has not got
];
export const EMBEDDED = /^(EncodeSans|B612|JetBrainsMono)/;

export function fontCss(dir = join(here, '..', 'node_modules')) {
  let css = '';
  for (const [pkg, family, weights] of FACES) {
    const files = join(dir, '@fontsource', pkg, 'files');
    if (!existsSync(files)) throw new Error(`no ${pkg}: npm ci in flight/orbit/guide first (build-guide.mjs does)`);
    for (const f of readdirSync(files)) {
      const m = f.match(/-(latin|latin-ext|greek)-(\d+)-normal\.woff2$/);
      if (!m || !weights.includes(Number(m[2]))) continue;
      const low = pkg === 'encode-sans-semi-condensed' && m[1] === 'latin';   // its superscripts 1 to 3 are drawn as inferiors: its sister's stand in for them
      if (low) css += `@font-face{font-family:"${family}";font-weight:${m[2]};unicode-range:U+00B2-00B3,U+00B9;src:url(${pathToFileURL(join(dir, '@fontsource', 'encode-sans', 'files', `encode-sans-latin-${m[2]}-normal.woff2`)).href}) format("woff2")}\n`;
      const range = low ? 'unicode-range:U+0000-00B1,U+00B4-00B8,U+00BA-00FF,U+2000-22FF;' : m[1] === 'latin' ? '' : m[1] === 'greek' ? 'unicode-range:U+0370-03FF;' : 'unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F;';
      css += `@font-face{font-family:"${family}";font-weight:${m[2]};${range}src:url(${pathToFileURL(join(files, f)).href}) format("woff2")}\n`;
    }
  }
  return css;
}
export const sheet = () => readFileSync(join(here, 'manual.css'), 'utf8');

export function pdfPages(bytes) { return (bytes.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length; }
export function pdfFonts(bytes) { return [...new Set([...bytes.toString('latin1').matchAll(/\/FontName\s*\/(?:[A-Z]{6}\+)?([A-Za-z0-9-]+)/g)].map((m) => m[1]))]; }

/** Lay the book out, look it over, and print it. Returns { pages, faults }; with strict, a fault stops it. */
export async function print({ book, html, out, name, browserPath, strict = true, log = console.log }) {
  const file = join(out, 'manual.html');
  writeFileSync(file, html);
  const lines = Object.fromEntries(book.pages.map((p) => { const y = lineOf(p.where); return [p.id, p.kind === 'plate' || p.bare ? null : Array.from({ length: 55 }, (_, i) => y(i * 16))]; }));
  const browser = await Browser.launch({ browser: browserPath });
  try {
    const page = await browser.page();
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1152, height: 768, deviceScaleFactor: 1, mobile: false });
    await page.goto(pathToFileURL(file).href, 120_000);
    await page.evaluate('Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => null))]).then(() => true)', 120_000);
    const faults = JSON.parse(await page.evaluate(`JSON.stringify((${inspect.toString()})(${JSON.stringify(RULES)}, ${JSON.stringify(lines)}))`, 120_000));
    for (const f of faults) log(`  fault: ${f}`);
    if (faults.length && strict) throw new Error(`the manual is not fit to print: ${faults.length} faults`);
    const r = await page.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, generateTaggedPDF: true, generateDocumentOutline: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 }, 300_000);
    const bytes = Buffer.from(r.data, 'base64'), path = join(out, name);
    writeFileSync(path, bytes);
    const pages = pdfPages(bytes), strays = pdfFonts(bytes).filter((f) => !EMBEDDED.test(f));
    if (pages !== book.pages.length) throw new Error(`the PDF has ${pages} pages and the book ${book.pages.length}`);
    if (strays.length) { const m = `letters from other typefaces: ${strays.join(', ')}`; if (strict) throw new Error(m); log(`  fault: ${m}`); faults.push(m); }
    log(`wrote ${path}: ${pages} pages, ${(bytes.length / 1e6).toFixed(1)} MB, ${faults.length} faults`);
    return { path, pages, faults };
  } finally { await browser.close(); }
}
