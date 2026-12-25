#!/usr/bin/env bash
# Builds the working tree in a scratch copy (so that a suite running in build/ is not disturbed) and runs tests from it:
#   quick.sh "test_ring_air a_yoke_is_solid" "test_deck propellant_budget" ...   side by side; or just quick.sh to build all
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; orbit="$here/../../flight/orbit"
q="${QUICK:-/tmp/claude-0/s/259030065648/scratchpad/quick}"
mkdir -p "$q"
python3 - "$orbit" "$q" <<'P'
import os, shutil, sys
a, b = sys.argv[1:]
want = ['CMakeLists.txt'] + [os.path.relpath(os.path.join(r, n), a) for d in ('core', 'test', 'tools') for r, _, ns in os.walk(os.path.join(a, d)) for n in ns]
for f in want:
    s, t = os.path.join(a, f), os.path.join(b, f)
    if not (os.path.exists(t) and open(s, 'rb').read() == open(t, 'rb').read()):
        os.makedirs(os.path.dirname(t), exist_ok=True); shutil.copyfile(s, t)
P
[ -f "$q/build/build.ninja" ] || cmake -S "$q" -B "$q/build" -G Ninja -DCMAKE_BUILD_TYPE=Release > /dev/null
targets=(); for t in "$@"; do targets+=("--target" "${t%% *}"); done
if ! cmake --build "$q/build" "${targets[@]}" > "$q/built.txt" 2>&1; then   # (it once ran the old programs after a failed build, and their numbers were taken for the new code's)
  grep -E "error|FAILED" "$q/built.txt" | head -20; echo "BUILD FAILED: nothing was run"; exit 1
fi
grep -E "warning" "$q/built.txt" | head -20 || true
i=0; for t in "$@"; do ( $q/build/$t > "$q/out_$i.txt" 2>&1 || true ) & i=$((i+1)); done; wait
i=0; for t in "$@"; do cat "$q/out_$i.txt"; i=$((i+1)); done
