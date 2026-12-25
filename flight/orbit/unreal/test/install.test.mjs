// The PC's two scripts (tools/Install-Plugin.ps1, tools/Test-Plugin.ps1), run by PowerShell where there is one, against
// a folder that stands for an installed engine: its Build.bat and UnrealEditor-Cmd.exe are shell scripts that write down
// what they were asked. It shows what is copied where, that nothing of the owner's is lost, and that a failure is said.
// What it cannot show: Windows' own paths and registry. MIT.
//
//     node --test flight/orbit/unreal/test/install.test.mjs

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';

const UNREAL = join(dirname(fileURLToPath(import.meta.url)), '..'), CORE = join(UNREAL, '..', 'core');
const posh = ['pwsh', 'powershell'].find((p) => spawnSync(p, ['-NoProfile', '-Command', 'exit 0']).status === 0);
const skip = posh ? false : 'no PowerShell here';
let T, engine;

const run = (script, ...args) => {
  const r = spawnSync(posh, ['-NoProfile', '-File', join(UNREAL, 'tools', script), ...args], { encoding: 'utf8', timeout: 120000 });
  return { code: r.status, text: r.stdout + r.stderr };
};
const sh = (path, body) => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, `#!/bin/sh\n${body}\n`); chmodSync(path, 0o755); };

before(() => {
  if (skip) return;
  T = mkdtempSync(join(tmpdir(), 'rtr-install-'));
  engine = join(T, 'UE_5.8');
  sh(join(engine, 'Engine/Build/BatchFiles/Build.bat'), `printf '%s\\n' "$@" > "${T}/built.txt"\n[ -f "${T}/break" ] && { echo "C:/x/RtrSim.cpp(12): error C2065: 'nonsense': undeclared identifier"; echo "more"; exit 6; }\necho "Result: Succeeded"`);
  sh(join(engine, 'Engine/Binaries/Win64/UnrealEditor-Cmd.exe'), `case "$*" in
*RtrFly*) printf '%s\\n' "[2026.12.24-10.00.00:000][  0]LogRunwayToRing: Display: PROVED: the crew flies to orbit in this build." "  good  the orbit: 500.0 by 501.2 km" ; [ -f "${T}/break" ] && exit 1; exit 0;;
*Automation*) for t in CrewToOrbit TurnsAreTheEngines EveryKeyIsOneOfTheEngines; do echo "[x]LogAutomationController: Display: Test Completed. Result={Success} Name={$t} Path={RunwayToRing.$t}"; done;; esac`);
  writeFileSync(join(engine, 'Engine/Build/Build.version'), '{"MajorVersion": 5, "MinorVersion": 8, "PatchVersion": 1}');
});
after(() => { if (T) rmSync(T, { recursive: true, force: true }); });

const has = (root, ...parts) => existsSync(join(root, ...parts));

test('a new project has the plugin and every file of the core in it, and is built by its name', { skip }, () => {
  const to = join(T, 'RingFlight'), r = run('Install-Plugin.ps1', '-New', to, '-Engine', engine, '-Build');
  assert.equal(r.code, 0, r.text);
  for (const f of ['RingFlight.uproject', 'Config/DefaultEngine.ini', 'Source/RingFlightEditor.Target.cs', 'Plugins/RunwayToRing/RunwayToRing.uplugin', 'Plugins/RunwayToRing/Source/RunwayToRing/RunwayToRing.Build.cs']) assert.ok(has(to, f), f);
  const inside = join(to, 'Plugins/RunwayToRing/Source/ThirdParty/OrbitCore');
  for (const f of readdirSync(CORE).filter((n) => /\.(cpp|h)$/.test(n))) assert.deepEqual(readFileSync(join(inside, f)), readFileSync(join(CORE, f)), f);
  assert.deepEqual(readFileSync(join(T, 'built.txt'), 'utf8').trim().split('\n'), ['-Target=RingFlightEditor Win64 Development', `-Project=${join(to, 'RingFlight.uproject')}`]);
  assert.match(r.text, /its version: 5\.8\.1/);
  assert.match(r.text, /press Play/);
});

test('installed again, the plugin that was there is moved and not lost', { skip }, () => {
  const to = join(T, 'RingFlight'), mine = 'Plugins/RunwayToRing/Source/RunwayToRing/Private/Mine.cpp';
  writeFileSync(join(to, mine), '// the owner\'s own\n');
  const r = run('Install-Plugin.ps1', '-New', to, '-Engine', engine);
  assert.equal(r.code, 0, r.text);
  assert.ok(!has(to, mine), 'the old file is among the new ones');
  const kept = readdirSync(join(to, 'Saved')).filter((n) => n.startsWith('RunwayToRing-before-'));
  assert.equal(kept.length, 1);
  assert.equal(readFileSync(join(to, 'Saved', kept[0], 'Source/RunwayToRing/Private/Mine.cpp'), 'utf8'), '// the owner\'s own\n');
});

test('a project there is keeps what it had, and is told of the plugin once', { skip }, () => {
  const root = join(T, 'Mine'), up = join(root, 'Mine.uproject');
  mkdirSync(join(root, 'Content'), { recursive: true });
  const was = { FileVersion: 3, EngineAssociation: '5.8', Plugins: [{ Name: 'ModelingToolsEditorMode', Enabled: true, TargetAllowList: ['Editor'] }], Custom: { Deep: { Deeper: { Still: [1, 2] } } } };
  writeFileSync(up, JSON.stringify(was, null, '\t'));
  for (let i = 0; i < 2; ++i) {
    const r = run('Install-Plugin.ps1', '-Project', up, '-Engine', engine);
    assert.equal(r.code, 0, r.text);
    const now = JSON.parse(readFileSync(up, 'utf8').replace(/^\ufeff/, ''));
    assert.deepEqual(now, { ...was, Plugins: [...was.Plugins, { Name: 'RunwayToRing', Enabled: true }] });
  }
  assert.deepEqual(JSON.parse(readFileSync(`${up}.before`, 'utf8')), was);
  // it has no target of its own to build, and says what to do instead
  const r = run('Install-Plugin.ps1', '-Project', up, '-Engine', engine, '-Build');
  assert.equal(r.code, 1);
  assert.match(r.text, /STOPPED: the project has no Source.MineEditor\.Target\.cs/);
});

test('what would go wrong is said before anything is touched', { skip }, () => {
  const other = join(T, 'Letters');
  mkdirSync(other);
  writeFileSync(join(other, 'home.txt'), 'a letter');
  const refused = (re, ...a) => { const r = run('Install-Plugin.ps1', ...a); assert.equal(r.code, 1, r.text); assert.match(r.text, re); };
  refused(/is something else/, '-New', other, '-Engine', engine);
  assert.deepEqual(readdirSync(other), ['home.txt']);
  refused(/long path/, '-New', join(T, 'x'.repeat(90)), '-Engine', engine);
  refused(/say one of/, '-Engine', engine);
  refused(/there is no/, '-Project', join(T, 'none.uproject'), '-Engine', engine);
  refused(/no Engine/, '-New', join(T, 'Fresh'), '-Engine', T);
  const r = run('Install-Plugin.ps1', '-New', join(T, 'Fresh'), '-Engine', engine, '-Check');
  assert.equal(r.code, 0, r.text);
  assert.ok(!existsSync(join(T, 'Fresh')), '-Check made something');
});

test('a build that fails shows its first error and where the rest is', { skip }, () => {
  writeFileSync(join(T, 'break'), '');
  try {
    const r = run('Install-Plugin.ps1', '-New', join(T, 'RingFlight'), '-Engine', engine, '-Build');
    assert.equal(r.code, 1, r.text);
    assert.match(r.text, /error C2065: 'nonsense'/);
    assert.match(r.text, /RunwayToRing-build\.log/);
    const t = run('Test-Plugin.ps1', '-Project', join(T, 'RingFlight/RingFlight.uproject'), '-Engine', engine);
    assert.equal(t.code, 1, t.text);
    assert.match(t.text, /not proved/);
  } finally { rmSync(join(T, 'break')); }
});

test('the proof and the tests are read out of the engine\'s log', { skip }, () => {
  const r = run('Test-Plugin.ps1', '-Project', join(T, 'RingFlight/RingFlight.uproject'), '-Engine', engine);
  assert.equal(r.code, 0, r.text);
  assert.match(r.text, /PROVED: the crew flies to orbit/);
  assert.match(r.text, /All well/);
});
