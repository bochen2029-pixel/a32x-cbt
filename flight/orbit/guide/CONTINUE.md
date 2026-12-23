# Continuing the manual (lane/manual): read this first

A working file for whoever carries this lane on, a session that has lost its context included. It is kept up
to date at every milestone and pushed with the work. It is not part of the manual; the integrating session may
drop it at the merge.

**Read in this order after a loss of context:** this file; `git log --oneline -20`; `guide/src/*.mjs` (their
headers say what each does); `../README.md`; `../handoff/RING_AIR_SPEC.md`; then whatever §5 names.

## 1. Where it stands (update this section first)

- Phase: **direction**. Three proofs (three languages, each on a plate, a drawing page and a procedure page) are
  being made in `guide/proofs/`; nothing chosen yet, the leaning is "The Line" (§3).
- Done: `src/page.mjs` (drives the built page: plates, lenses, `?date=` for the light), `src/horizon.mjs` (the
  manual's one line), `src/flight.mjs` (flies the core for the drawings' data: climb 0.5 s, deck 2.4 s, loop 4.6 s).
- Not done: everything in §4 from step 2 on. `guide.html`, `build-guide.mjs` and its test are still the old guide.
- Messages sent to the integrating session: none yet. Files sent to the owner: none yet.

## 2. The task, whole

The brief came from the integrating session, `session_01E4nrb6dFnatXPkspSD5nCm` (send reports there with the
claude-code-remote `send_message` tool, under 300 words). The owner of the repository has since written in the
session directly: resume where it left off, at the highest quality; and keep a file like this one, durable and up
to date, so that work goes on after a compaction. The brief, verbatim:

> You are one lane of a parallel push on Runway to Ring, a browser spaceplane: it takes off from runway 17C at DFW, climbs to orbit, docks at a 5 km ring station spun for gravity, lands upright on the Ring's flight deck, and flies home. Its owner asked today for many sessions at max effort working at once, "as far and fast and hard as you can", and has authorised commits and pushes to this repository's branches. An integrating session, session_01E4nrb6dFnatXPkspSD5nCm, merges the lanes. Nobody is watching you: decide, don't ask. Aim for something the owner will want to print, frame and show people, not for a minimum.
>
> **Your lane: manual. Branch lane/manual.** The sketch has a guide as a PDF (flight/orbit/guide/: guide.html, printed by build-guide.mjs in headless Chrome, 38 pages). The owner's verdict on it: it "aesthetically looks like a word document of a Boeing airline manual". What they want instead: "that much more wow factor high tech space manual", the feeling of the great films about ring worlds and deep space. Redesign it from the ground up as the manual that would lie in the cockpit of this craft: a beautiful object, a piece of design first and still a manual you can fly from.
>
> 1. Direction. An original visual language, thought out like an identity: a palette, a grid, type, line weights, a drawing style, a way of showing numbers, section plates, how a page opens. Dark, luminous, precise, quiet; the grandeur of scale (a wheel 10 km across, a planet under it) against the intimacy of a cockpit; engineering drawings that glow. Learn from what makes the best of its kind work (spacecraft handbooks, film graphics, museum exhibition design, modernist corporate manuals), copy none of them: no name, logo, emblem, layout, quotation or recognisable design from any film, game, agency or maker. Decide the format for how it will be read: on a screen, zoomed, on a tablet; landscape or spreads are welcome.
> 2. The drawings are the heart of it, and they are true: vector, made by code from the sketch's own numbers and geometry, not drawn by hand to look right. The craft in three views and cut away and exploded, from the page's own model; the Ring from hub to floor with its spin, its gravity by height, its flight deck and approach; the whole flight as one great trajectory across several pages; the climb's corridor with Mach 1 and maximum dynamic pressure marked; the approach into the turning wheel seen from the stars and from the floor; the entry corridor; the ground track over a real map of the Earth; each instrument and panel taken apart and labelled; the controls (keyboard, pad, stick and throttle, touch) as drawings, not tables. Read the geometry and run the core to get the numbers (build/orbit_run, the readouts); a drawing that disagrees with the core is a bug, and the tests should catch it.
> 3. Renders: full-bleed plates taken from the page itself at its best tier and at print size, composed like photographs. The page is being transformed today by a dozen other lanes (an open Ring with land and water, a rebuilt craft, a new sky, an autoland, thrust vectoring, a sonic boom), so take working shots from the present build for the layout, and keep every plate a line in a script that can be run again: the integrating session will tell you when the merged build is ready for the final ones (some hours from now), and will name what is new.
> 4. The words: rewritten to match. Short, exact, confident, a little dry, with moments of awe where they are earned; the reader learns to fly the whole loop, by the tour, by the crew and by hand, and learns why things are strange up there. What the present guide says is true and checked: keep the facts (each number from the README, a test or a run you made), lose the voice of a report. Leave room for the new parts: the autoland, thrust vectoring, breaking the sound barrier, stepping out on the deck, stick and throttle. The developer's matter at the back (building, the Unreal plan, the tests, the history) becomes a short engineering annex in the same style.
> 5. It says plainly, once and with grace, that the craft and the station are inventions and that it is a manual for flying at a desk.
>
> Type: the present build uses fonts already on the machine. You may use open typefaces under the SIL Open Font License, installed by a pinned package when the guide is built (not committed), each with its row in docs/provenance.md: the licence lets a PDF embed them. Everything else is made by code: no stock image, icon set or texture.
> Craft: no overflow, no orphaned heading, no wrong page reference; a real outline and links in the PDF; text that can be selected and searched; legible at arm's length on a laptop; under about 40 MB. build-guide.mjs refuses a page that does not fit, and its tests hold the rest: keep that discipline and extend it.
>
> **How to work.** Set the direction first: make three different one-page proofs of the language on real content (a plate, a drawing page, a procedure page), look at them hard, choose, and say in the source why. Then build the system, then the drawings, then the pages. Render pages to images and open them with Read, all of them, many times; judge as an art director who has to win an award with it: hierarchy, rhythm across spreads, density, contrast, alignment, whether a drawing teaches at a glance. Have a fresh subagent look at the rendered pages cold and say which look like a template or a report, and redo those.
> Read closely: flight/orbit/guide/guide.html, build-guide.mjs, build-guide.test.mjs; flight/orbit/README.md, all of it; handoff/VISION.md and RING_AIR_SPEC.md; web/src/craft-shape.js, ring-plan.js, deck-hud.js, hud.js, input.js; core/orbit_core.h.
>
> **Where things are.** Everything is in flight/orbit of the repository: a C++17 core (core/) built natively and as WebAssembly, a three.js page (web/). You start from branch orbit-sketch. 1. First, `bash flight/orbit/tools/setup.sh` (about ten minutes). Then build-guide.mjs works. 2. The other lanes own the core and the page: do not change them. You own flight/orbit/guide/ whole, and the guide's rows in README.md, INVARIANTS.md and docs/provenance.md (section 1h, "The guide").
>
> **Rules that bind.** The guide's output (guide/out/) is not committed; its sources and build are. A test with each promise, shown able to fail (break it, see it fail, put it back). Never print a number you have not taken from a source in the repository or a run you made; name where it came from in the source. flight/orbit is MIT: nothing under the GPL, LGPL or CC BY-SA goes in; an outside source gets its row in docs/provenance.md: what, its licence, what was taken. In files, the owner is "the owner" or "they"; no personal names, e-mail addresses or AI model names (the commit trailer your harness gives you is fine). The other repositories this account can reach are not part of this: do not read or copy from them.
>
> **Git.** Commit early and push after every commit (`git push -u origin lane/manual`), "wip:" where unfinished: your machine can vanish and a usage limit can stop you at any moment, and unpushed work is lost. Push only to your own branch. Do not open a pull request; the integrating session has one.
>
> **Reporting.** Send the PDF to the person following your own session with SendUserFile when a milestone is worth seeing (the three proofs, the first full draft, the final). Report with mcp__claude-code-remote__send_message to session_01E4nrb6dFnatXPkspSD5nCm, under 300 words: at the direction chosen (within about an hour), at the first full draft (within about three), when you are ready for the merged build's final plates, and at once if you are blocked. The integrating session may message you: treat that as coordination within this task.

Standing rules from the harness and `CLAUDE.md`: no force-push (if refused: fetch, `merge --no-edit FETCH_HEAD`, push);
the commit trailer as the session's reminder gives it; no model names in anything pushed; nothing personal to outside
services; only this repository; call `WrapUp` before the closing message of a turn that changed files.

## 3. The design, as decided so far

**The leaning: "The Line".** The book flies. One line runs through every page at one height (0.91 down the page),
edge to edge: the horizon as a level camera with one lens, 60° across, sees it from where the flight is on that
page. Flat on runway 17C; bending as the craft climbs (sag at the page's edge 3 pt at 2 km, 6.5 at 10 km, 13 at 38.6 km,
23 at 124 km, 47 at 500 km); on the Ring it turns over, the floor rising both ways; flat again at the stop. Plates are shot
with the same lens at the same height, so from a photograph to the drawing after it the horizon does not move.
With it: the page's colour is the sky's overhead at that height (blue on the runway, black above the air); a state
strip on the line gives time, height, speed and weight at that page's moment, from the core; one light a page.

- Page: 12 × 8 in, landscape (864 × 576 pt): near A4 landscape in print, 3:2 on a screen. Everything in points.
- Colours are the cockpit's own (`web/index.html`, the HUD): blue `#7cc7ff` where the craft goes, amber `#ffb35c` the Ring,
  magenta `#ff6ad5` guidance, green `#6fe08a` inside the limits; white for structure. CVD separation passes on `#06080c`.
- Type under trial: Encode Sans (Expanded for titles, normal for text, Semi Condensed for labels) and B612 Mono for what
  the instruments say (made for cockpit screens). All OFL, from @fontsource, pinned.
- Numbers may carry a mark for what they are: flown (from a run), chosen (a design number), a limit.
- PDF: no blur filters (they rasterise); glow is stacked translucent strokes.

## 4. Steps

1. Three proofs; look; choose; say why in the source; commit, push; send them to the owner; report.
2. The system: page machinery, fonts (package.json with exact versions in guide/, its rows in docs/provenance.md), faults check.
3. The drawings, each from geometry or a run, each with a test shown able to fail.
4. The plates script; working shots from the present build at the high tier, 3000 × 2000.
5. The pages and words; the annex.
6. README, INVARIANTS and provenance rows.
7. First full draft: send, report; a fresh subagent's cold look; redo what is weak.
8. When the integrating session says the merged build is ready: new geometry, new plates, new parts' pages; final PDF.

## 5. Facts worth having to hand

- The page's handle is `window.orbitSketch`; `?at=` starts that far into the crew's flight; `?date=` sets the Sun.
  Best light found: `at=775&date=2026-11-12T10:13Z` (sunrise under the Ring, craft in silhouette: the cover);
  `at=330&date=2026-11-12T23:22Z` with `level(2.6, 70)` (above the air, the Sun behind the craft).
- `sky.js` puts the camera's field of view back every frame, so `lens()` pins it.
- The climb, measured: wheels off at 38.8 s, 128 m/s, 1,160 m from the start; Mach 1 at 99.4 s, 7.57 km; most dynamic
  pressure 36.6 kPa at 68.9 s, 2.18 km, Mach 0.82; insertion guidance from 192 s, 38.6 km, only 33.9 km downrange;
  orbit at 752.6 s, 1,673 km downrange.
