# Continuing the manual (lane/manual): read this first

A working file for whoever carries this lane on, a session that has lost its context included. It is kept up
to date at every milestone and pushed with the work. It is not part of the manual; the integrating session may
drop it at the merge.

**Read in this order after a loss of context:** this file; `git log --oneline -20`; `guide/src/*.mjs` (their
headers say what each does); `../README.md`; `../handoff/RING_AIR_SPEC.md`; then whatever §5 names.

## 1. Where it stands (update this section first)

Last refreshed 2026-12-23 21:55 UTC.

- **Direction: chosen.** "The Line" (§3). The two not chosen and the reasons are in the head of `src/manual.css`; all three
  are in `proofs/`. The proofs were sent to the owner and the choice reported to the integrating session.
- **System: built.** `src/` (each file's header says what it does): `horizon` (the line), `pen` and `chart` (drawing),
  `book` (pages), `check` (what a page may not do, asked in the browser), `bind` (fonts, print, checks of the PDF),
  `flight` and `facts` (the core flown; `facts()` gives `F` flights, `K` constants, `E` moments; `cite()` stops the build if the
  README does not say a thing), `geo` (real coastlines), `page` (drives the built page), `plates` (the photographs, one
  line each), `panels` (the page's instruments read off its canvases as vectors), `ring-art` (the wheel and the band).
- **Parts written:** front (4 pages), cockpit (8), climb (11), ring (12), aboard (4), home (8). **Not yet:** craft, annex.
  `src/manual.mjs` has the order; a part whose file is missing is left out.
- **Known faults, from looking at the pages** (fix, look again, strike out):
  - contents: the curve should stand on the line; its page number is hit; needs every part to exist. reading: its
    `now` is typed in, take it from the track.
  - ways: two keys overlap. readouts: three-line explanations touch the rules. pad: the bottom paragraph meets "left stick".
    touch: the title is over the phone. director: two labels meet. map: the page's number table must be filtered out.
  - takeoff: the page number meets flag 3. corridor: labels on lines; the crew eases the throttle too. mach1: rings run
    through the words, and three claims need a source. push, toscale: labels on lines. end1 to end4: "0 min" cut at the
    page's edge, "1 g" on the trace, names overlapping over Australia, flags through their own second line.
  - hubfloor: two labels in one place, "in the lobby" on its line. rendezvous: the speed chart lies across the path; the
    1-minute dots are uneven; a link needs the cockpit part. dockhand: a label meets step 1. deck: the plan is the whole
    page and runs through the title: draw it smaller. twice: text too near the title. deckhand: pads 2 and 3 show beyond the
    first. spoke: "the lobby" is far from it, the 5 min row is on the line. crooked: the words lie across the circles.
    onfoot: two labels on the line. entry: labels on limits. glide: the plan is small, the scale bar crosses it.
    final: two leaders miss the diamonds.
- **To write:** craft (a plate, three views, cut away, apart, `drive`), annex, stick and throttle, and the new parts as
  their lanes merge (autoland, thrust vectoring, the sound barrier, stepping out on the deck, start points).
- **To do after that:** `build-guide.mjs` rewritten round `src/`, its test extended, the old `guide.html` removed; rows in
  README, INVARIANTS and provenance; first full draft to the owner and the integrator; a fresh pair of eyes; redo.

**Running it.** `cd guide && npm ci` (typefaces). While working, three small scripts of this shape are enough (they lived
in a scratch folder): import `facts`, `manual`, `print` from `src/`, lay out only the parts wanted with `loose: true`, print
to `guide/out/dev.pdf`, `pdftoppm -r 100 -png`, and open the images. `takePlates({pagePath, out, only})` retakes named
plates; `readPanels({pagePath, only})` reads named instruments into `out/panels.json`. Flying is 8 s and cached.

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

## 3. The design

**"The Line".** The book flies. One line runs through every page at one height (0.91 down the page), edge to edge: the
horizon as a level camera with one lens, 60 degrees across, sees it from where the flight is on that page. Flat on runway
17C; bending as the craft climbs (sag at the page's edge 2.9 pt at 2 km, 6.5 at 10 km, 12.8 at 38.6 km, 23 at 124 km, 46.8 at 500 km); on
the Ring it turns over, the floor rising both ways; flat again at the stop. Plates are shot with the same lens at the same
height, so from a photograph to the drawing after it the horizon does not move. With it: the page's colour is the sky
overhead at that height; a strip on the line gives time, height, speed and weight, from the core; one light a page.

- Page 12 x 8 in, landscape (864 x 576 pt). Everything in points.
- Colours are the cockpit's own: blue `#7cc7ff` where the craft goes, amber `#ffb35c` the Ring, magenta `#ff6ad5` guidance,
  green `#6fe08a` inside the limits, fire `#ff9a66` for the entry only; white for structure; night `#06080c`.
- Type, all OFL, pinned in `package.json`: Encode Sans Expanded 200 (titles, big numbers), Encode Sans (text), Encode Sans
  Semi Condensed (labels), B612 (what instruments say), B612 Mono (what the screen or the code says), JetBrains Mono (Greek).
- Three marks for numbers: a filled dot is flown, an open ring is chosen, a bar is a limit.
- All times are the screen's T+, which is the core's clock less 20 s. The README's and the tests' are the core's.
- Glow is stacked translucent strokes, never a blur (a PDF rasterises it).
- The voice: short, exact, confident, a little dry. No label above a title. Awe only where it is earned.

## 4. Facts worth having to hand

- The page's handle is `window.orbitSketch`; `?at=` starts that far into the crew's flight; `?date=` sets the Sun.
  Best light: `at=775&date=2026-11-12T10:13Z` (sunrise under the Ring: the cover).
- `sky.js` puts the camera's field of view back every frame, so `lens()` pins it.
- The loop, core seconds: rotate 34.4; off 38.8 (128 m/s, 1,160 m); most dynamic pressure 68.9 (36.57 kPa, 2.18 km, M 0.82);
  Mach 1 99.4 (7.57 km); out of the air 192 (38.6 km, 33.9 km downrange); orbit 752.6 (1,673 km downrange); docked 1,812;
  let go 1,822; burn 2,725.6; the air 4,738; hottest 5,936; heaviest 6,530; glide 6,672; final 7,542; touch 7,651.7; stop 7,685.5.
- The other lanes and their contracts: the table in `../CONTINUE.md`. Craft drawings wait on nothing: they are made from
  `web/src/craft-*.js` whatever is there, and are made again when the rebuilt craft merges.
