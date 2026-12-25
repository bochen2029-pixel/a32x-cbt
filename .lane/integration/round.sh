#!/bin/bash
# build everything and run both suites; the core's in the background of the page's
cd /home/user/a32x-cbt/flight/orbit || exit 1; S=/tmp/claude-0/s/508311917994/scratchpad
source /home/user/toolchains/emsdk/emsdk_env.sh >/dev/null 2>&1
cmake -S . -B build >/dev/null && cmake --build build -j4 2>&1 | grep -E "warning|error"
emcmake cmake -S . -B build-wasm >/dev/null 2>&1; cmake --build build-wasm -j4 2>&1 | grep -E " error|undefined|warning:"
node web/tools/build.mjs --core build-wasm/orbit_core.js --core-js build-wasm/orbit_core_plain.js | tail -2
echo "hash $(build/orbit_run 10 760 | tail -1)"; date -u +%H:%M
(ctest --test-dir build -j2 > $S/ctest.log 2>&1; grep -E "tests passed|\*\*\*" $S/ctest.log | sort -u) &
($S/pages.sh /home/user/a32x-cbt/flight/orbit $S/logs-main > $S/pages-main.txt 2>&1; grep -v "^ok\|Done" $S/pages-main.txt; echo "$(grep -c '^ok' $S/pages-main.txt) page files green") &
wait; date -u +%H:%M; echo ROUND DONE
