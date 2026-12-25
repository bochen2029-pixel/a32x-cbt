// The page's shaders are ones Direct3D can take. On Windows a browser hands them to its compiler, which works out a texture
// read's level of detail from the pixels beside it; inside a loop it can do that only by unrolling the loop, which may take
// minutes, and may be refused. So inside a loop a read names its level (textureLod, texelFetch), and nothing there asks for a
// derivative, neither in the loop itself nor in a function it calls. Read from the sources: nothing here runs on Windows. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const IMPLICIT = /\b(texture|texture2D|textureCube|dFdx|dFdy|fwidth)\s*\(/;

// from an opening brace's end to its closing one
function body(text, from) {
  let i = from, depth = 1;
  while (depth && i < text.length) { depth += (text[i] === '{') - (text[i] === '}'); i++; }
  return text.slice(from, i);
}

// Every loop in a module's GLSL that reads by the pixels beside it: 'function: reader, reader'.
export function implicitInLoops(source) {
  const glsl = [...source.matchAll(/`((?:[^`\\]|\\.)*)`/gs)].map((m) => m[1]).filter((b) => /\b(vec[234]|float|void)\b[^;]*\(/.test(b)).join('\n');
  const functions = new Map([...glsl.matchAll(/\b(?:float|int|vec[234]|void|bool|mat[234])\s+(\w+)\s*\([^)]*\)\s*\{/g)].map((m) => [m[1], body(glsl, m.index + m[0].length)]));
  const calls = (text, name) => new RegExp(`\\b${name}\\s*\\(`).test(text);
  const bad = new Set([...functions].filter(([, b]) => IMPLICIT.test(b)).map(([n]) => n));
  for (let grew = true; grew;) {
    grew = false;
    for (const [n, b] of functions) if (!bad.has(n) && [...bad].some((x) => calls(b, x))) { bad.add(n); grew = true; }
  }
  const found = [];
  for (const [name, b] of functions) {
    for (const m of b.matchAll(/\bfor\s*\([^{;]*;[^{;]*;[^{;]*?\)\s*(\{?)/g)) {
      const at = m.index + m[0].length, loop = m[1] ? body(b, at) : b.slice(at, b.indexOf(';', at) + 1);
      const readers = [...new Set([...loop.matchAll(new RegExp(IMPLICIT, 'g'))].map((r) => r[1])), ...[...bad].filter((x) => x !== name && calls(loop, x))];
      if (readers.length) found.push(`${name}: ${readers.join(', ')}`);
    }
  }
  return found;
}

test('inside a loop every texture read names its level', () => {
  const found = readdirSync(src).filter((f) => f.endsWith('.js')).flatMap((f) => implicitInLoops(readFileSync(join(src, f), 'utf8')).map((x) => `${f}, ${x}`));
  assert.deepEqual(found, []);
});

test('the scan sees one, in the loop or through a function it calls, and lets the named ones by', () => {
  const shader = (read, inner) => `const S = \`float haze(vec3 p) { return ${read}; } void main() { float a = 0.0; for (int i = 0; i < 8; i++) { a += ${inner}; } }\`;`;
  assert.deepEqual(implicitInLoops(shader('texture(uN, p).r', 'haze(q)')), ['main: haze']);
  assert.deepEqual(implicitInLoops(shader('1.0', 'texture2D(uN, q.xy).r')), ['main: texture2D']);
  assert.deepEqual(implicitInLoops(shader('1.0', 'fwidth(a)')), ['main: fwidth']);
  assert.deepEqual(implicitInLoops(shader('textureLod(uN, p, 0.0).r', 'haze(q) + texelFetch(uN, ivec3(0), 0).r')), []);
});
