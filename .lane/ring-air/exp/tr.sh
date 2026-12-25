#!/usr/bin/env bash
# tr.sh <from-time> <every> attack-args...: the attack's flight, traced, on the library quickw3 has
S=/tmp/claude-0/s/259030065648/scratchpad
g++ -std=c++17 -O2 -I$S/wt/flight/orbit/core $S/attack_tr.cpp $S/quickw3/build/liborbit_core.a -o $S/attack_tr 2> $S/tr_err.txt || { head -5 $S/tr_err.txt; echo BUILD FAILED; exit 1; }
T0=$1 EV=$2 timeout 200 $S/attack_tr "${@:3}"
