#!/bin/bash
# the audit's landings on the core as built: still air, wind, and off; in about half a minute
cd /tmp/claude-0/s/508311917994/scratchpad/audit; W=/home/user/a32x-cbt/flight/orbit
for p in land1 landscan highscan; do g++ -O2 -std=c++17 -I$W/core -Iguard guard/$p.cpp $W/build/liborbit_core.a -o $p 2>&1 | grep error & done; wait
(timeout 55 ./landscan 1 60 1 1 > ls1.txt) & (timeout 55 ./landscan 61 60 1 1 > ls2.txt) & (timeout 55 ./landscan 1 60 1 1 6 > lsw.txt) & (timeout 55 ./land1 4 75 8 0 1 60 > l1.txt) & wait
for f in ls1 ls2 lsw; do tail -1 $f.txt; done; tail -1 l1.txt
