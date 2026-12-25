# The Earth lane's working notes

**Resuming after a compaction, or on a new machine? Read this file first, then do the steps under "Pick it up
again", then carry on from "Where it stands".** It is kept up to date and pushed with every milestone, so what is
written here is newer than any summary. It is a working file: whoever merges the lane may drop it.

## The task, in short

One lane (`lane/earth`) of a parallel push on Runway to Ring. Owned files: `web/src/earth.js`, `earth-*.js`,
`air.js`, `land.js`, `sky*.js`, `moon-face.js`, `web/data`, `web/tools/land.mjs`, `places.mjs`, `stars.mjs`.
Make the Earth breathtaking from the runway to orbit and back, no seam and no pop: (1) from orbit: clouds with
form and height, believable land, the glint, the limb, the terminator, airglow, aurora, city lights with
structure, lightning; (2) from the ground to 30 km: north Texas generated from a seed, haze by the air's own model,
a cloud layer to climb through, the sky going black; (3) the runway's surroundings at dawn, noon, dusk and night;
(4) the entry and the descent, one Earth all the way; (5) the sky: stars, Milky Way, planets, glare.
Stretch: seasons by the date, wakes, contrails, the trail's shadow, a sunrise people stop to watch.

What the owner added on 2026-12-23, by way of the integrating session: **the atmosphere first** (multiple
scattering, ozone, the Earth's shadow and the belt above it at dusk, light through the air at each hour, clouds
lit through it, the limb, the climb from blue to black); keep the low tier's speed; show before and after. And the
sonic-boom lane wants a **small pure function that says what is below a point** (sea, land, cloud top and its
height): name it in the report. To the session itself, the owner said: resume at the highest quality, and keep
these notes current and durable.

## Rules that bind

- `flight/orbit/build/orbit_run 10 760` ends with hash `7b2cae00`: nothing of the flight changes here.
- Everything drawn comes from the readouts and seeds; no unseeded random number, no clock.
- A test with each change, each shown able to fail. Never state a number that was not run.
- No third-party source, image or model; data sets only if public domain or CC0, packed by a tool, with a row in
  `docs/provenance.md` 1h. No new runtime dependency. The page is one file, opens from `file://`, fetches nothing,
  and stays under 4 MB (it was 2.53 MB; 3.60 with this lane and the others merged so far).
- The low tier must not get slower; medium and high may cost up to about a third more (the table below).
- In files: "the owner", no personal names, addresses or AI model names. Comments say why, in plain English.
- Push only to `lane/earth`, after every commit; no pull request; no screenshots committed.
- Hand over: native and WebAssembly `ctest`, every page test one file at a time, a README section, INVARIANTS rows,
  provenance rows, on a head merged with `origin/orbit-sketch`; a fresh reviewer looks at the pictures cold first.
  Report under 300 words to the integrating session (the parent of this one).

## Pick it up again

```
git fetch origin && git checkout lane/earth && git pull
bash flight/orbit/tools/setup.sh                  # ten minutes, once a machine
node flight/orbit/web/tools/build.mjs --core flight/orbit/build-wasm/orbit_core.js --core-js flight/orbit/build-wasm/orbit_core_plain.js
node flight/orbit/web/tools/look.mjs --out <dir> --only runway-noon,land-sahara --par 3      # pictures; --list names the places
node flight/orbit/web/tools/time-earth.mjs --pages before=<old page>,after=<new page>        # what the globe costs
```

The "before" page is the one built at `febed09` (`git worktree` it and build it there).

## Measured before any change (`febed09`, 1,440 × 810, SwiftShader on 4 cores, quiet machine, least of 4, ms)

| the globe's pass | runway | climb, 110 s | orbit, 775 s |
|---|---|---|---|
| low | 119 | 137 | 126 |
| medium | 397 | 517 | 252 |
| high | 603 | 743 | 334 |

## Where it stands

See the end of this file for the newest entry.

## Decisions, and why

- **The air** (`earth-air.js`, `earth-sky.js`): fixed tables made on the processor (transmittance after Bruneton and
  Neyret, multiple scattering after Hillaire, the sky's light on the ground), and one small table drawn each frame
  for every direction from the eye. A pixel reads it three times instead of taking 24 to 96 samples of the air:
  that is what pays for everything else. Wavelengths are the display's own primaries (612, 549, 464 nm): at the
  usual 680, 550, 440 the twilight zenith came out purple.
- **The exposure** is worked out afresh each frame from rays round the way the eye looks; nothing is remembered.
  Only natural light is exposed and graded (`print()` in `earth.js`); lamps, airglow and stars are added after.
- **Clouds and the near pass**: the near pass is drawn over the globe, so a cloud between the eye and the airfield
  would show the runway through it. Keep low cloud about 9 km clear of the field, and hide the airfield's flat
  meshes (not its lights) once the eye is past about 15 km, where the globe's own painted airfield takes over.
- **Data**: elevation from NOAA's ETOPO 2022 (60 s surface GeoTIFF); land cover (IGBP classes) and monthly
  vegetation from NASA's MODIS by way of GIBS, whose colour maps decode exactly to numbers; roads, urban areas,
  rivers and lakes from Natural Earth 1:10m at `ca96624`. Downloads are not committed.

## Log

Newest last. Each entry: what is in, what is known to be wrong, what comes next.

- **21:23** The air from tables, the exposure, the print. The dusk and the limb are right; land and clouds still old.
- **21:55** Real land (heights, cover, greenness, bare ground), the world's weather from a seed, relief, sea colour,
  glint by patches. North Texas in four nested maps that follow the eye. Cumulus with a body, at half size.
- **22:50** The night: 440,000 town lights at full share with the roads between them, the metroplex's street grid and
  traffic, towers, aurora, lightning, airglow, the city's glow. *A group's `renderOrder` counts before its children's:
  what is drawn with the globe must sit in a group with order 10, or the globe paints over it.*
- **23:00** Everything of the brief is in and pushed (`ad546a9`): the sky (Milky Way, planets, refraction, moonlight,
  glare), `below()`, the near fog in the globe's own air, tests for all of it, each shown able to fail (a script that
  breaks a copy of the code 26 ways; make it again if it is gone: copy `web/`, replace a string, run the one test).
  The documents are written; the timings on the whole page are still to be made (README, "What it costs"). Learnt on the way:
  - *Dump the map itself to look at it* (read the country's layer into a canvas): the noise block's repeat and the
    ruler-straight belts were plain there and only a vague lattice in the pictures. A slice of a repeating 3D block must
    be tilted (`TILT`), or it is wallpaper.
  - *A stagger over 4 by 4 texels cancels only under an exact 4 by 4 average*: hence the cloud's own smoothing pass.
  - *A mip-averaged threshold loses cloud with distance*: `lowOver` gives it back, by numbers measured on `below()`.

### To do, in order

1. The timings into the README and quality.js's comments; medium and high within a third more, low not slower.
2. Merge `origin/orbit-sketch`; native and WebAssembly `ctest`; every page test, one file at a time.
3. A fresh reviewer looks at the pictures cold; fix what they find.
4. The report to the integrating session (under 300 words): `below()` named, outside edits listed (below).
5. Then the stretch list: trees and houses standing round the field, contrails, wakes, the climbing trail's shadow,
   lightning and moonlight looked at properly, the skyline by day.

### Edits outside this lane's files, for the report

`web/src/quality.js` (the globe's settings by tier), `web/test/earth-half.test.mjs` (limits by blocks), `web/test/`
(new files). `sky.js` lightens the airfield's concrete and hides its grass at run time; `flight/web` is untouched.

### What goes where

| file | what |
|---|---|
| `earth.js` | the globe's shader put together, its class, the half-size pass and the limb's band |
| `earth-air.js`, `earth-sky.js` | the air's fixed tables, the exposure; the sky's table each frame, the print |
| `earth-pack.js`, `data/earth.js`, `tools/earth.mjs` | the packed maps, their coder and their maker |
| `earth-map.js`, `earth-ground.js` | the land painted on the processor; its grain, relief and the sea in the shader |
| `earth-weather.js`, `earth-cloud.js`, `earth-cumulus.js` | the day's weather; both flat layers; the heaps near a low eye |
| `earth-country.js`, `data/country.js`, `tools/country.mjs` | north Texas |
| `earth-lights.js`, `earth-night.js` | the lamps laid out; lamps, towers, aurora and lightning drawn |
| `earth-noise.js` | the two noise blocks everything takes its grain from |
