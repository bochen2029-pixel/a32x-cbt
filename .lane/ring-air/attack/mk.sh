#!/usr/bin/env bash
# mk.sh name : builds name.cpp against the scratch library
set -e
cd /tmp/claude-0/s/259030065648/scratchpad/attack
g++ -std=c++17 -O2 -I quick "$1.cpp" quick/build/liborbit_core.a -o "$1"
