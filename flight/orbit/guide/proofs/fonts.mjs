import { existsSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
export function faces(dir, list) {
  let css = '';
  for (const [pkg, family] of list) {
    const d = `${dir}/@fontsource/${pkg}/files`;
    if (!existsSync(d)) throw new Error(`no ${pkg}`);
    for (const f of readdirSync(d)) {
      const m = f.match(/-(latin|latin-ext)-(\d+)-(normal|italic)\.woff2$/);
      if (m && m[1] === 'latin') css += `@font-face{font-family:"${family}";font-weight:${m[2]};font-style:${m[3]};src:url(${pathToFileURL(`${d}/${f}`).href})}\n`;
    }
  }
  return css;
}
