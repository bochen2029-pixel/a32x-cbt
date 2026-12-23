#!/bin/bash
# look.sh <lane> [moments...]: a lane's branch built into a page and photographed beside the baseline, in a worktree of its own
set -e
R=/home/user/a32x-cbt; S=/tmp/claude-0/s/508311917994/scratchpad; L=$1; W=$S/wt/$L; shift; ONLY="$*"
git -C $R fetch -q origin lane/$L
if [ -d $W ]; then git -C $W checkout -q --detach origin/lane/$L; else git -C $R worktree add -q --detach $W origin/lane/$L; ln -s $R/flight/web/node_modules $W/flight/web/node_modules; fi
cd $W/flight/orbit
C=$R/flight/orbit/build-wasm
# the lane's own core if it has changed anything there against orbit-sketch's
if ! git diff --quiet origin/orbit-sketch HEAD -- core && [ "$CORE" = own ]; then source ~/toolchains/emsdk/emsdk_env.sh >/dev/null 2>&1; emcmake cmake -S . -B build-wasm >/dev/null 2>&1; cmake --build build-wasm -j3 2>&1 | grep -E " error" || true; C=$W/flight/orbit/build-wasm; fi
node web/tools/build.mjs --core $C/orbit_core.js --core-js $C/orbit_core_plain.js | tail -1
node $R/flight/orbit/tools/moments.mjs --page build-web/index.html --out $S/looks/$L --before $R/flight/orbit/build/moments/baseline --jobs ${JOBS:-2} ${ONLY:+--only ${ONLY// /,}} 2>&1 | grep -v "^  /"
git -C $W log -1 --format='%h %s'
