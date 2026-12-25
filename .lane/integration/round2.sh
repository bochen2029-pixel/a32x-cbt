#!/bin/bash
# round.sh for any checkout: build everything, both suites, and what they said, in a folder of its own: round2.sh <orbit> <folder> [ctest's -j]
O=$1; D=$2; J=${3:-2}; S=/tmp/claude-0/s/508311917994/scratchpad; mkdir -p $D; cd $O || exit 1
source /home/user/toolchains/emsdk/emsdk_env.sh >/dev/null 2>&1
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release >/dev/null && cmake --build build -j4 2>&1 | grep -E "warning|error"
emcmake cmake -S . -B build-wasm >/dev/null 2>&1; cmake --build build-wasm -j4 2>&1 | grep -E " error|undefined|warning:"
node web/tools/build.mjs --core build-wasm/orbit_core.js --core-js build-wasm/orbit_core_plain.js | tail -1
echo "hash $(build/orbit_run 10 760 | tail -1)"; date -u +%H:%M
[ "$4" = build ] && exit 0
(ctest --test-dir build -j$J > $D/ctest.log 2>&1; grep -E "tests passed|\*\*\*" $D/ctest.log | sort -u) &
($S/pages.sh $O $D/logs > $D/pages.txt 2>&1; grep -v "^ok\|Done" $D/pages.txt; echo "$(grep -c '^ok' $D/pages.txt) page files green") &
wait; date -u +%H:%M; echo ROUND DONE
