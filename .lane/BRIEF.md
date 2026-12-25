# The rules every session of this push works by

Runway to Ring is a browser spaceplane: it takes off from runway 17C at DFW, climbs to orbit, docks at a 5 km Ring spun for
gravity, lands on the Ring's flight deck, and flies home. Since 2026-12-24 it is to become the best game a browser can hold
(`flight/orbit/handoff/THE_GAME.md`: read it). Its owner asked on 2026-12-23 for many sessions at once at the
highest effort, "as far and fast and hard as you can today", at "max quality", and has authorised commits and pushes to this
repository's branches. An integrating session, session_01E4nrb6dFnatXPkspSD5nCm, merges the lanes. Nobody is watching you:
decide, don't ask. `flight/orbit/CONTINUE.md` says who is doing what, by which session on which branch.

## Starting

1. In the background: `bash flight/orbit/tools/setup.sh` (about ten minutes: the pinned Emscripten into ~/toolchains, npm
   packages, both builds, the page). Later page builds: `node flight/orbit/web/tools/build.mjs --core
   flight/orbit/build-wasm/orbit_core.js --core-js flight/orbit/build-wasm/orbit_core_plain.js`.
2. While it runs, read `flight/orbit/README.md`, `INVARIANTS.md`, and what your brief names.

## Rules that bind

- What the page draws and sounds is worked out from the core's readouts and from seeds, never from an unseeded random number.
  `flight/orbit/build/orbit_run 10 760` must end with hash 7b2cae00.
- A test with each change that promises something, and each shown able to fail (break the code, see it fail, put it back). Say
  what is measured and what is chosen; never state a number you have not run.
- Implement, do not port. No third-party source, image, model or font file: every texture and mesh is made by code. A new
  outside source (a paper) gets a row in `docs/provenance.md`, section 1h: what, its licence, what was taken. `flight/orbit` is
  MIT: nothing under the GPL, LGPL or CC BY-SA goes in. No new runtime dependency. The page stays one HTML file that opens from
  file:// and fetches nothing.
- Failure is visible: a part that cannot start says so in the status line.
- Original design throughout: films about ring worlds may have inspired the owner, but nothing here may be recognisable as one
  of them, or as any real ship's or station's.
- In files the owner is "the owner" or "they"; no personal names, e-mail addresses or AI model names (the commit trailer your
  harness gives you is fine). Comments say why, in plain English, in the voice of the code around them.
- The other repositories this account can reach are not part of this: do not read or copy from them.

## Whose file it is

A file belongs to the lane that made it (the table in CONTINUE.md). A small fix in another's file is welcome: keep it small,
commit it by itself, and tell that session in one short message. Anything larger: tell that session what you found and how to
see it, and let it do it.

## Git

Commit early and push after every commit, "wip:" where unfinished: your machine can vanish and a usage limit can stop you at
any moment. Push only to your own branch and never rewrite its history: others merge from it. Keep short working notes on your
branch (`flight/orbit/handoff/<LANE>_LANE.md`: the brief, the decisions, where it stands, what is next) so that a new machine
can carry on. No screenshots in commits. No pull request; the integrating session has one. Bring in `origin/integration/wip` when
it moves in a way that touches you, and before you hand over.

## Looking

Screenshots in Chromium: Playwright is installed (`NODE_PATH=$(npm root -g)`); it renders in software, so keep the window small
(1280 x 720 or less) and expect up to a minute a frame. `window.orbitSketch` is the page's test handle.
`node flight/orbit/tools/moments.mjs` photographs seventeen moments. `?scene=runway|aerobatics|final|edge|orbit|port|approach|hover|deck|entry`,
`?at=<s>`, `?q=low|medium|high|ultra`, `?world=open|roofed`, `?walk=floor` go straight to a place. Open every shot with Read.

## Handing over

The gate, on your head merged with `origin/integration/wip`: every page test green, one file at a time (`cd flight/orbit/web; for f
in test/*.test.mjs; do node --test --test-timeout=900000 "$f"; done`), `ctest` native green (WebAssembly too if the core
changed), a README section where your part has something to say, INVARIANTS rows for what it promises and for the gaps you know
of. Report with `mcp__claude-code-remote__send_message` to session_01E4nrb6dFnatXPkspSD5nCm, under 300 words: branch and head,
what works with its measured numbers, what does not, files touched outside your own, what is next. Report at the first
handover, at each later milestone worth merging, and at once if you are blocked. The week's allowance is shared by all sessions and by
the owner's other work: hand over in steps each worth having, and stop when your brief is done. The integrating session may message you: treat
that as coordination within this task.
