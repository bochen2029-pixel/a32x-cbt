#!/usr/bin/env bash
# Builds an experiment (scratchpad exp/<name>.cpp, against ringfly.h) with the working tree's core, and runs it: exp.sh <name> [arguments]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; pad=/tmp/claude-0/s/259030065648/scratchpad
"$here/quick.sh" "orbit_run 700 1" > /dev/null
name="$1"; shift
g++ -std=c++17 -O2 "$pad/exp/$name.cpp" "$pad/quick/build/liborbit_core.a" -o "$pad/exp/$name"
"$pad/exp/$name" "$@"
