// preview.mjs — the pictures in handoff/FIRST_DAY.md: what the plugin tells an engine to draw, drawn without one by
// tools/preview.cpp and packed as PNG files. MIT.
//
//     node flight/orbit/unreal/tools/preview.mjs <the built rtr_preview> <folder> [<folder of .glb files>]

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { png } from './export-shapes.mjs';

const [program, out, shapes] = process.argv.slice(2);
if (!program || !out) { console.error('node preview.mjs <rtr_preview> <folder> [<folder of .glb files>]'); process.exit(2); }
const temp = mkdtempSync(join(tmpdir(), 'rtr-preview-'));
try {
  process.stdout.write(execFileSync(program, [temp, ...(shapes ? [shapes] : [])]));
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(temp).filter((n) => n.endsWith('.ppm'))) {
    const b = readFileSync(join(temp, f)), end = b.indexOf('\n255\n') + 5, [w, h] = b.subarray(3, end - 5).toString().split(/\s+/).map(Number);
    const p = png(w, h, 3, (i, k) => b[end + 3 * i + k]);
    writeFileSync(join(out, f.replace('.ppm', '.png')), p);
  }
} finally { rmSync(temp, { recursive: true, force: true }); }
