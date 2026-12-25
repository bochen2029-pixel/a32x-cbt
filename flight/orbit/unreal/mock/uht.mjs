// uht.mjs — reads the plugin's headers as Unreal's own header tool would have to, and writes what the stand-in engine
// needs for each class: its StaticClass. This project's own; nothing of Epic's is in it or in what it writes. What it
// refuses is what a page of Epic's says the real tool refuses, where one is named, and otherwise what is known from use or
// is only the custom there (a bool's b, a Blueprint's function being public). It is stricter than the real tool in places,
// and knows less than it in most:
//
//   - a class marked UCLASS has GENERATED_BODY, its header includes <Header>.generated.h, and that is the last include
//     ("Objects in Unreal Engine", 5.8);
//   - its name begins with A where it comes from an actor and with U elsewhere, and is not used twice;
//   - a UPROPERTY is of a kind the reflection knows: no std::, no bare pointer to an object where the page asks for
//     TObjectPtr ("Object pointers in Unreal Engine", 5.8); one a Blueprint can read is not private;
//   - no UPROPERTY, UFUNCTION or UCLASS inside #if (the 5.7 release notes);
//   - every file is plain ASCII (Bridge/Api.h says why).
//
//     node mock/uht.mjs <the module's folder> <where to write>      also: import { check } from './uht.mjs'
//
// MIT.

import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : [p]; });

const KINDS = /^(?:bool|float|double|u?int(?:8|16|32|64)|FString|FName|FText|FVector|FVector2D|FQuat|FRotator|FTransform|FLinearColor|FColor|TObjectPtr<\w+>|TSubclassOf<\w+>|TArray<(?:FString|FName|int32|float|double|FVector|TObjectPtr<\w+>)>|void)$/;

// comments and strings blanked, lines kept
const bare = (text) => text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"/g, (m) => m.replace(/[^\n]/g, ' '));

// The classes of a header, and what is wrong with it.
export function check(name, text) {
  const wrong = [], classes = [];
  const lines = bare(text).split('\n'), raw = text.split('\n');
  const say = (i, what) => wrong.push(`${name}:${i + 1}: ${what}`);
  if (/[^\x00-\x7f]/.test(text)) say(raw.findIndex((l) => /[^\x00-\x7f]/.test(l)), 'a character that is not plain ASCII');
  if (!lines.some((l) => /^\s*UCLASS\b/.test(l))) return { classes, wrong };

  const stem = basename(name).replace(/\.h$/, '');
  const includes = raw.map((l, i) => [i, /^\s*#include\s+["<]([^">]+)[">]/.exec(l)]).filter(([, m]) => m).map(([i, m]) => [i, m[1]]);
  const at = includes.findIndex(([, f]) => f === `${stem}.generated.h`);
  if (at < 0) say(0, `no #include "${stem}.generated.h"`);
  else if (at !== includes.length - 1) say(includes[at + 1][0], `an include after ${stem}.generated.h, which must be the last`);
  if (!/^\s*#pragma once/m.test(text)) say(0, 'no #pragma once');

  let depth = 0, access = 'private', current = null, ifs = 0;
  for (let i = 0; i < lines.length; ++i) {
    const l = lines[i];
    if (/^\s*#\s*if/.test(l)) ++ifs;
    if (/^\s*#\s*endif/.test(l)) --ifs;
    const mark = /^\s*(UCLASS|UPROPERTY|UFUNCTION|USTRUCT|UENUM)\b/.exec(l);
    if (mark && ifs > 0) say(i, `${mark[1]} inside #if`);
    if (/^\s*UCLASS\b/.test(l)) {
      let j = i;
      while (j < lines.length && !/\bclass\b/.test(lines[j])) ++j;
      const m = /\bclass\s+(?:([A-Z][A-Z0-9]*_API)\s+)?(\w+)\s*:\s*public\s+(\w+)/.exec(lines[j] || '');
      if (!m) { say(i, 'a UCLASS that is not "class [X_API] Name : public Parent"'); continue; }
      current = { name: m[2], parent: m[3], line: j, body: -1, depth: depth };
      access = 'private';
      classes.push(current);
      if (!/^[UA]/.test(m[2])) say(j, `${m[2]} begins with neither U nor A`);
      if (/^A/.test(m[3]) !== /^A/.test(m[2])) say(j, `${m[2]} comes from ${m[3]}, and the one letter does not go with the other`);
    }
    const a = /^\s*(public|protected|private)\s*:/.exec(l);
    if (a) access = a[1];
    if (/^\s*GENERATED_BODY\(\)/.test(l)) {
      if (!current || current.body >= 0) say(i, 'a GENERATED_BODY of no class');
      else { current.body = i + 1; access = 'private'; }
    }
    if (mark && mark[1] === 'UPROPERTY') {
      if (!current || current.body < 0) say(i, 'a UPROPERTY before GENERATED_BODY');
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) ++j;
      const d = /^\s*(.+?)\s+(\w+)(\s*=\s*[^;]+)?;/.exec(lines[j] || '');
      if (!d) say(j, 'a UPROPERTY that declares nothing on the line after it');
      else {
        if (!KINDS.test(d[1])) say(j, `${d[2]} is a ${d[1]}, which is no kind of property`);
        if (d[1] === 'bool' && !/^b[A-Z]/.test(d[2])) say(j, `${d[2]}, a bool, does not begin with b`);
      }
      if (/Blueprint(ReadOnly|ReadWrite)/.test(raw[i]) && access === 'private' && !/AllowPrivateAccess/.test(raw[i])) say(i, 'private, and a Blueprint is to read it');
      if (/(EditAnywhere|VisibleAnywhere|EditDefaultsOnly|Blueprint)/.test(raw[i]) && !/Category\s*=/.test(raw[i])) say(i, 'shown, and in no Category');
    }
    if (mark && mark[1] === 'UFUNCTION') {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) ++j;
      const d = /^\s*(?:virtual\s+)?(\S+(?:<[^>]+>)?)\s+(\w+)\(([^)]*)\)/.exec(lines[j] || '');
      if (!d) say(j, 'a UFUNCTION that declares nothing on the line after it');
      else for (const t of [d[1], ...d[3].split(',').map((p) => p.trim().replace(/^const\s+/, '').replace(/[&\s]+\w+$/, '').trim()).filter(Boolean)]) if (!KINDS.test(t)) say(j, `${d[2]} deals in ${t}, which a Blueprint cannot`);
      if (/Blueprint/.test(raw[i]) && !/Category\s*=/.test(raw[i])) say(i, 'a Blueprint\'s, and in no Category');
      if (access !== 'public') say(i, `a ${access} function for a Blueprint`);
    }
    depth += (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length;
  }
  for (const c of classes) if (c.body < 0) say(c.line, `${c.name} has no GENERATED_BODY()`);
  return { classes, wrong };
}

// What GENERATED_BODY stands for in a header, and the file that makes the class known.
export function write(name, classes) {
  const stem = basename(name).replace(/\.h$/, '');
  let h = `// Written by mock/uht.mjs for the stand-in engine. Not for Unreal.\n#pragma once\n#include "UObject/ObjectMacros.h"\n#undef MOCK_FILE\n#define MOCK_FILE ${stem}_h\n`;
  let c = `// Written by mock/uht.mjs for the stand-in engine. Not for Unreal.\n#include "${stem}.h"\n#include "UObject/Object.h"\n`;
  for (const k of classes) {
    h += `#define ${stem}_h_${k.body}_BODY \\\npublic: \\\n\tusing Super = ${k.parent}; \\\n\tusing ThisClass = ${k.name}; \\\n\tstatic UClass* StaticClass(); \\\n\tvirtual UClass* GetClass() const override { return StaticClass(); } \\\nprivate:\n`;
    c += `UClass* ${k.name}::StaticClass() { static UClass C(L"${k.name}", Super::StaticClass(), []() -> UObject* { return new ${k.name}; }); return &C; }\n`;
  }
  return { h, c };
}

// Every header of a module; the plain files too, for their ASCII.
export function module(dir) {
  const wrong = [], made = [], seen = new Map();
  for (const f of files(dir).sort()) {
    if (!/\.(h|cpp|cs|uplugin|uproject)$/.test(f)) continue;
    const text = readFileSync(f, 'utf8'), name = relative(dir, f);
    if (!/\.h$/.test(f)) { if (/[^\x00-\x7f]/.test(text)) wrong.push(`${name}: a character that is not plain ASCII`); continue; }
    const { classes, wrong: w } = check(name, text);
    wrong.push(...w);
    for (const c of classes) {
      if (seen.has(c.name.slice(1))) wrong.push(`${name}: ${c.name} and ${seen.get(c.name.slice(1))} are one name to the engine`);
      seen.set(c.name.slice(1), c.name);
    }
    if (classes.length) made.push({ name, classes });
  }
  return { wrong, made };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir, out] = process.argv.slice(2);
  if (!dir || !out) { console.error('node mock/uht.mjs <the module\'s folder> <where to write>'); process.exit(2); }
  const { wrong, made } = module(dir);
  for (const w of wrong) console.error(w);
  if (wrong.length) process.exit(1);
  mkdirSync(out, { recursive: true });
  const put = (f, text) => { let old = null; try { old = readFileSync(f, 'utf8'); } catch {} if (old !== text) writeFileSync(f, text); };
  for (const m of made) {
    const stem = basename(m.name).replace(/\.h$/, ''), { h, c } = write(m.name, m.classes);
    put(join(out, `${stem}.generated.h`), h);
    put(join(out, `${stem}.gen.cpp`), c);
  }
  // one file that brings in the rest, so that a build need not know their names
  put(join(out, 'all.gen.cpp'), made.map((m) => `#include "${basename(m.name).replace(/\.h$/, '')}.gen.cpp"\n`).join(''));
  console.log(`${made.length} headers with classes: ${made.flatMap((m) => m.classes.map((c) => c.name)).join(', ')}`);
}
