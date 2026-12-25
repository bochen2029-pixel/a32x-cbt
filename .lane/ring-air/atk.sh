#!/usr/bin/env bash
# builds the integrating session's attack against this tree's core in a scratch copy
set -euo pipefail
S=/tmp/claude-0/s/259030065648/scratchpad
QUICK=$S/quickw3 $S/wt/.lane/ring-air/quick.sh "orbit_run 1 2" > $S/atk_build.txt 2>&1 || { tail -5 $S/atk_build.txt; exit 1; }
if ! g++ -std=c++17 -O2 -I$S/wt/flight/orbit/core $S/wt/.lane/integration/attack.cpp $S/quickw3/build/liborbit_core.a -o $S/attack_now 2> $S/atk_err.txt; then head -5 $S/atk_err.txt; echo ATTACK BUILD FAILED; exit 1; fi
$S/attack_now "$@"
