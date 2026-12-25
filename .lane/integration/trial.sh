#!/bin/bash
# trial.sh "<lanes>": orbit-sketch with those lanes merged in a throwaway worktree, built (WebAssembly and the page; NATIVE=1 also native)
R=/home/user/a32x-cbt; S=/tmp/claude-0/s/508311917994/scratchpad; W=$S/wt/trial
git -C $R fetch -q origin '+refs/heads/lane/*:refs/remotes/origin/lane/*'; cd $W && git merge --abort 2>/dev/null; git checkout -q -f --detach origin/orbit-sketch && git clean -q -fd -e flight/web/node_modules -e flight/orbit/build -e flight/orbit/build-wasm -e flight/orbit/build-web
[ -e flight/web/node_modules ] || ln -s $R/flight/web/node_modules flight/web/node_modules
for l in $1; do if git -c user.name=trial -c user.email=trial@localhost merge -q --no-edit origin/lane/$l >/dev/null 2>&1; then printf '%s %s\n' "$l" "$(git log -1 --format=%h origin/lane/$l)"; elif [ "$(git diff --name-only --diff-filter=U)" = flight/orbit/CMakeLists.txt ]; then git checkout -q --ours flight/orbit/CMakeLists.txt; git add flight/orbit/CMakeLists.txt; git -c user.name=trial -c user.email=trial@localhost commit -q --no-edit; echo "$l $(git log -1 --format=%h origin/lane/$l) (the build's list found, not merged)"; else echo "$l: CONFLICT $(git diff --name-only --diff-filter=U | tr '\n' ' ')"; git merge --abort; fi; done
cd flight/orbit; source /home/user/toolchains/emsdk/emsdk_env.sh >/dev/null 2>&1
python3 -I - <<'PY'
import re
h=open('core/orbit_boom.h').read(); h=re.sub(r'/\*[\s\S]*?\*/','',h); h=re.sub(r'//.*','',h)
b=h[h.index('OC_BOOM_MACH = 0'):h.index('OC_BOOM_COUNT')]
camel=[re.sub(r'_([a-z0-9])',lambda m:m.group(1).upper(),re.sub(r'_(DEG|M)$','',n).lower()) for n in re.findall(r'\bOC_BOOM_([A-Z0-9_]+)\b',b)]
p='web/src/boom-hud.js'; s=open(p).read(); m=re.search(r"export const BOOM_OUT = \[([^\]]*)\];",s)
if m and len(re.findall(r"'",m.group(1)))//2 != len(camel): s=s.replace(m.group(0),"export const BOOM_OUT = "+repr(camel)+";"); open(p,'w').write(s); print('boom-hud.js: names patched for the trial')
PY
(emcmake cmake -S . -B build-wasm >/dev/null 2>&1; cmake --build build-wasm -j${J:-3} 2>&1 | grep -E " error|undefined" | head) & [ "$NATIVE" = 1 ] && (cmake -S . -B build -DCMAKE_BUILD_TYPE=Release >/dev/null 2>&1; cmake --build build -j2 2>&1 | grep -E "warning|error" | head; build/orbit_run 10 760 | tail -1) & wait
node web/tools/build.mjs --core build-wasm/orbit_core.js --core-js build-wasm/orbit_core_plain.js | tail -1
