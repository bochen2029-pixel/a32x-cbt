#!/usr/bin/env bash
# Sets a fresh Linux machine up to build and test the orbit sketch: the pinned Emscripten (docs/provenance.md,
# 2b, by its commit), the page's packages (three.js and esbuild, by the lockfile), then the core natively and as
# WebAssembly, and the page. What is there already is kept, so it is safe to run again. MIT.
#
#   bash flight/orbit/tools/setup.sh [folder for the toolchain, default ~/toolchains] [--no-build]
#
# Needs git, cmake 3.25 or later, ninja, a C++17 compiler, node 22 and python3. About ten minutes and 2 GB the
# first time. Then, for a shell that builds WebAssembly: source <folder>/emsdk/emsdk_env.sh
set -euo pipefail

PIN=35ff8a6d150541276abbc6bae512ca90bcfbe220   # emscripten-core/emsdk, release 6.0.12
RELEASE=6.0.12
orbit="$(cd "$(dirname "$0")/.." && pwd)"
tools="$HOME/toolchains"
build=1
for a in "$@"; do
  if [ "$a" = --no-build ]; then build=0; else tools="$a"; fi
done

if [ ! -f "$tools/emsdk/upstream/emscripten/emcc" ]; then
  echo "setup: Emscripten $RELEASE into $tools/emsdk"
  mkdir -p "$tools"
  [ -d "$tools/emsdk/.git" ] || git init -q "$tools/emsdk"
  git -C "$tools/emsdk" fetch -q --depth 1 https://github.com/emscripten-core/emsdk.git "$PIN"
  git -C "$tools/emsdk" checkout -q FETCH_HEAD
  "$tools/emsdk/emsdk" install "$RELEASE"
  "$tools/emsdk/emsdk" activate "$RELEASE"
fi

# three.js and esbuild: flight/web's in a32x-cbt, the root's own in a repository split from it (tools/standalone.mjs)
packages="$orbit"
[ -f "$orbit/../web/package-lock.json" ] && packages="$(cd "$orbit/../web" && pwd)"
if [ ! -d "$packages/node_modules/three" ]; then
  echo "setup: npm ci in $packages"
  (cd "$packages" && npm ci --no-audit --no-fund)
fi
[ "$build" = 1 ] || exit 0

echo "setup: the core natively"
cmake -S "$orbit" -B "$orbit/build" -G Ninja -DCMAKE_BUILD_TYPE=Release > /dev/null
cmake --build "$orbit/build" | tail -1
echo "setup: the core as WebAssembly"
# shellcheck disable=SC1091
source "$tools/emsdk/emsdk_env.sh" > /dev/null 2>&1
emcmake cmake -S "$orbit" -B "$orbit/build-wasm" -G Ninja -DCMAKE_BUILD_TYPE=Release > /dev/null
cmake --build "$orbit/build-wasm" | tail -1
echo "setup: the page"
node "$orbit/web/tools/build.mjs" --core "$orbit/build-wasm/orbit_core.js" --core-js "$orbit/build-wasm/orbit_core_plain.js"
"$orbit/build/orbit_run" 10 760 | tail -1
echo "setup: done. Tests: ctest --test-dir $orbit/build -j4, the same in build-wasm, then node --test over web/test, one file at a time"
