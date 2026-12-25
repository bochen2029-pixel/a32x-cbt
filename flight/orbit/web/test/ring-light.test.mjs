// The Ring's shaders say of the Sun what the plain numbers say: ring-light.js's sunReach, run on a graphics card (or in
// software) at 4,096 places and Suns, against ring-sun.js's sunOver. And the air the shaders sample is the core's own
// table. Runs with flight/web's three.js; the first test is skipped without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { RF, ROUND, SPOKE_S } from '../src/ring-land.js';
import { AIR_TOP_M } from '../src/ring-air.js';
import { EDGE, sunOver } from '../src/ring-sun.js';

const here = dirname(fileURLToPath(import.meta.url)), require = createRequire(import.meta.url);
const three = join(here, '..', '..', '..', 'web', 'node_modules', 'three');
const why = !existsSync(join(three, 'build', 'three.module.js')) && `three.js is not at ${three}: npm ci in flight/web`;
let light = null, chromium = null;
if (!why) {
  register(`data:text/javascript,export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(pathToFileURL(join(three, 'build', 'three.module.js')).href)}, shortCircuit: true } : next(s, c); }`, import.meta.url);
  light = await import('../src/ring-light.js');
}
try { ({ chromium } = require('playwright')); } catch { /* not installed here */ }

test('the shaders\' Sun is the plain numbers\' Sun, at 4,096 places', { skip: why || (!chromium && 'Playwright is not installed'), timeout: 120000 }, async () => {
  const N = 64, D = Math.PI / 180, places = [];
  for (let i = 0; i < N * N; i++) {   // spread over the floor, a third of them about the spokes; the Sun up to 50 degrees out of the plane
    const s = i % 3 ? ((i * 0.6180339887) % 1) * ROUND : (i % 6) * SPOKE_S + (((i * 0.31) % 1) - 0.5) * 900, c = (((i * 0.7548776662) % 1) * 2 - 1) * 460, h = (i % 7) * 20;
    const el = (((i * 0.5698402909) % 1) * 2 - 1) * 50 * D, az = s / RF + Math.PI + (((i * 0.3819660112) % 1) * 2 - 1) * 1.6, r = RF - h;
    places.push({ p: [r * Math.sin(s / RF), c, r * Math.cos(s / RF)], d: [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)] });
  }
  const source = `#version 300 es
    precision highp float; precision highp int;
    #define texture2D texture
    out vec4 px;
    uniform sampler2D uP, uD;
    ${light.RING_LIGHT.replace('uniform vec3 uSun;', 'vec3 uSun;')}
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      uSun = texelFetch(uD, at, 0).xyz;
      float v = sunReach(texelFetch(uP, at, 0).xyz, EDGE);
      px = vec4(floor(v * 255.0) / 255.0, fract(v * 255.0), 0.0, 1.0);
    }`;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage();
    const got = await page.evaluate(({ N, source, P, S }) => {
      const gl = Object.assign(document.createElement('canvas'), { width: N, height: N }).getContext('webgl2');
      const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const prog = gl.createProgram();
      gl.attachShader(prog, shader(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2[3](vec2(-1), vec2(3, -1), vec2(-1, 3))[gl_VertexID], 0, 1); }'));
      gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, source));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      [['uP', P], ['uD', S]].forEach(([name, data], i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, new Float32Array(data));
        for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
        gl.uniform1i(gl.getUniformLocation(prog, name), i);
      });
      gl.viewport(0, 0, N, N);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = new Uint8Array(N * N * 4);
      gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return Array.from({ length: N * N }, (_, i) => px[i * 4] / 255);
    }, { N, source, P: places.flatMap((q) => [...q.p, 0]), S: places.flatMap((q) => [...q.d, 0]) });
    let part = 0, dark = 0;
    places.forEach((q, i) => {
      const want = sunOver(q.p, q.d);
      assert.ok(Math.abs(got[i] - want) < 0.03, `place ${i}: the shader ${got[i].toFixed(3)}, the numbers ${want.toFixed(3)}`);
      if (want > 0.02 && want < 0.98) part++; else if (want <= 0.02) dark++;
    });
    assert.ok(part > 60 && dark > 800 && dark < N * N - 800, `${dark} dark, ${part} partly shaded, ${N * N - dark - part} lit`);
  } finally { await browser.close(); }
});

test('the air the shaders sample is the table they are given, height for height, to the layer\'s top', { skip: why }, () => {
  assert.equal(light.AIR_TOP, AIR_TOP_M);
  const table = Float32Array.from({ length: 257 }, (_, i) => Math.cos((i / 256) * Math.PI / 2)), t = light.airTexture(table);
  for (let i = 0; i <= 256; i++) assert.ok(Math.abs(t.image.data[i * 4] / 255 - table[i]) <= 0.5 / 255 + 1e-6, `at ${i}`);
  assert.equal(t.image.width, 257);
  const source = light.RING_LIGHT;
  assert.ok(!/exp\(\s*-\s*h\b(?!\s*\*\s*mix)|8429|8430/.test(source), 'and no formula of its own for it');   // the mist thins with height by a law of its own (mix)
});
