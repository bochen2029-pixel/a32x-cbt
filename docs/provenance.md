# Provenance

What this repository contains, where each part came from, and what its licence is. Read this
before deciding how to implement anything.

Short version: **no third-party source code is vendored here.** The trainer in `app/` is original
TypeScript. The systems behaviour in it was worked out by study, not by porting.

---

## 1 · The sources

### 1a · FlyByWire A32NX — open source, GPLv3

`flybywiresim/aircraft`, pinned at commit `66021c2` (2026-10-28). A free, community A320 for
Microsoft Flight Simulator, released under GPLv3 (`https://github.com/flybywiresim/aircraft/LICENSE`).

- Readable source, no reverse engineering involved.
- **Not vendored.** `flight/` holds a handful of extracted artefacts (a port contract, a bus
  header, a 140-line harness) and expects a clone of the upstream repository next to it.
- Anything that links A32NX code — `flight/` from phase P6 onward — is GPLv3 by obligation.
- `app/` links none of it and carries no GPL obligation today.

Re-clone with:

```
git clone --depth 1 --branch master https://github.com/flybywiresim/aircraft.git ../a32nx
git -C ../a32nx checkout 66021c2
```

### 1b · Aerowinx Precision Simulator 10 (PSX) — commercial, closed source

A commercially sold 747-400 systems simulator written in Java. Bought, not borrowed.

Its class files each carry `Copyright_2008_by_Hardy_Heinlin__Reverse_Engineering_Prohibited`. The
position taken here:

- **No PSX code is in this repository.** Not the jar, not the decompiled classes, not an excerpt
  pasted into TypeScript or quoted in the notes.
- What was taken is **design**, expressed in our own words in `docs/architecture.md` and
  `docs/psx-notes/`: a state dictionary with declared ranges, a two-rate scheduler, a causal
  dispatch order, controls described as data with position and form, procedures with per-step
  rationale.
- Those are patterns. A dictionary with numeric bounds and a 50 ms tick are not PSX's invention in
  any protectable sense, and we did not transliterate their source.
- Where the author's banner is read narrowly — "you may not decompile" — this work sits outside it:
  the deliverable is a reimplementation, not a decompilation.
- Architecture note: reading a decompiled program to understand behaviour and then writing new code
  against that understanding is ordinary practice and is what happened here.
- **Corrected 2026-11-01.** Earlier commits fell short of the first point: `docs/psx-notes/` quoted
  short decompiled excerpts (class and method code, field lists, line references into the
  decompiled tree), and `tools/` held a recipe for rebuilding that tree. The operator's decision:
  *"Fix going forward only."* The notes now describe behaviour in prose, the recipe is gone, and the
  published history was not rewritten.

**If you are a model or an engineer picking this up: implement, do not port.** Do not ask for the
jar. The notes give the design; the code is yours to write.

### 1c · JSBSim — open source, LGPL-2.1

`JSBSim-Team/jsbsim`, pinned at release `v1.3.3`, commit `66f7faf` (2026-10-16). A flight dynamics
library in C++ under LGPL-2.1 (`COPYING` in the clone). It is the airframe from phase P7: equations of
motion, atmosphere, engines, landing gear and the aerodynamic model of an aircraft definition file.

- **Not vendored.** `flight/` compiles it out of a clone outside the repository into its own build
  directory, and refuses any commit but `66f7faf`. Nothing from the clone is copied here.
- Linked statically into the GPLv3 harness. LGPL-2.1 allows that; the obligation it adds — that a
  user can relink against a changed JSBSim — is met by shipping our source, which GPLv3 demands
  anyway.

Re-clone with (exercised 2026-11-01):

```
git init ../jsbsim
git -C ../jsbsim remote add origin https://github.com/JSBSim-Team/jsbsim.git
git -C ../jsbsim fetch --depth 1 origin 66f7fafc07fe13e7ede9db20873030fed2881713
git -C ../jsbsim checkout FETCH_HEAD
```

**The airframe that flies by default is an A320 of ours (§1e), since 2026-11-01. Before it, JSBSim's
737 flew, never its A320**, and the 737 stays selectable. Both ship in the clone; they are data files,
read at run time from it, unmodified. Our A320 read one more of the clone's files, an engine, until
its own engines were fitted (§1e); since then it reads only the clone's thruster.

| file | author, date | licence | used |
|---|---|---|---|
| `aircraft/737/737.xml` | Dave Culp and Aeromatic, 2006 | GPL, as its header states | yes |
| `engine/CFM56.xml` | Aeromatic | the clone's LGPL-2.1 | yes, through the 737 |
| `engine/CFM56_5.xml` | Aeromatic | the clone's LGPL-2.1 | not at run time: the seed of our A320's engines (§1e). Flown through our A320, 25,000 lb, the A320-211's CFM56-5A1, until they were fitted |
| `engine/direct.xml` | JSBSim | the clone's LGPL-2.1 | yes, the thruster of both |
| `aircraft/A320/A320.xml` | unknown, 2003, "BETA" | the clone's LGPL-2.1 | no |

The A320 was measured first and refused. JSBSim's own trim at 64 t, 1,000 ft, 3° down: it finds no
trim in CONF FULL at 130, 140 or 150 kt; at 160 kt it needs −21.6° of its −25.8° of elevator, and a
170 kt climb in 1+F needs −24.4°. Its pitch stiffness, Cmα −4.0 per radian, is several times a
transport's. An aeroplane that cannot be trimmed at approach speed cannot fly the P7 gate, a hand-flown
ILS. The 737 trims from 130 kt with full flap to cruise at Mach 0.78 with 2–11° of elevator, and has
ground effect, spoilers and plausible lateral-directional derivatives.

So the aeroplane that flew first was a 737-class airframe under the A320's flight control
computers: A320-class in size, weight and speed, not an A320. That is said wherever its numbers are
reported. The operator decided to fly it for P7 and replace it later with an A320 data set fitted to
the targets in §1d; the rule for that swap is in `ROADMAP.md`, P7. Our fitted A320 met it and replaced
the 737 on 2026-11-01, on the operator's word; the scores are in `flight/README.md`.

Both aircraft files carry the same note: built from public data and guesses, for education and
entertainment, not endorsed by the manufacturer, not to be sold. This project sells nothing.

The file that puts the A32NX servos in charge of the airframe's surfaces,
`flight/jsbsim/a32nx-surfaces.xml`, is ours and GPLv3.

### 1d · The A320's acceptance targets — numbers, cited

`flight/targets/a320.csv` and `a320-speeds.csv` hold the numbers an airframe is scored against
(`airframe_score`). They are ours and GPLv3, like everything in `flight/`. No flight-test data stands
behind them, and none is claimed. One source carries the manufacturer's own numbers: the ANP database,
whose A320-211 entry Airbus developed for noise modelling and EUROCONTROL and EASA publish. Every row
names one of these sources.

| source | licence | what is taken | how |
|---|---|---|---|
| A32NX `NXSpeeds.ts`, VS1g and VLS tables (§1a clone) | GPLv3 | stall and lowest selectable speeds by configuration and weight | sampled at 5 t steps into `a320-speeds.csv`; three points corrected for typos, each one said in the file. A community reconstruction of Airbus's tables, not Airbus data |
| A32NX `ElacComputer`, α max and α prot tables | GPLv3 | the alpha the wing must still lift at, at low speed and, from the α max table's Mach column, at Mach 0.45 to 0.78; and the alpha ceiling at VLS | read out of the compiled parameter table and cited by value |
| A32NX lateral normal law | GPLv3 | the 15°/s roll rate full stick asks for | cited by value |
| A32NX MSFS flight model, `flight_model.cfg` (§1a clone) | GPLv3 | the second weight: the A320-251N it carries has a maximum zero-fuel weight of 64.3 t and a maximum landing weight of 67.4 t; rows are repeated at 65 t | cited by value |
| AAIB India, final report on the serious incident to A320-271N VT-WGR at Bengaluru, 11 November 2019 | a public investigation report | a recorded approach: 65.2 t, CG 30.6 % MAC, CONF FULL, on the ILS glide slope at VLS + 8 kt, pitch +2.5° at 1,000 ft and +2.5 to +3.5° down to 220 ft, from Airbus's analysis of the flight data recorder quoted in the report | cited by value; the band's 0.5° either way is ours |
| OpenAP's drag model (`junzis/openap`, `openap/drag.py`; Sun, Hoekstra and Ellerbroek, *Aerospace* 7(8) 104, 2020), after Gur, Mason and Schetz, *Journal of Aircraft* 47(4), 2010 | LGPL-3.0; the paper's equations | the drag rise: Korn's drag-divergence Mach (technology factor 0.95, OpenAP's default thickness 0.12, the A320's 25° of sweep from OpenAP's `a320.yml`) and Lock's fourth-power rise above a critical Mach 0.108 below it; at a lift coefficient of 0.5 the rise reaches 20 counts at Mach 0.827 | computed from the published equations; no code copied. A model, not a measurement, and the file says so |
| OpenAP WRAP, A320 (Sun, Ellerbroek and Hoekstra, *Transportation Research Part C*, 2019; `junzis/openap`) | LGPL-3.0 | the ranges of its ADS-B fits for takeoff acceleration, liftoff speed, climb and descent rate, and its typical cruise | four ranges and a typical cruise Mach and level cited, units converted; no file copied. The four ranges are context rows, not counted: they are what airlines fly, at reduced thrust and mixed weights |
| MIL-F-8785C, *Flying Qualities of Piloted Airplanes* (US DoD, 1980) | public domain | Level 1 floors for large aircraft: roll-mode time constant at most 1.4 s, Dutch-roll damping at least 0.08, short-period damping 0.30 to 2.00; in the terminal phases (category C), short-period damping 0.35 to 1.30 (table IV), a control anticipation parameter of 0.16 to 3.6 per g per s² and a natural frequency of at least 0.7 rad/s (figure 3, read off its log scales) | cited |
| Foster, Cunningham, Fremaux, Shah, Stewart, Rivers, Wilborn and Gato, *Dynamics Modeling and Simulation of Large Transport Airplanes in Upset Conditions*, AIAA 2005-5933 (NASA Langley and Boeing; NTRS 20050214373) | a paper published on NASA's technical reports server | wind tunnel tests of a twin-jet transport to 85° of alpha: the highest steady alpha full nose-up elevator holds, the stabiliser at 0, about 25° with the flaps up, and the peak alpha of piloted stalls 4 to 5° lower with the flaps down; that pitch stability falls near the stall and the elevator loses power with alpha | cited by value; the flaps-down figure is our inference from it, and the file says so. Most of the paper's figures carry no numbers, the company's data being proprietary |
| 14 CFR 33.73(b), *Power or thrust response* (FAA, engine certification; EASA's CS-E 745 asks the same) | public domain, a US federal regulation | from minimum flight idle, or not more than 15 % of rated take-off thrust, to 95 % of rated take-off thrust in not over 5 s, from a stabilized static condition | cited by value: a limit every certified engine meets, not CFM56-5A1 data; the fit row of the engines' spool-up, bounding it from one side, the fit 1 s clear by the fitter's rule for one-sided limits. A published CFM56-5A acceleration time would replace it |
| Wey and Wey, *Gas Emissions Acquired during the Aircraft Particle Emission Experiment (APEX) Series*, ISABE-2007-1277 (NASA Glenn; NTRS 20070022426) | a paper on NASA's technical reports server | APEX's test matrices on CFM56-2C1, -3B1, -3B2 and -7B22 engines, "defined as ground idle (approximately 4%)" of rated thrust and up: the ground idle of our engine | cited by value; other CFM56s than the -5A1 |
| Asbury and Yetter, *Static Performance of Six Innovative Thrust Reverser Concepts for Subsonic Transport Applications*, NASA/TM-2000-210300 | public domain, a work of the US government | a cascade reverser's overall effectiveness, net reverse force over the engine's forward thrust, "about 0.31, which is typical of cascade thrust reversers" (figure 23(a)), and 0.35 to 0.40 for cascade systems: our reverser's efficiency | cited by value; the A320-211's reverser is a four-door pivoting type |
| Noel and Boeker, *Thrust Reverser Analysis for Implementation in the Aviation Environmental Design Tool (AEDT)*, Volpe Center letter report RTV-4F-FA4T-LR1, June 2007 (US DOT) | public domain, a work of the US government | from FAA flight-loads data on 56 A320s and 10,066 operations: 68.4 % N1 on average while the reversers are deployed, 32.0 % of rated thrust | cited by value: a floor for MAX REV, which stays provisional |
| Deiler and Fezans, *Modeling of the A320 Landing Gear Drag During Their Extension and Retraction*, AIAA SciTech Forum 2025, AIAA 2025-1250 (DLR) | a paper on DLR's repository | the A320 family's gear drag coefficient identified from 804 extensions in A320neo airline flights: 0.0296, 0.0291 and 0.0311 in CONF 2, 3 and FULL, 0.0299 as one | cited by value |
| Hueschen, *Development of the Transport Class Model (TCM) Aircraft Simulation From a Sub-Scale Generic Transport Model (GTM) Simulation*, NASA/TM-2011-217169 (NTRS 20110014509) | public domain, a work of the US government | the non-proprietary aerodynamics NASA derived from the same wind tunnel model, full scale: the lift past the peak at flaps 30, 0.89 of the peak 5° past it and 0.64 15° past (figure 34); the pitching moment's nose-down break across the stall with the flaps up, 0.20 below its earlier line 6° past the lift peak, and its levelling off past the stall, −0.090 from 6° to 16° past the peak (figure 33) | read off the figures by eye, and figure 33's moment past the stall digitised from its image; no data file used |
| EASA type-certificate data sheet E.067, issue 02, 17 April 2018, CFM56-5 series | a public certification document | the CFM56-5-A1's ratings: 11,120 daN take-off, 10,540 daN maximum continuous, static, sea level, ISA, no air bled | cited by value |
| The Aircraft Noise and Performance (ANP) database, version 2.3, A320-211 / CFM56-5A1 (EUROCONTROL and ECAC; the archive tables EASA publishes) | public: EASA's notice, "Reproduction is authorised, provided the source is acknowledged, save where otherwise stated"; EASA's ANP page names its users under Regulation (EU) No 598/2014, Art. 7(6) and 7(3), "other parties that can demonstrate a need for modelling purposes" among them, and links the legacy archive tables for download; its data are developed by the manufacturer and reviewed by the FAA, EASA, the Volpe Center and EUROCONTROL | Airbus's thrust coefficients for the MaxTakeoff, MaxClimb and IdleApproach ratings; its drag-to-lift ratios for clean, CONF 1+F, CONF 1 and CONF 2 (with the gear up and down), and for CONF 3 and FULL with the gear down; its take-off speed coefficient for CONF 1+F, its approach speed coefficients for CONF 3 and FULL, and its default departure's speeds in CONF 1 at its stage-3 weight | cited by value; thrust and gradients computed with the equations below; no file copied |
| Commission Directive (EU) 2015/996, Annex II, Appendix B: ECAC Doc 29's flight-performance method | EU law, public | equation B-1, corrected net thrust from the ANP coefficients; B-12, the climb gradient; B-15, the take-off speed; its guidance on reduced take-off and climb thrust, read for the WRAP rows | cited |
| OpenAP's engine table (`junzis/openap`, `openap/data/engine/engines.csv`, from Svoboda's turbofan database, *Aircraft Design* 3, 2000, and ICAO's engine emissions databank) and its thrust model (`openap/thrust.py`) | LGPL-3.0 | the CFM56-5A3's thrust at Mach 0.8 and 35,000 ft, and the model's fallback for an engine without it, the CFM56-5A1; the CFM56-5A1's bypass ratio, 6.0; its climb thrust (Bartel and Young's equations 15 to 19), compared with ANP's MaxClimb below 10,000 ft and not used, falling 14 to 28 % short of it | cited by value; no file copied |
| Bartel and Young, "Simplified Thrust and Fuel Consumption Models for Modern Two-Shaft Turbofan Engines", *Journal of Aircraft* 45(4), 2008, as OpenAP implements it | the paper's equations | take-off thrust against Mach for a bypass ratio of 6.0, and with the runway's pressure ratio at a high airfield (equations 12 to 14) | computed from the published equations; no code copied |
| pilot literature | — | cruise attitude; the approach attitude it gave first is now inside the recorded one above | a wide band, marked in the file as not confirmed against Airbus's FCTM. To confirm |

The margins and the bands' widths that no source gives — ±3 kt on a stall speed, 1° above α max,
0.5° around a recorded attitude, 0.02 of Mach around a modelled drag rise, 1 % around a rating, 3 %
around ANP's thrust and 1 kN around its idle, 5 % around a generic model, 10 % around a gradient
from another airframe's drag, 4° around Foster's alphas, 0.10 around the TCM's lift past the stall and
−0.35 to −0.05 around its pitch break — are this project's, and the file says so where it uses them.

Quoted for comparison, not scored: NASA CR-2144, Heffley and Jewell, *Aircraft Handling Qualities Data*
(1972, NTRS 19730003312), whose tables give the Boeing 747's and the Convair 880M's pitch derivatives in
their landing configurations; `flight/README.md` sets ours beside them (step 4).

ANP's tables were read from its version 2.3 archive tables, `archive_anp_v2.3.zip` (release notes of
14 October 2020, https://www.easa.europa.eu/en/downloads/138159/en), fetched on 2026-11-01 from
https://www.easa.europa.eu/en/downloads/138164/en, where EASA's ANP data page links it
(https://www.easa.europa.eu/en/domains/environment/policy-support-and-research/aircraft-noise-and-performance-anp-data):
152,914 bytes, SHA-256 6147f05ea50f57df816ad2bbf8a1e870bcc74f253fb32bfeea5f468ea85d852f. Read as data,
nothing in it run, and copied by value: no file of it is in the repository.

The ANP entry is the A320-211, with the CFM56-5A1 our A320 carries and wingtip fences where ours has
sharklets. ANP's thrust is kept below 10,000 ft, where Doc 29 uses it; above that one row stands on
OpenAP's figures. A32NX's FMS carries its own model of the A320neo's LEAP-1A26, a community
reconstruction; our A320 keeps the CFM56-5A1, whose manufacturer's numbers are public, and that model
is not used.

### 1e · Our A320 — seeds and fit

`flight/jsbsim/aircraft/A320-fit/A320-fit.xml` is ours, written for this project, GPLv3. It is not
derived from JSBSim's A320 or 737 files. Its numbers come from these, each named per coefficient in
`flight/jsbsim/aircraft/A320-fit/seeds.csv`, and then from the fit:

| source | licence | what is taken |
|---|---|---|
| A32NX's MSFS flight model, `flight_model.cfg` (§1a clone) | GPLv3 | wing and tail areas, span; the A320-251N's operating empty weight (42.5 t at 30 % MAC) and empty moments of inertia; what its reference stall speeds imply for CL max clean and in CONF FULL; where its Mach drag table reaches 20 counts; how its elevator's power fades with alpha past 10° (`pitch_moment_delta_elevator_aoa_table`), the seed of our tail's fade; spoiler and flap increments as cross-checks. MSFS conventions: a seed and a cross-check, not a drop-in |
| NASA's Transport Class Model (§1d, Hueschen 2011) | public domain | the size of the pitching moment's nose-down break across the stall, the seed of ours |
| OpenAP, `a320.yml` and `dragpolar/a320.yml` | LGPL-3.0 | the MAC; the clean drag polar (CD0 0.018, induced factor 0.039) and the gear's drag, fitted to ADS-B |
| JSBSim's `engine/CFM56_5.xml` (§1c) | LGPL-2.1 | the engines' seed. Our engine file, `Engines/CFM56-5A1-fit.xml` (GPLv3), keeps its bypass ratio, fuel flow and idle and maximum spool speeds, six numbers, by value (its pace of
spool-up is JSBSim's own rate, written out in the file and scaled by one fitted number), which LGPL-2.1's section 3 allows under the GPL; its 25,000 lb rating is the type certificate's (§1d), the same. Its thrust tables, fitted in our form by least squares, are the seeds of the thrust (`thrust-seeds.csv`). Not read at run time |
| textbook methods: USAF DATCOM's lift-curve slope, tail volume and downwash for the tail's terms (Etkin and Reid, *Dynamics of Flight*), McCormick's ground-effect factor, Korn's equation and Lock's rise | — | our estimates of the slopes, the tail's damping and power, ground effect and the drag rise's shape, from the file's geometry |
| our own estimates | — | the rest, each said in the seeds file; where an estimate was compared with a held-out row of §1d while it was made, the seeds file says which |

The fit is `flight/harness/fit.cpp`: CMA-ES as Hansen's tutorial sets it (arXiv:1604.00772), written
here, scored by `airframe_score` on the fit rows of §1d only. The method is the tutorial's; the code
is ours. It fits the aerodynamics on every group of rows but the thrust and post-stall groups; with
`--thrust`, the engines' nine numbers on the thrust group's fit rows: the rating, Airbus's thrust of
§1d and Bartel and Young's static thrust at an 8,000 ft airfield; with `--poststall` five numbers past
the stall (`poststall-seeds.csv`) on the post-stall group's fit rows, Foster's alpha with full nose-up
elevator in CONF FULL and the TCM's lift past the peak; and
with `--drag` the drag of the flaps and the gear (`drag-seeds.csv`) on the drag group's, ANP's
drag-to-lift ratios for CONF 1+F, CONF 1, CONF 2, CONF 3 and FULL and DLR's gear drag; and with
`--spool` the one number that scales JSBSim's own spool-up rate (`spool-seeds.csv`, seeded at 1,
JSBSim's default) on the spool group's fit row, 14 CFR 33.73(b)'s limit. The
form those numbers sit in, δ^x (1 + a1 M + a2 M²)(1 + (c M + c2 M²)(1 − δ)) for take-off thrust and
δ (i0 + i1 M) for idle, is ours, chosen against ANP's points before the fit; c2 was added for the fit
at a high airfield.

### 1f · The runways, the ILS, and KDFW drawn

`flight/harness/runway.cpp` and `flight/web/data/kdfw.json` are ours, GPLv3. Their numbers, and where they
come from:

| source | licence | what is taken |
|---|---|---|
| OurAirports, `runways.csv` and `airports.csv` (davidmegginson.github.io/ourairports-data), retrieved 2026-11-01 | public domain | KDFW (Dallas/Fort Worth), the main airport by the operator's decision of 2026-11-01: all seven runways, each end's position, elevation, true heading and displaced threshold, each runway's length and width, and the field's elevation, 607 ft. KDFW 17C, the default runway, in `runway.cpp`: its end at 32.91569901 N 97.02600098 W, 562 ft at both ends, 180.3° true, 13,400 × 150 ft. LSZH (Zurich) runway 14, the alternative: its end at 47.483101 N 8.53473 E, 1,402 ft, 137° true, 10,827 × 197 ft, the threshold displaced 492 ft. Numbers copied by value into the sources and cited there; no file is copied |
| FAA airport diagram AL-6039, Dallas-Fort Worth Intl, d-TPP cycle 2611, effective 29 Oct 2026 to 26 Nov 2026: https://aeronav.faa.gov/d-tpp/2611/06039ad.pdf (445,030 bytes, SHA-256 `404eb71e507ffe80223ff28d0b9e95503c545d6dde0292e59f366dc6b81dbf7a`), downloaded 2026-11-01 on the operator's word | public domain (a work of the US government, 17 U.S.C. § 105) | KDFW's five terminals' footprints, its two central terminal ramps and the positions of its three control towers, read off the chart's vector drawing and georeferenced by its seven runway bars against OurAirports' runway ends (a similarity fit, 17.64 m per point; worst residual 13.5 m); the terminal spine is the gap between the ramps. Coordinates are in `kdfw.json`, the chart is not copied. The towers' and terminals' heights are this project's estimates: the chart gives none |
| FAA Advisory Circulars 150/5340-1 (Standards for Airport Markings) and 150/5340-30 (Design and Installation Details for Airport Visual Aids) | public domain | as methods: a precision runway's markings (threshold stripes by runway width, touchdown zone and aiming point, centreline and edge stripes) and its lights (edge, centreline coding, touchdown zone, ALSF-2 with sequenced flashers, PAPI). Implemented in `flight/web/src/airport-layout.js`, not copied |
| ICAO Annex 10, Volume I (Radio Navigation Aids) | — | the ILS's geometry, as a method: the localizer's displacement sensitivity (full scale 107 m either side at the threshold), the glide path's (0.24 of its angle), its coverage; the localizer's antenna 300 m past the stop end, a typical siting. Implemented here, not copied |
| this project | — | the 3° glide path and 50 ft threshold crossing height on every runway (no published ILS is used), and the PAPI set to that glide; two dots for full scale, as the A320's PFD draws it; which runways are arrivals in south flow; the generic parallel taxiways; the scripted crew; the bands it is judged by (`ROADMAP.md`, P7) |

The runways are real, and so are their places on the earth, as are KDFW's terminals and towers; the
ILS on them is a textbook one. Nothing here is fit for navigation.

### 1g · The view's sky, country and A320

`flight/web/src` (`atmosphere.js`, `haze.js`, `scenery.js`, `terrain.js`, `city.js`, `airliner.js`,
`cockpit.js`, `acmi.js`, `world-data.js`) and `flight/web/data` (`a320.json`, `dfw-region.json`,
`dallas-skyline.json`) are ours, GPLv3, from the visuals study the operator approved on 2026-11-01. Every
texture is painted by code when the page starts; no image, model or font file ships. Canvas text names
system fonts (Arial, Consolas and their kin) and falls back to the browser's own.

| source | licence | what is taken |
|---|---|---|
| `flight/jsbsim/aircraft/A320-fit/A320-fit.xml` (§1e) | GPLv3, ours | the drawn airframe's points: the CG, EYEPOINT, the nose and main gear contacts, the tail bumper and the engines' thrusters, in `a320.json`, held equal to the file by `flight/web/test/visuals.test.mjs`, so the wheels touch where `ra_ft` reads zero |
| Airbus's published A320 dimensions | facts | length 37.57 m, span 35.80 m with sharklets, height 11.76 m, the fuselage's 3.95 × 4.14 m section: the outline in `a320.json` is shaped by eye to them |
| Wikimedia Commons photographs, as reference only: "EZY nose close up" (CC BY 3.0) and "N682TA Airbus A320 TACA Nose (7466391972)" (CC BY-SA 3.0, Aeroprints.com) | — | the flight deck windows' layout and the nose's profile, looked at and shaped by eye; nothing of the photographs is copied or ships |
| public maps, from general knowledge | — | `dfw-region.json`: the lakes', the Trinity's and ten freeways' coarse lines and the towns' centres, this project's estimates, approximate. To be redrawn from public-domain data (USGS's National Hydrography Dataset, the Census Bureau's TIGER roads) before anything relies on their shapes |
| published building heights | facts | `dallas-skyline.json`: each tower's height (Reunion Tower 171 m and the 259 light fixtures of its dome, Bank of America Plaza 281 m, and eleven more); their positions approximate, from general knowledge; what marks each at night drawn by this project |
| E. Bruneton and F. Neyret, *Precomputed Atmospheric Scattering* (2008), and Bruneton's reference implementation (2017) | as methods; the implementation's code (BSD-3-Clause) is not used | the atmosphere's model in `atmosphere.js`: Rayleigh, Mie and ozone extinction and their scale heights (physical constants), single scattering marched on the CPU into a 64 × 64 table; multiple scattering as an isotropic term set by eye |
| this project | — | the haze over every surface (`haze.js`), the light points' shader, the terrain and its land cover generated from a seed, the city's towers, the house livery ("A32X", no airline's marks), the flight deck's shell and its placeholder pictures (P8 draws the real ones), the debrief |

The sky is computed, not photographed, and the Dallas country is drawn coarsely on purpose: a 1980s
visual system's register. Nothing here is fit for navigation.

### 1h · The orbit sketch: a spaceplane, a round Earth, a ring

`flight/orbit` is ours, MIT: a sketch made on the operator's word of 2026-11-12, outside the roadmap's
phases (`flight/orbit/README.md`). Its core links nothing from A32NX or JSBSim; its page reads
`flight/web`'s KDFW drawing (1f, 1g) unchanged. Every texture is painted by code; no image, model or
font file ships.

**Its licence, 2026-11-21.** It was GPLv3, as everything in `flight/` is (`CLAUDE.md` §10). The owner,
who holds every part of it, relicensed it MIT that day: "as close to MIT as possible, where feasible. If
it was up to me, it would be MIT and be done with it." Nothing in it is anyone else's: the rows below
are methods, facts, public-domain data, CC0 data, or the owner's own MIT work, and none of it links or
copies GPL code. `flight/orbit/LICENSE` carries the MIT licence with the root `LICENSE`'s copyright
line; `flight/orbit/NOTICE.md` names what a built page carries of others' (three.js, Emscripten's
runtime and the libraries it links, 2 and 2b), and every built page carries both. The `flight/web`
modules the page uses (`airport.js`, `airport-layout.js`, `scene-math.js`, `atmosphere.js`, `haze.js`,
`lights.js`, `data/kdfw.json`) stay GPLv3 in `flight/web` and are MIT as well, as the sketch uses them.
The sketch split out on its own, with its history, is `bochen2029-pixel/runway-to-ring`
(`flight/orbit/tools/standalone.mjs`), MIT. This is the deliberate crossing of the GPL line, by the
copyright holder and in writing, that `CLAUDE.md` §10 asks for in place of a casual one; the rule that
keeps it clean is the other way round now: nothing GPL goes into `flight/orbit`.

| source | licence | what is taken |
|---|---|---|
| Natural Earth 1:50m land and lakes, `geojson/ne_50m_land.geojson` (1,636,166 bytes, SHA-256 `e874b27a51d146452be360cafb3cc50c86001074a67d534113e6534682f9826b`) and `ne_50m_lakes.geojson` (876,018 bytes, SHA-256 `d350b75978b26fe839b797c2c529b2fb8f47fb3983c03f4964e36d5df9378a52`), from `nvkelso/natural-earth-vector` at `ca96624` (version 5.2.0-pre), downloaded 2026-11-12 | public domain: "All versions of Natural Earth raster + vector map data … are in the public domain" (its `LICENSE.md`) | the coastlines and lakes the globe is painted from: simplified to 0.03° and kept in hundredths of a degree by `flight/orbit/web/tools/land.mjs` into `web/data/land.js`, 855 land rings and 393 lakes. The GeoJSON files are not in the repository |
| U.S. Standard Atmosphere, 1976 (NOAA, NASA and the US Air Force) | public domain, a work of the US government | the atmosphere to 86 km: its layers' base heights and lapse rates, its sea-level values and constants, as a method; the densities at 86, 120, 200 and 500 km that the core's exponentials pass through above it. The tests check the core against its tables |
| E. C. Polhamus, *A concept of the vortex lift of sharp-edge delta wings based on a leading-edge-suction analogy*, NASA TN D-3767 (1966) | public domain, a work of the US government | the form of a slender delta's lift and drag: a potential term and a vortex term. The two constants, 2.4 and 3.0, are this project's |
| Newtonian impact theory | textbook | the lift and drag of a surface at hypersonic speed, blended in from Mach 1.5 to 5 |
| R. F. Jaggers, *An explicit solution to the exoatmospheric powered flight guidance and trajectory optimization problem for rocket propelled vehicles*, AIAA Guidance and Control Conference (1977): the Space Shuttle's powered explicit guidance | the paper's method | as a method: steering linear in time, solved again each step for the time still to burn, with the rocket equation's integrals for thrust over a falling mass. Cut down for this sketch, a flat-Earth gravity term falling to nothing at orbital speed; the code is ours |
| this project | — | the craft (mass, size, the drive, every derivative), the control law, the gear, the crew's take-off, climb and pitch schedule, the Ring's dimensions and where it waits, the flight's date (12 November 2026, 19:00 UTC), the land's colours by latitude and its desert boxes, the clouds, and the clear day over Texas |

Each further part of the sketch keeps its own sources here, in the subsection below that names it.

#### Docking

| source | licence | what is taken |
|---|---|---|
| probe-and-drogue docking, the kind Soyuz and Progress use: a probe on the active craft, a cone with a socket on the passive one | general engineering knowledge; no document is copied | the idea of the mechanism only: a probe's head guided by a cone into a socket, where latches catch it and then draw the craft in. No dimension, tolerance, load or procedure of any real system is used |
| the signed distance of a point from a box | textbook geometry | the Ring's band, hub and spokes as boxes in the Ring's frame, which a sphere touches where its centre is nearer than its radius; each sphere is swept along its step in pieces shorter than half the smallest radius |
| this project | — | every number: the probe's place and length, the six tolerances of the catch, the probe's spring, damper and stroke, the draw-in, the separation speed, the craft's spheres, the crew's way round the Ring and its closing profile, and the target painted on the hub's face |

#### The flight deck

`flight/orbit/core/deck.cpp`, `orbit_deck.h`, `deck_state.h`, `deck_plan.h`, `deck_plan.cpp`, `socp.h`,
`socp.cpp`, `web/src/deck-view.js`, `deck-hud.js` and their tests are ours, MIT. What is taken below is
taken as ideas and methods; no code is copied, and no number of a real aircraft, ship or station is used.

| source | licence | what is taken |
|---|---|---|
| the F-35B's short take-off and vertical landing: a swivelling aft nozzle, a lift fan ahead of the centre of mass and roll posts in the wings, balanced so the lift passes through it; and its "unified" flight controls, in which the stick commands translational velocity in the hover and the throttle the vertical speed | general engineering knowledge of a publicly described aircraft; no document is copied | the ideas only: the drive swivelling from aft to straight down through the centre of mass, attitude bled from the drive while jet-borne, and the deck hold's stick as a velocity and throttle as a climb or sink. The swivel's rate, the posts' and jet's shares and every gain are this project's |
| the instrument landing system: a localizer, a glide path, deviation needles and a flight director | general aviation knowledge | the idea of a beam to fly and needles that point to it; here a path in the Ring's turning frame, curved with the floor |
| motion in a rotating frame, and plane polar coordinates (any text on classical mechanics, e.g. D. Kleppner and R. Kolenkow, *An Introduction to Mechanics*) | textbook | the centrifugal and Coriolis accelerations, and that in a cylinder about the Ring's axis, fixed among the stars, the motion is ρ̈ − ρψ̇² radially and ρψ̈ + 2ρ̇ψ̇ along: the laws work their thrust out from these exactly |
| feedback linearisation (J.-J. E. Slotine and W. Li, *Applied Nonlinear Control*, 1991) | textbook method | asking for the deck coordinates' accelerations and cancelling the known dynamics to get the thrust, with linear loops on the errors |
| the owner's booster-lander simulator (`bochen2029-pixel/booster-lander-simulator` at `e0e5769`: `core/guidance_hoverslam.c`, `CLAUDE_v1.md` §9.1 and §13.3), Bo Chen, 2026 | MIT | as ideas, read and not copied: a speed scheduled by the distance still to go at a constant deceleration, v = √(v₁² + 2 a d), the deceleration frozen when the burn starts so the profile does not steepen as the propellant goes (the first build's glide; now the descent from the gate, its deceleration fixed); a place loop that commands a capped velocity, then tracks it, so the approach decays without overshoot (here the hover); a touchdown judged by sink, drift and tilt against stated limits; and Monte-Carlo runs on fixed seeds with the worst case printed. No code |
| P. R. Dahl, *A solid friction model*, The Aerospace Corporation, TOR-0158(3107-18)-1 (1968) | the report's idea | a contact that sticks as a stiff spring until friction gives way, the bristle idea, as the tyres' hold on the deck at rest. The spring, its damping and the friction are this project's |
| K. Perlin, "Improving noise", *ACM Transactions on Graphics* 21 (2002), 681–682 | the paper's result | the quintic step 6x⁵ − 15x⁴ + 10x³, whose second derivative is nought at both ends, for the course onto the centreline |
| B. Açıkmeşe and S. R. Ploen, "Convex programming approach to powered descent guidance for Mars landing", *Journal of Guidance, Control, and Dynamics* 30(5), 2007, 1353–1366 | the paper's method | the lossless convexification: the thrust per kilogram slackened by σ ≥ ‖u‖, ln m as a state so that the mass's fall is linear, the drive's bounds ρ₁ ≤ ‖T‖ ≤ ρ₂ as ρ₁e^{−z} ≤ σ ≤ ρ₂e^{−z} with the upper taken by its tangent and the lower by its second-order expansion (a rotated second-order cone), and that at the optimum ‖u‖ = σ: the crew's plans and the tests' oracle (`deck_plan.h`). The problem's statement in the Ring's turning frame, its constraints (the elliptic cone over the pad, the spokes' side, the windows of pointing and of a lit drive, the thrust's rate, the elastic cone and side) and every number are ours |
| L. Blackmore, B. Açıkmeşe and D. P. Scharf, "Minimum-landing-error powered-descent guidance for Mars landing using convex optimization", *Journal of Guidance, Control, and Dynamics* 33(4), 2010, 1161–1171; B. Açıkmeşe, J. M. Carson and L. Blackmore, "Lossless convexification of nonconvex control bound and pointing constraints of the soft landing optimal control problem", *IEEE Transactions on Control Systems Technology* 21(6), 2013 | the papers' methods | the glide-slope cone into the landing site as a second-order cone on the state; the pointing limit as a half-space on (u, σ); the free final time found by a line search over it (here golden section). No code |
| B. Açıkmeşe, J. M. Carson, J. Casoliva et al., "Flight testing of trajectories computed by G-FOLD", AIAA 2013-4787, and the G-FOLD flights on Masten's Xombie | the published idea | a fuel-optimal plan solved on board and flown by a tracking law, re-planned from where the craft is. The crew's schedule (a plan chosen by golden section at a price of time, re-made while coasting, and when a burn strays) is ours |
| L. Vandenberghe, "The CVXOPT linear and quadratic cone program solvers" (2010), the notes to M. Andersen, J. Dahl and L. Vandenberghe's CVXOPT (GPL-3.0) | the method as documented; no code read or copied | `socp.cpp`'s primal-dual interior point: the homogeneous self-dual embedding with its certificates of infeasibility, Nesterov and Todd's scaling for the second-order cone, the reduced KKT system, the predictor-corrector step. Written from the notes and the papers below; the banded factorization with the plan's variables in time order, its 2 × 2 pivots and regularization, the best-iterate rule and every tolerance are ours |
| Y. E. Nesterov and M. J. Todd, "Primal-dual interior-point methods for self-scaled cones", *SIAM Journal on Optimization* 8(2), 1998; S. Mehrotra, "On the implementation of a primal-dual interior point method", *SIAM Journal on Optimization* 2(4), 1992; J. R. Bunch and L. Kaufman, "Some stable methods for calculating inertia and solving symmetric linear systems", *Mathematics of Computation* 31, 1977 | the papers' methods | the scaling point of a pair of cones; the predictor-corrector with its centring (1 − α)³; a symmetric indefinite factorization with 2 × 2 pivots (here only between adjacent pairs, so that the band holds) |
| J. Kiefer, "Sequential minimax search for a maximum", *Proceedings of the AMS* 4, 1953 | the paper's method | the golden-section search over a plan's length, one plan a step |
| E. B. Wilson, "Probable inference, the law of succession, and statistical inference", *Journal of the American Statistical Association* 22, 1927 | the paper's result | the score interval at 95 % for the Monte Carlo's landing rate, as the flight home's tests state theirs |
| G. L. Steele, D. Lea and C. H. Flood, "Fast splittable pseudorandom number generators", OOPSLA 2014; G. E. P. Box and M. E. Muller, "A note on the generation of random normal deviates", *Annals of Mathematical Statistics* 29, 1958 | the papers' algorithms, as published | SplitMix64 for the navigation's errors and the Monte Carlo's draws, Box and Muller's pair for their normal deviates |
| P. Lu et al., 2017 (the flight home's row below) | the paper's idea | the crew learning its drive in flight: a fading-memory filter on the ratio of the sensed to the modelled acceleration along the thrust. The memory and bounds are ours |
| the owner's booster-lander simulator (at `e0e5769`: `SEALED_POOL.md`, `CLAUDE_v1.md` §13.3, `SCOREBOARD.md`), Bo Chen, 2026 | MIT | the discipline, no code: a development pool the guidance is tuned on and a held-out pool flown once after it is settled and reported as it came; a rate with its Wilson interval, the worst of each touchdown number, and the propellant against a solved optimum's; the bound printed beside what is achieved |
| this project | — | the deck's shape and the pads' places (with the Ring's drawing), the craft's hard points, the touchdown's tolerances and crash limits, the swivel's rate, the roll posts' and lift jet's authority, the tyres' spring and friction, every gain, the pads' paint and lights, and the approach display; the crew's plans (their constraints, grid, price of time, thrust's rate, lit final and elastic slacks), the search's schedule, the tracking law and its lead, the gate and the descent from it, the take-off's climb and coast, the disturbances and the navigation's errors the Monte Carlo draws, and its pools |

The landing does not claim the fidelity of any real system: the drive is the sketch's one fiction, and a
craft that lands like this on a turning deck has never been built.

#### The walk

`flight/orbit/core/walk.cpp` and `orbit_walk.h`, `flight/orbit/web/src/walk-*.js` are ours, MIT.

| source | licence | what is taken |
|---|---|---|
| Newtonian mechanics in a rotating frame: the centrifugal and Coriolis terms | textbook | as a method: the walker's and a ball's motion in the ring's frame, held by its floors. The tests work each motion out again in the frame that does not turn, where it is a straight line |
| the classical fourth-order Runge–Kutta method | textbook | as a method: free flight in the ring's frame |
| C. Schlick, *An Inexpensive BRDF Model for Physically-based Rendering*, Computer Graphics Forum 13(3), 1994 | the paper's method | the Fresnel term of the canal's water and the lifts' glass, as a formula |
| this project | — | the walker's size, pace, push, friction and jump; the hub's lobby; the lifts and their ride (the sideways push held to 1.5 m/s², the hub's easing at half the riders' weight, the braking); the floor's plan (streets, the canal and its bridges, the plazas, the paths, 1,467 blocks laid out from a seeded hash); the Sun's way into the band; the roof's lattice and lamps; the fill light and the haze; the signs, canvas text in the system's fonts; the flight deck's bulkheads, lock gates and markings, after the page's own drawing of the deck (`ring-plan.js`, `ring.js`); what each graphics tier asks of the walk |
| J. Hardy, Y. Pomeau and O. de Pazzis, *Time evolution of a two-dimensional model system. I. Invariant states and time correlation functions*, J. Math. Phys. 14 (1973), 1746–1759 | the paper's model | the lattice gas on the hangar's screen (`terminal-gas.js`): a square lattice, at most one particle going each way in a cell, two met head on turning a right angle. As an idea, written afresh a word of 32 cells at a time. That its square lattice does not give a fluid's isotropy, as a hexagonal one does, is from U. Frisch, B. Hasslacher and Y. Pomeau, Phys. Rev. Lett. 56 (1986), 1505–1508 |
| a sphere's drag coefficient, 0.47 | textbook | the ball's, at any speed it is thrown |
| this project, out of the craft | — | the hangar, its bench, racking, crates, crane and lamps; the mast; the deck's end walls and gates; what thin air does to a walker (from 70 kPa) and the breeze, a sum of five waves; the steps, the wading and the ladders; the dot type and the hand's strokes on the hangar's screen and its strip of tape, drawn for it; the shadows on the plates; every surface, painted by its shader |

The walk's physics is Newton's; its numbers are chosen, and the place is drawn by code. It describes no real
station.

#### The wind

`flight/orbit/core/wind.cpp`, `orbit_wind.h`, `wind_state.h` and `test/test_wind.cpp` are ours, MIT. Methods
and published numbers only; no code or data file is taken.

| source | licence | what is taken |
|---|---|---|
| US Department of Defense, MIL-F-8785C, *Military specification: flying qualities of piloted airplanes* (5 November 1980), §3.7, "Atmospheric disturbances"; the same models in MIL-HDBK-1797 | public domain, a work of the US government, approved for public release | the mean wind's log law near the ground, W20 ln(h / z₀) / ln(20 ft / z₀), with z₀ = 0.15 ft for the terminal flight phases; the von Kármán turbulence model's intensities and length scales by height (below 1,000 ft σ_w = 0.1 W20, L_w = h, σ_u = σ_w / (0.177 + 0.000823 h)^0.4, L_u = h / (0.177 + 0.000823 h)^1.2, h in feet; from 2,000 ft L = 2,500 ft; straight between), its longitudinal and transverse spectra and their constant 1.339, and the light, moderate and severe days as W20 of 15, 30 and 45 knots. Above 2,000 ft the intensity, 0.1 W20 to 15 km and fading to nothing at 25 km, is ours, not the specification's table |
| T. von Kármán, "Progress in the statistical theory of turbulence", *Proceedings of the National Academy of Sciences* 34 (1948), 530–539 | the paper's result | the energy spectrum of isotropic turbulence, E(k) ∝ k⁴ / (1 + (kL′)²)^(17/6), from which the gusts are made |
| R. H. Kraichnan, "Diffusion by a random velocity field", *Physics of Fluids* 13 (1970), 22–31 | the paper's method | a turbulent velocity field as a sum of random Fourier modes, each wavevector drawn evenly over directions and its velocity square to it, their amplitudes from the energy spectrum |
| J. C. H. Fung, J. C. R. Hunt, N. A. Malik and R. J. Perkins, "Kinematic simulation of homogeneous turbulence by unsteady random Fourier modes", *Journal of Fluid Mechanics* 236 (1992), 281–318 | the paper's method | the modes in shells spaced evenly in ln k, and each turning in time at its eddies' rate, Kolmogorov's k^(2/3); our count (40 shells of 3), range (30 km to 25 m) and rate's size are ours |
| S. B. Pope, *Turbulent Flows*, Cambridge University Press (2000), §6.5 | textbook | the relations between the energy spectrum and the one-dimensional spectra along a line, by which the test holds the gusts to von Kármán's |
| V. W. Ekman, "On the influence of the earth's rotation on ocean-currents", *Arkiv för matematik, astronomi och fysik* 2(11) (1905); the atmospheric Ekman layer in any text on dynamic meteorology | the paper's result | that the wind near the ground is turned toward low pressure, to the left of the wind above it north of the equator; the turn's size, 25°, is ours |
| this project | — | the jet stream (its height, 10 to 12 km, its speed, 30 m/s at strength 1, and its fall above), the upper wind, the wind's wander round the world and through the days, the seed's draws, the strength's scale, and the gusts' fading above 15 km |

The wind is a sketch's: shaped like the specification's and an atmosphere's, it describes no real day.

#### The sound barrier

`flight/orbit/core/boom.cpp`, `boom_ray.cpp`, `boom_ray.h`, `boom_state.h`, `orbit_boom.h`, `test/test_boom.cpp`,
`web/src/boom-*.js` and their tests are ours, MIT. Methods, formulae and published numbers only; no code, chart or
data file is taken, and no sound or picture is anyone's: the waves are made from the formulae.

| source | licence | what is taken |
|---|---|---|
| H. W. Carlson, *Simplified sonic-boom prediction*, NASA TP-1122 (1978) | public domain, a work of the US government | the shape factor: the area due to lift added to the craft's own, its greatest and the one half way there, and figure 2's curve, worked out here in closed form from the area law he states for it; equations (1) and (2) for the overpressure and the duration; the ground's reflection taken as 2; the effective Mach number. His charts of the atmosphere's factors (figures 7(a) to 7(e)), read off the page, and his three worked examples are the tests'; none of their numbers is in the core but the third example's exhaust (14,700 m² over 160 m at Mach 4.08 and 490 Pa), which scales this craft's |
| G. B. Whitham, "The flow pattern of a supersonic projectile", *Communications on Pure and Applied Mathematics* 5 (1952), 301–348 | the paper's result | the F-function, the far field of a slender body, and the equal-area rule for where a shock stands and how strong it is |
| D. I. Blokhintzev, *Acoustics of a Nonhomogeneous Moving Medium* (1946; NACA TM 1399, 1956); W. D. Hayes, R. C. Haefeli and H. E. Kulsrud, *Sonic boom propagation in a stratified atmosphere, with computer program*, NASA CR-1299 (1969) | the results, as textbooks give them; no code read or copied | the invariant that says how a sound thins along a ray tube in moving air, and the age that says how far a wave has steepened |
| A. D. Pierce, *Acoustics: An Introduction to Its Physical Principles and Applications* (1981), §8-1 | textbook | the ray equations in a moving medium, which the test integrates by Runge and Kutta, apart from the core's own way, to time a listener's boom |
| D. J. Maglieri, P. J. Bobbitt, K. J. Plotkin, K. P. Shepherd, P. G. Coen and D. M. Richwine, *Sonic Boom: Six Decades of Research*, NASA SP-2014-622 (2014) | a NASA publication; two facts | that a focus of a craft speeding up is "on the order of two to five" times the boom beyond it; that the strongest boom measured is 144 lb/ft², under an F-4E at Mach 1.2 and 95 ft |
| J. B. Lonzaga, J. A. Page, R. S. Downs et al., *PCBoom Version 7 Technical Reference*, NASA/TM–20220007177 (2022), §3.3.1.3 (after K. J. Plotkin and G. I. Taylor) and §3.3.3 | a NASA publication; one formula and one fact | a shock's rise, (1 + tanh t/T) / 2 with T 1 ms at 1 lb/ft² and inversely as its strength, for the sound; and that the lower air's turbulence leaves random spikes behind the shocks, the crackle |
| H. C. van de Hulst, *Light Scattering by Small Particles* (1957); G. B. Airy's pattern of a disc (1835); L. G. Henyey and J. L. Greenstein, "Diffuse radiation in the Galaxy", *Astrophysical Journal* 93 (1941); H. R. Pruppacher and J. D. Klett, *Microphysics of Clouds and Precipitation* | formulae, as textbooks give them | how much light a drop takes out (anomalous diffraction), the corona's rings, how the rest is thrown on; how fast vapour diffuses to a drop. The air's own dampness and the vapour's pressure are the page's (Graphics, below) |
| the index of refraction of air, 1 + 2.77 × 10⁻⁴ at sea level's density; Snell's law; G. S. Settles, *Schlieren and Shadowgraph Techniques* (2001), for how such pictures look | textbook facts | how much a shock bends the light behind it, and the dark and the bright side of its line |
| R. Bristow-Johnson, *Cookbook formulae for audio EQ biquad filter coefficients*; G. Marsaglia, "Xorshift RNGs", *Journal of Statistical Software* 8(14), 2003 | published formulae | the two filters and the noise the boom's waves are made with |
| this project | — | the buffet's shape and strength; the specks the drops form on (15,000 to a cubic centimetre) and the speed over the wings; the hull's low modes and what they do to an eye; how much stronger than life the light is bent (400 times) and the shocks' dark and bright lines; the canopy's and the wing's shares of the bow shock; a focus's spike (10 ms); the crackle, the low blow, the echoes and every level; the camera's part, the words, the spectator's places and lens, the grit and the dust; how a boom's loudness follows its pressure |
#### The open Ring's air

`flight/orbit/core/ring_air.cpp`, `ring_wind.cpp`, `orbit_ring_air.h`, `ring_air_state.h` and `test/test_ring_air.cpp` are
ours, MIT, as is the design (`flight/orbit/handoff/RING_AIR_SPEC.md`). What is taken below is taken as facts and relations; no code is
copied.

| source | licence | what is taken |
|---|---|---|
| a gas at rest in a turning frame, hydrostatic balance and the ideal gas | textbook | the plateau's fall of pressure with height, and that still air there moves at ω × r among the stars |
| U.S. Standard Atmosphere, 1976 (above) | public domain, a work of the US government | the floor's density, pressure and temperature, and the gas constant |
| R. E. Kuhn and J. Eshleman, *Ground Effects on V/STOL and STOL Aircraft: A Survey*, NASA TM-86825 (1985) | public domain, a work of the US government | why a hovering jet's suck-down goes as the inverse square of the height |
| R. E. Kuhn, D. C. Bellavia, D. A. Wardwell and V. R. Corsiglia, *On the Anomalies in Single-Jet Hover Suckdown Data*, NASA TM-102261 (1991), which gives L. A. Wyatt's correlation (Ministry of Aviation, CP 749, 1962) | public domain, a work of the US government; the correlation is a fact | the measured suck-down of a flat plate with a jet at its middle, to say how gentle the sketch's chosen one is; none of its numbers is in the core |
| P. Hrycak, D. T. Lee, J. W. Gauntner and J. N. B. Livingood, *Experimental Flow Characteristics of a Single Turbulent Jet Impinging on a Flat Plate*, NASA TN D-5690 (1970) | public domain, a work of the US government | the length of a turbulent jet's core, 6.0 to 6.7 of its diameters, and the fall of its wash along a plate it strikes, 1.4 (D/r)^1.12 of its speed at the nozzle |
| the logarithmic wind profile, von Kármán's spectrum of turbulence, and a sum of random modes for it (the sources of "The wind", above) | as there | for `ring_wind.cpp`, the wind over the floor: how the breeze grows with height, and how the gusts' strength is shared among their sizes |
| G. I. Taylor, "The spectrum of turbulence", *Proceedings of the Royal Society A* 164 (1938), 476–490 | the paper's idea | that the wind carries its eddies along with it nearly unchanged |
| stream functions and solenoidal modes | textbook | a flow made so that as much comes to any place as leaves it |
| this project | — | the skin and its field, every size of the layer, the suck-down's constants and its cap, the jet's effective diameter, how it fans out in vacuum, the wash that lifts dust, every number of the wind over the floor, and the yokes |

#### The flight home

`core/return.cpp`, `web/src/return-view.js`. Methods only: no code or data file is taken from any of
these, and the code is ours.

| source | licence | what is taken |
|---|---|---|
| K. Sutton and R. A. Graves Jr., *A general stagnation-point convective-heating equation for arbitrary gas mixtures*, NASA TR R-376 (1971) | public domain, a work of the US government | the stagnation point's heat flux, q̇ = k √(ρ / R<sub>n</sub>) V³, and its constant for the Earth's air, 1.7415 × 10⁻⁴ in SI units. The nose radius, 1 m, is ours |
| P. Lu, "Entry guidance: a unified method", *Journal of Guidance, Control, and Dynamics* 37(3), 2014 | the paper's method | the numerical predictor-corrector: the rest of the entry flown forward with the vehicle's own model each guidance cycle, the bank's size on a profile whose one parameter is moved until the predicted miss at the entry's end is nil; the quasi-equilibrium glide as the condition a steady glide's sink rate is damped toward. Ours is simpler: the profile linear in speed (Lu's is in energy), a secant step on its start, the miss measured as path to go at a gate |
| P. Lu, C. J. Brunner, S. J. Stachowiak, G. F. Mendeck, M. A. Tigges and C. J. Cerimele, "Verification of a fully numerical entry guidance algorithm", *Journal of Guidance, Control, and Dynamics* 40(2), 2017 | the paper's method | after it: fading-memory filters on the ratios of the sensed to the modelled lift and drag accelerations, which scale the predictor's model in flight. The memory (10 s), the threshold below which the air teaches nothing, and the second pair against the air data's dynamic pressure below Mach 4 are ours |
| J. C. Harpold and C. A. Graves Jr., "Shuttle entry guidance", *Journal of the Astronautical Sciences* 27(3), 1979 | the paper's method | the lateral logic: the bank reverses when the bearing to the target passes a deadband that narrows as the speed falls. Our deadband, 8 to 12°, is on the bearing to where the glide joins the circle below |
| T. E. Moore, *Space Shuttle entry terminal area energy management*, NASA TM-104744 (1991) | public domain, a work of the US government | the heading alignment circle: a circle tangent to the extended centreline, flown to and round onto the final, with the energy to spend reckoned over the path to go. Ours spends it by angle of attack and whole turns round the circle, not a speed brake, and the drive is relit for a powered final |
| radiative equilibrium (Stefan and Boltzmann) | physics | the skin's temperature, the heat flux and the air's own temperature against εσT⁴, emissivity 0.85 (ours) |
| E. B. Wilson, "Probable inference, the law of succession, and statistical inference", *Journal of the American Statistical Association* 22 (1927) | the paper's method | the 95 % interval on a Monte Carlo's success rate |
| SplitMix64: G. L. Steele, D. Lea and C. H. Flood, "Fast splittable pseudorandom number generators", OOPSLA 2014; S. Vigna's C version | the published algorithm; Vigna's code is public domain | the Monte Carlo's generator: its increment and its two multipliers; the instruments' errors and the wind's draws from their seeds |
| G. E. P. Box and M. E. Muller, "A note on the generation of random normal deviates", *Annals of Mathematical Statistics* 29 (1958) | the paper's method | the instruments' noise, normal deviates from pairs of uniform ones |
| a turn coordinator's balance: an aeroplane flown with no side force on it has no sideslip | general aviation knowledge | the guidance takes the sideslip from the side force its accelerometers feel, not from a vane, in working out the wind across the craft |
| the approach speed's wind additive, as airliners' procedures add a share of the headwind to the approach speed | general aviation knowledge; no document is copied | the idea; our share, a third of the headwind up to 7.5 m/s, is ours |
| lowering an orbit's top by a burn at its lowest point, tail first, before a de-orbit burn from the round orbit | textbook orbital mechanics | the two-burn way home from an orbit far from round; when it is taken (no pass within a day, the top 200 km over the bottom) is ours |
| this project | — | the pass's margin (an entry from the planned burn shot with lift over drag a fifth short of the model's, the bank moved as the corrector would), the instruments' errors and their sizes, the wind estimate's memory, the terminal area's rule for a turn more round the circle, the final's stiffening lateral law, and the approach's sink limit |
| `booster-lander-simulator`, this project's owner's 6-DOF propulsive-landing simulator | MIT | a practice, read and not ported: predictors shoot forward only, never integrating the plant back; a controller is judged by its success rate over many dispersed runs, with an interval, and development pools are kept apart from held-out pools flown once. No code taken |
| this project | — | the plan (the pass search, the late pass taken with more bank, the burn to a 60 km low point), the entry's angle of attack schedule and its easing, the limits and their margins, the gate, the terminal area's and the approach's laws, the flare and the rollout, the feed-forward of the Earth's turn on the final, the dispersions and their boxes, the glow and the trail |

#### The Sun and the Moon

`core/sky.cpp` and `core/orbit_sky.h` are ours: the code is written from the methods below, and
`test/test_sky.cpp` holds it to each method's worked example and to an ephemeris that shares nothing
with them. The page's part (`web/src/sky.js`, `sky-model.js`, `moon-face.js`) is ours too: the Moon's
face is painted by code from the Gazetteer's numbers, the stars drawn from Wikidata's, and no image of
the Moon or the sky was copied or ships. `web/test/sky.test.mjs` holds the page's Moon, as seen from
KDFW, to Horizons.

| source | licence | what is taken |
|---|---|---|
| J. Meeus, *Astronomical Algorithms*, 2nd ed. (Willmann-Bell, 1998) | a textbook's methods and published constants; it prints no code | the Julian Day (ch. 7); Greenwich sidereal time (ch. 12); precession from J2000.0 (ch. 21); the mean obliquity and the nutation's four largest terms (ch. 22); the Sun by the low-accuracy method, 0.01° (ch. 25); the Moon (ch. 47): the five fundamental arguments and tables 47.A and 47.B whole, 60 terms in longitude and distance, 60 in latitude, and the additive terms, about 10″; the phase angle (ch. 48); the Moon's attitude from Cassini's laws, which gives the optical librations (ch. 53). Formulae and coefficients are written out in `sky.cpp`; the tests reproduce the book's examples 7.a, 12.a, 12.b, 21.b, 25.a, 47.a, 48.a and 53.a: its series and sums to the last digit it prints, its apparent places to an arcsecond (the book's examples carry the full nutation or a one-term shortcut, the core the four terms) |
| M. Chapront-Touzé and J. Chapront, *The lunar ephemeris ELP 2000*, Astronomy and Astrophysics 124 (1983) | — | named for the record: the lunar theory whose principal terms the book's tables carry. Nothing is taken from the paper itself |
| NASA/JPL Horizons (ssd.jpl.nasa.gov/horizons), ephemeris DE441, queried 2026-11-12 | a public service of the US government; nothing of it ships | the independent values the tests hold the core to, copied by value into `test_sky.cpp`: the Sun's and the Moon's apparent places, distances and place in KDFW's sky on 2026-11-12 at 19:00 and 20:00 UTC and on 2026-12-24 at 03:00 UTC, the Moon's lit fraction, phase angle, sub-Earth point and pole angle there, the local sidereal time, the Moon's lit fraction on 1969-07-20, and the Sun's and the Moon's closest approach over KDFW on 2024-04-08. Against it over 2018 to 2034 the core's Moon stays within 7″ and 41 km and its Sun within 21″. And into `sky.test.mjs`, the Moon as seen from KDFW at those three times: its lit fraction, phase angle, sub-observer point, pole angle and angular diameter |
| Gazetteer of Planetary Nomenclature, IAU Working Group for Planetary System Nomenclature and USGS Astrogeology Science Center (planetarynames.wr.usgs.gov): the Moon's named features as a shapefile, `MOON_nomenclature_center_pts.zip` (23,845,070 bytes, SHA-256 `8093d4028a944f0db5a16a96262f1117872440edd599241df7278065f2b8a9d3`), and the pages of 42 features, downloaded 2026-11-12 | public domain: the shapefile's metadata gives its use constraints as "Public domain."; a work of the US government | packed by `web/tools/moon.mjs` into `web/data/moon.js` (the inputs' sizes and digests in its header): the outlines of 42 maria, lacus, sinus and paludes, simplified to 0.15°, and the centre and diameter of the 4,164 named craters of 8 km and more within 100° of the near side's middle; the names, centres and diameters of 40 craters treated by name (rays, dark floors). The shapefile and the pages are not in the repository |
| Wikidata (www.wikidata.org), through its query service, 2026-11-12 | CC0 1.0 | packed by `web/tools/stars.mjs` into `web/data/stars.js` (the answers' sizes and digests in its header): the 8,615 stars with a V magnitude under 6.5, their right ascension and declination for J2000.0, their magnitude, and their spectral class, read as a B−V colour. Clusters, nebulae, galaxies, novae, supernovae, planets and entries with no spectral class are left out. The Yale Bright Star Catalogue was the first choice; HEASARC, which serves its fifth edition, says Yale or its authors may still hold its copyright, so it is not used |
| R. J. Pike, *Size-dependence in the shape of fresh craters on the Moon*, in *Impact and Explosion Cratering* (Pergamon, 1977) | the paper's measured relations | the depth and rim height of a fresh lunar crater from its diameter: 0.196 D^1.010 and 0.036 D^1.014 km below 15 km, 1.044 D^0.301 and 0.236 D^0.399 above. How far each crater is worn is this project's |
| H. Seeliger (1888), the Lommel–Seeliger law of a dusty surface: brightness as cos i / (cos i + cos e) | textbook | the Moon's shading, which leaves its full disc as bright at the limb as at the middle; and the law's whole-disc light at phase angle α, 1 − sin(α/2) tan(α/2) ln cot(α/4) |
| *Allen's Astrophysical Quantities* (4th ed., A. N. Cox, ed., 2000): the Moon's magnitude with phase angle, 0.026 \|α\| + 4 × 10⁻⁹ α⁴ | published values | how much faster the real Moon fades with phase than the law alone: the ratio, held beyond 150° |
| the IAU's radii: the Moon's mean 1,737.4 km; the Sun's nominal 695,700 km (IAU 2015 Resolution B3) | facts | the discs' sizes |
| this project | — | the default epoch; Terrestrial Time taken as UTC + 69.184 s and UT1 as UTC; the range of dates taken, 1900 to 2100. On the page: the plains' tones and colours, the highlands' mottling, how worn each crater is, the rays (how many, how long, and their directions, a seeded draw but for Tycho's long ray to Bessel), the dark floors and the bright young craters, Reiner Gamma's swirl and the Aristarchus plateau's dark patch, and the outlines of Mare Frigoris and Mare Insularum, where the Gazetteer gives a box and a circle; the eye's adjustments (the Moon's own exposure with no tone curve, its fall with phase at the power 0.35, earthshine lifted 250 times); the Sun's glare; the stars' sizes, brightness and tints, and the spectral classes' B−V; the telescope's 1.4° |

#### The craft and its effects

`flight/orbit/core/craft.cpp`, `orbit_craft.h`, `web/src/craft*.js`, `web/src/fx*.js`, the bent light in `pipeline.js`,
`web/tools/shoot.mjs` and their tests are ours, MIT. The craft is an original design, and its lettering and its emblem are
drawn by code: no font, image or model is used. What is taken below is taken as formulas and methods; no code is copied.

| source | licence | what is taken |
|---|---|---|
| one-dimensional nozzle flow and Prandtl and Meyer's turn, as any text on gas dynamics has them (e.g. H. W. Liepmann and A. Roshko, *Elements of Gasdynamics*, 1957) | textbook | the Mach number of a pressure ratio, a stream's area by its Mach number, how far it turns at the lip: the exhaust's shape (`fx-math.js`, `exhaust`). The chamber's pressure and the gas's ratio of heats are chosen |
| D. C. Pack, "A note on Prandtl's formula for the wave-length of a supersonic gas jet", *Quarterly Journal of Mechanics and Applied Mathematics* 3 (1950) | the paper's result | the length of a shock cell, 1.306 D √(M² − 1): the diamonds' spacing |
| J. C. Lau, P. J. Morris and M. J. Fisher, "Measurements in subsonic and supersonic free jets using a laser velocimeter", *Journal of Fluid Mechanics* 93 (1979) | the paper's result | the length of a jet's core, 4.2 + 1.1 M² widths: how far the glow lasts in air |
| G. A. Simons, "Effect of nozzle boundary layers on rocket exhaust plumes", *AIAA Journal* 10 (1972) | the paper's idea | that in a vacuum the density falls off the axis as a high power of a cosine, so that a plume's bulk keeps well inside its edge |
| C. Kulla and M. Fajardo, "Importance sampling techniques for path tracing in participating media", *Computer Graphics Forum* 31 (2012) | the paper's method | samples along a ray spaced evenly in angle as seen from a light, here the nozzle's mouth |
| B. E. Bayer, "An optimum method for two-level rendition of continuous-tone pictures", 1973 | the paper's method | the order in which neighbouring pixels start their steps through a volume |
| G. Magnus's formula with D. Sonntag's constants (1990), over water and over ice | published constants | the pressure at which air is saturated: the mist over the wing (`saturation`, `condensed`) |
| E. Schmidt (1941) and H. Appleman (1953), with U. Schumann's fit, "On conditions for contrail formation from aircraft exhausts", *Meteorologische Zeitschrift* 5 (1996) | the papers' result | the temperature under which a trail forms (`contrail`). That the drive burns as hydrogen would is chosen: it is a fiction |
| Planck's law, in Wien's form, and Stefan and Boltzmann's | textbook | the colour and brightness of hot tiles, carbon and brakes, and how fast they cool (`hotLight`, `follow`) |
| T. Lottes, *FXAA* (NVIDIA white paper, 2009) | the paper's idea | smoothing an edge in the finished picture by blending along it. The working is this project's: only beside what is brighter than the screen can show, along the slope's own right angle, and never on a thin line (`pipeline.js`, `SMOOTH`) |
| photographs and accounts of slender deltas at high attack and of returning spacecraft | general knowledge; no image is copied or shipped | that vortices roll up off the leading edges and burst, and that an entry glows salmon and orange. The sizes of the suctions, the humidity by height and every colour are chosen |

#### Graphics

The tiers, the Ring's detail and its flight deck, the craft, the Earth's lighting and its night lights,
the page's layout, and how the page holds its frame rate (`flight/orbit/README.md`, Graphics). Every texture is still painted by code, into
typed arrays (`web/src/paint.js`); no image, model or font file ships.

| source | licence | what is taken |
|---|---|---|
| Natural Earth 1:10m populated places, `geojson/ne_10m_populated_places_simple.geojson` (4,932,147 bytes, SHA-256 `fd3fa867a320cbd5c5b6bb5bc550afeec2939fb2cef688e508007282a55ac42f`), from `nvkelso/natural-earth-vector` at `ca96624` (version 5.2.0-pre), downloaded 2026-11-12 | public domain: "All versions of Natural Earth raster + vector map data … are in the public domain" (its `LICENSE.md`) | each place's point and its urban population (`pop_max`), coded by `flight/orbit/web/tools/places.mjs` into `web/data/places.js`, 7,332 places of 7,342 (those with no population dropped); the night side's lights are painted from them, a spot for each town whose spread and brightness by population are this project's. The GeoJSON file is not in the repository |
| three.js's post-processing examples, `examples/jsm/postprocessing/UnrealBloomPass.js` and `OutputPass.js`, from the installed `three` 0.186.1 (§2) | MIT | the glow pass and the pass that tone-maps the picture onto the canvas, used as they are and bundled with three.js; `web/src/pipeline.js` replaces the glow's bright-pass shader (a clamp, and NaN dropped) and makes the output opaque |
| three.js's AgX tone mapping (Filament's, after Blender's) | MIT | the tone curve, as three.js has it. The look applied in its slot (a power of 1.18, saturation 1.22) is this project's, after Blender's "Punchy" look as a method |
| C. Cox and W. Munk, *Measurement of the roughness of the sea surface from photographs of the Sun's glitter*, J. Opt. Soc. Am. 44 (1954) | the paper's method | the sea's glint as a distribution of its waves' slopes, Gaussian in their tangent; the variance, a light breeze's, is this project's choice |
| E. Bruneton, *Precomputed Atmospheric Scattering: a New Implementation* (2017) | its constants as physical data; the implementation's code (BSD-3-Clause) is not used | ozone's absorption coefficients at the three colours and its layer from 10 to 40 km, as 1g's atmosphere has them |
| NACA Report 460, *The characteristics of 78 related airfoil sections* (1933) | public domain, a work of the US government | the four-digit sections' thickness distribution, for the craft's wing along its chord |
| the airglow's green line (atomic oxygen at 557.7 nm, near 95 km) | textbook | its height and colour; how bright it is drawn is this project's |
| the owner's booster-lander-simulator (`ui/src/fx/plume.ts`, `ui/src/scene/postfx.ts`, its `DECISIONS.md`, D-010), Bo Chen, read from a clone | MIT | ideas, no code: the picture kept in HDR with AgX's roll-off and a glow over only what is brighter than white; the plume as a marched volume whose shock diamonds open out and fade as the air thins; the plume made the brightest thing in the frame. The shaders here are written for three.js's WebGL renderer, where its are TSL for WebGPU. Its volumetric cloud deck is not adopted: the sketch's own heaps of cloud ("The Earth", below) share no method with it but a ray walked through a volume |
| J. Kopf, M. F. Cohen, D. Lischinski and M. Uyttendaele, *Joint bilateral upsampling*, ACM Transactions on Graphics 26(3), 2007 (SIGGRAPH) | the paper's method | the idea of bringing a result worked out at a fraction of the picture's size up to full size with something known at full size as the guide (`web/src/earth.js`, the composite). Here the guide is each pixel's own geometry, worked out exactly: which side of the limb its ray falls and how far its ground is; the samples, all on the pixel's side, count bilinearly. Where they cannot follow (the air's band along the limb, the far ground's haze, the limb itself, the Sun's disc), a band and a square of geometry are worked out in full. The band's edges, from the sphere's geometry, and the thresholds are this project's |
| D. Binks, *Dynamic Resolution Rendering*, Intel (2011) | the article's idea | drawing fewer pixels while frames come slowly and more again when they come quickly, to hold a frame rate (`web/src/adapt.js`). The control law is this project's: the rungs, the windows and their trimmed mean, how far a step down goes, the tries above and their waits, a step down undone when it does not help, the GPU's own time where the browser gives it, and the tiers stepped down and up |
| R. M. Metcalfe and D. R. Boggs, *Ethernet: distributed packet switching for local computer networks*, Communications of the ACM 19(7), 1976 | the paper's method | binary exponential backoff, for the tries at a larger picture: after each that fails, twice the wait before the next, to a cap |
| this project | — | the tiers and how a device's report places it in one; the Ring's plan (its walls, ribs, girders, trusses, lift tubes, glazing, town, radiators, solar mast and lights) and its flight deck, drawn to the deck's numbers (`RING.deck`, from orbit_core.h's `OC_DECK_*`); the craft's shape, tiles, panels and plume; the Earth's land colours, fields, relief, clouds and their shadows, and its lighting brought to the craft's scale; the depth slices; the page's layout; the frame rate's controller and its constants; the Earth worked out at half the size at low; the Ring's and the craft's static parts merged a mesh to each material (`web/src/merge.js`) |

#### The Earth

The globe, its air, its weather, north Texas round the start, the night's lights, the planets and the Milky Way
(`flight/orbit/README.md`, "The Earth" under Graphics): `web/src/earth*.js`, `web/src/sky-planets.js`, `sky-milky.js`,
`web/tools/earth.mjs`, `country.mjs`, `look.mjs`, `time-earth.mjs`. Ours, MIT. No picture ships: the data below are kept as
coarse grids of small numbers and as lines, and every colour is painted by code. The downloads, of 2026-12-23, are not in the
repository; `web/data/earth.js` and `web/data/country.js` carry each file's size and SHA-256.

| source | licence | what is taken |
|---|---|---|
| NOAA National Centers for Environmental Information, *ETOPO 2022* (doi:10.25921/fd45-gt74), the 60-second ice-surface GeoTIFF, 465,969,062 bytes, SHA-256 `9d27d4b8ea8e76977e2988bca667d7c8fa68b927355feffcddd6b4875a7fd08e` | CC0 1.0: "NOAA waives any potential copyright and related rights in these data worldwide through the Creative Commons Zero 1.0" (its metadata record at data.noaa.gov). "Not to be used for navigation" | the world's heights, averaged to a quarter of a degree and kept in 111 steps of their square root, and how shallow the sea is to 200 m, in 16: 167 KB |
| NASA MODIS, land cover type (MCD12Q1, the IGBP's classes, 2020) and monthly vegetation index (MOD13A3, 2021), as maps from NASA's Global Imagery Browse Services (GIBS), whose published colour maps turn each colour back into its class or its NDVI | a work of the US government. The LP DAAC, which holds both, has it that "MODIS data and products acquired through the LP DAAC have no restrictions on subsequent use, sale, or redistribution"; read on 2026-12-23 as Google Earth Engine's catalogue quotes it, the LP DAAC's own page being out of reach that day. GIBS asks for an acknowledgement: we acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS) | the land's cover, gathered into 12 kinds at 20 km a cell, and its greenness in the year's best month at 28 km in 16 steps: 156 KB |
| NASA, *Blue Marble: Next Generation* (R. Stöckli and others, NASA's Earth Observatory, 2005), August 2004, from GIBS | NASA's: "NASA content – images, audio, video, and media files used in the rendition of 3-dimensional models, such as texture maps and polygon data in any format – generally are not subject to copyright in the United States", with leave for "computer graphical simulations and Internet Web pages" (nasa.gov, Images and Media Usage Guidelines) | not the picture: only how light, how red and how blue bare ground is, read where the cover says it is bare and averaged to three quarters of a degree: 73 KB. And, by eye, the range of tones forests, crops and deserts have in it |
| Natural Earth 1:10m lakes, lakes of North America, rivers and lake centrelines, rivers of North America, roads and urban areas, from `nvkelso/natural-earth-vector` at `ca96624` | public domain (its `LICENSE.md`, as in the row above for its 1:50m land) | what lies within 300 km of KDFW, simplified: 33 lakes, 51 towns' outlines, 62 stretches of river and 336 of road: 47 KB |
| G. B. Airy, "Tides and waves", *Encyclopaedia Metropolitana* (1845); G. G. Stokes, "On the theory of oscillatory waves", *Transactions of the Cambridge Philosophical Society* 8 (1847); M. S. Longuet-Higgins, "The effect of non-linearities on statistical distributions in the theory of sea waves", *Journal of Fluid Mechanics* 17 (1963) | textbook; the papers' methods | the Gulf's waves (`core/sea.cpp`): the speed deep water gives a wave's length, and what the second order adds to a sum of them, the crests sharpened and the troughs flattened. The waves themselves are chosen |
| E. Bruneton, F. Neyret and N. Holzschuch, "Real-time realistic ocean lighting using seamless transitions from geometry to BRDF", *Computer Graphics Forum* 29(2), 2010 | the paper's method; none of its code | the idea that a wave too small for a pixel goes from the shape into the roughness, and the mean of what a rough sea mirrors (its fit to the mean Fresnel share); the working here is this project's (`web/src/sea-water.js`) |
| E. Bruneton and F. Neyret, "Precomputed atmospheric scattering", *Computer Graphics Forum* 27(4), 2008; E. Bruneton, *Precomputed Atmospheric Scattering: a New Implementation* (2017) | the papers' method, and ozone's cross-section as physical data; the implementation's code (BSD-3-Clause) is not used | the layout of the transmittance table, by the distance to the air's top and to the horizon; ozone's absorption at 612, 549 and 464 nm against its value at 550 |
| S. Hillaire, "A scalable and production ready sky and atmosphere rendering technique", *Computer Graphics Forum* 39(4), 2020 | the paper's method; no code read | the light scattered more than once as a table of second scatterings summed as a geometric series, and the sky from the eye as one small table a frame. Taking the ground's haze from the same table, its layout for eyes above the air, and keeping the phases out of it are ours |
| W. M. Cornette and J. G. Shanks, "Physically reasonable analytic expression for the single-scattering phase function", *Applied Optics* 31(16), 1992 | the paper's formula | the haze's phase function |
| K. Perlin, "An image synthesizer", SIGGRAPH 1985, and "Improving noise", 2002; S. Worley, "A cellular texture basis function", SIGGRAPH 1996 | the papers' methods | gradient noise and cell noise, for the two noise blocks |
| J. Jimenez, "Next generation post processing in Call of Duty: Advanced Warfare", SIGGRAPH course, 2014 | the talk's formula | the interleaved gradient noise that dithers the walk through the heaps |
| I. H. Witten, R. M. Neal and J. G. Cleary, "Arithmetic coding for data compression", *Communications of the ACM* 30(6), 1987; M. J. Weinberger, G. Seroussi and G. Sapiro, "The LOCO-I lossless image compression algorithm", *IEEE Transactions on Image Processing* 9(8), 2000 | the papers' methods | the arithmetic coder, in its two-symbol form, and the guess of a cell from its neighbours, for the packed grids |
| E. M. Standish, *Keplerian elements for approximate positions of the major planets*, Jet Propulsion Laboratory (ssd.jpl.nasa.gov/planets/approx_pos.html), table 1; JPL's Horizons, for the test's reference | facts, from a US government laboratory's page | the planets' elements and their rates, 1800 to 2050; five places and magnitudes for 2026-11-13 to test against |
| J. Meeus, *Astronomical Algorithms*, ch. 41 | textbook | the planets' magnitudes by distance and phase |
| A. Blaauw, C. S. Gum, J. L. Pawsey and G. Westerhout, "The new I.A.U. system of galactic coordinates", *MNRAS* 121, 1960, for J2000.0 | facts | the galaxy's pole and centre |
| the *International Geomagnetic Reference Field*, 14th generation (IAGA, 2024) | a published scientific standard, its coefficients facts | the magnetic dipole's axis for 2025, from g10, g11 and h11: 80.8° N 72.8° W, about which the aurora hangs |
| refraction in an exponential atmosphere, and Chapman's function for a grazing path | textbook | the bending of the Sun's light by height and direction |
| this project | — | everything else: the tones the land is painted in, its seasons and snow, the day's weather, the heaps, the fields, creeks, woods, streets and towers of Texas, the lamps and their places, the aurora's folds, the storms' flashes, the Milky Way's painting, the exposure and the print, and every number not named above |

Nothing here is a forecast, a survey or a map to steer by.

#### The Range

`flight/orbit/core/range*.{h,cpp}`, `core/orbit_range.h`, `tools/range_make.cpp`, `web/src/range*.js` and their tests are ours, MIT. The mountains are
nobody's: no height map, no picture and no mesh of a real place or of anyone else's went into them.

| source | licence | what is taken |
|---|---|---|
| J. Braun and S. D. Willett, "A very efficient O(n), implicit and parallel method to solve the stream power equation governing fluvial incision and landscape evolution", *Geomorphology* 180–181 (2013), 170–179 | the paper's method | wearing land down by its rivers: the height of each place solved from the place its water goes to, from the mouths upward, in steps as long as one likes. No code of theirs was read |
| R. Barnes, C. Lehman and D. Mulla, "Priority-flood: an optimal depression-filling and watershed-labeling algorithm for digital elevation models", *Computers & Geosciences* 62 (2014), 117–127 | the paper's method | water led out of every hollow over its lowest sill, by a queue of places from the lowest up |
| P.-E. Danielsson, "Euclidean distance mapping", *Computer Graphics and Image Processing* 14 (1980), 227–248 | the paper's method | what of a line is nearest to every place of a map, passed on from neighbour to neighbour |
| J. Duda, "Asymmetric numeral systems" (2009), arXiv:0902.0271 | the paper's method, given to the public domain by its author | packing the heights' small numbers by how often each comes |
| E. Catmull and R. Rom (1974); F. N. Fritsch and R. E. Carlson, "Monotone piecewise cubic interpolation", *SIAM Journal on Numerical Analysis* 17 (1980), 238–246 | textbook | the curve between the table's places; and the river's height along the Way, which never rises on the way down |
| F. Strugar, "Continuous distance-dependent level of detail for rendering heightmaps" (2009) | the paper's idea | a quadtree of squares, each larger the further off, its corners coming down onto the next coarser square's edges before that takes over. The shader is ours |
| this project | — | the plan of the valleys, the peaks, every number of the rock and the rain, the walls, the net, and every tone |

#### The map and the sound

The sound is made as it plays from the browser's Web Audio nodes; no sound file, sample or recording
ships. The map is drawn by code from the core's state and the coastlines already here. What is taken below
is taken as ideas, numbers and methods, and the code is this project's.

| source | licence | what is taken |
|---|---|---|
| The operator's ASTRA-7 warp-hull audio study, `astra-7/ASTRA_AUDIO` (`DESIGN_SPEC.md`, `Source/AstraAudio/WarpHullSynthNode.cpp`, at `2077332`), Bo Chen, 2026 | MIT | the voice: a drive heard through its hull, every layer driven by the state and none a recording. Its drone's partial ratios 1, 2, 2.98, 4.21 with gains 1, 0.5, 0.3, 0.18 (the drive's hum); a bank of eight hull modes on a stretched inharmonic series, which ours moves down a step for a smaller hull, damped less as the drive rises so that the hull rings under power and rings down after; two-operator FM with the modulator at π times the carrier, a shear that never resolves, with its DC blocker as a highpass; the soft ceiling tanh(1.15 x) × 0.85 on the master |
| The operator's booster-lander simulator, `DECISIONS.md` D-011 and `ui/src/audio/propagation.ts` and `crackle.ts` (at `e0e5769`), Bo Chen, 2026 | MIT | sound as an observer that writes nothing back; the delay by the time sound takes to arrive, 1 / r spreading, and the air's absorption as a lowpass whose corner falls log-linearly from 18 kHz at 150 m to 30 Hz at 20 km (its two anchors); crackle as shocklets at random, up to 900 a second at full thrust, leaning positive; a reverb whose impulse response is made in code; a panner through a head (HRTF) |
| The operator's subsim, `spec/SPEC-dsp.md` REQ-AUDIO-005 (at `ceb0059`), Bo Chen, unpublished | none stated; an idea only | that compressed time is not played as if it were real: here quieter at each doubling and silent from 50×, not muted above 1× |
| K. Sutton and R. A. Graves, *A general stagnation-point convective-heating equation for arbitrary gas mixtures*, NASA TR R-376 (1971) | public domain, a work of the US government | the stagnation heating k √(ρ / r) v³ with k = 1.7415 × 10⁻⁴ for air, which an entry's plasma is as loud as |
| H. D. Curtis, *Orbital Mechanics for Engineering Students*, algorithms 3.3 and 3.4; D. A. Vallado, *Fundamentals of Astrodynamics and Applications* | textbook methods | the map's Kepler's problem by the universal variable: Stumpff's functions, Newton's method on Kepler's equation, the Lagrange coefficients (Curtis), and the starting guess for a hyperbola (Vallado). As methods; the code is ours |
| W. H. Clohessy and R. S. Wiltshire, *Terminal guidance system for satellite rendezvous*, Journal of the Aerospace Sciences 27 (1960) | the paper's result | the frame that turns with a round orbit (radial, along the track, across it) that the map draws a rendezvous in; and, as a test, that a craft 1 km below drifts ahead at 3/2 n Δh |
| Natural Earth's coastlines and lakes (above) | public domain | drawn again by the map, on its globe and its ground track, from `web/data/land.js` |
| ISO 9613-1:1993, *Acoustics — Attenuation of sound during propagation outdoors — Part 1: Calculation of the absorption of sound by the atmosphere* | the standard's formula, as a method; no text of the standard is copied | the air's absorption of sound by frequency, temperature, humidity and pressure (the oxygen's and the nitrogen's relaxation and the classical term), coded in `airAbsorption`; a test holds it to the values ISO 9613-2's table 2 gives at 10 and 20 °C |
| W. C. Sabine (1900) and C. F. Eyring, *Reverberation time in "dead" rooms*, J. Acoust. Soc. Am. 1 (1930); the critical distance after Hopkins and Stryker (1948) | textbook methods | each room's reverberation time by octave from its volume, its surfaces and the air, −S ln(1 − ᾱ) + 4mV; its diffuse field against a sound's own, √(16π / A) |
| tables of absorption coefficients by octave, 125 Hz to 4 kHz, for grass and turf, trees, water, heavy glass, concrete and paving, rubber flooring, perforated metal over an absorber, steel panels, as textbooks of architectural acoustics reproduce them | facts, rounded | the coefficients in `MATERIALS`; their ends at 63 Hz and 8 kHz, and which material stands for which surface of the band, the lobby and a car, are this project's |
| G. B. Whitham, *The flow pattern of a supersonic projectile*, Comm. Pure Appl. Math. 5 (1952); H. W. Carlson, *Simplified sonic-boom prediction*, NASA TP-1122 (1978) | a method; Carlson's is public domain, a work of the US government | the boom heard where the Mach cone's surface passes the ear, an N-wave whose overpressure falls as the distance to the −¾, with the air's pressure where it is made and where it is heard; the N-wave's length from the craft's at the cone's angle. A rule of scale from them, not Carlson's whole method |
| M. Minnaert, *On musical air-bubbles and the sounds of running water*, Phil. Mag. 16 (1933) | the paper's result | a bubble rings at about 3.26 m/s over its radius in water at a bar: the canal's bubbles |
| R. McN. Alexander and A. S. Jayes, *A dynamic similarity hypothesis for the gaits of quadrupedal mammals*, J. Zool. 201 (1983) | an idea | the Froude number's similarity: at a given v² / g L the cadence goes as √(g / L), which with the cadence's rise with the speed (to the 0.4, fitted here to 1.87 steps a second at 1.4 m/s and 2.85 running at 4) makes the walk's g to the 0.3 |
| J. W. Cooley and J. W. Tukey, *An algorithm for the machine calculation of complex Fourier series*, Math. Comp. 19 (1965) | textbook method | the transform the rooms' answers are made with, frame by frame in the frequency domain |
| ITU-R BS.1770-4, *Algorithms to measure audio programme loudness and true-peak audio level* (2015) | the recommendation's method and its filters' coefficients, as facts; no text of it is copied | how loud a sound is, for the tests and the levels (`web/test/loudness.mjs`): the K-weighting, the 400 ms windows and their two gates, the peak between the samples at four times the rate. Its own calibration tones are the test of it; on three renders ffmpeg's `ebur128` gave the same to 0.1 |
| M. J. Lighthill, *On sound generated aerodynamically. I*, Proc. R. Soc. Lond. A 211 (1952) | the paper's result | a jet's noise power goes as the density of the air it is let into. With the pressure a power has going as the density's square root where it is heard, the pressure at an ear goes as the square root of the two densities multiplied (`carry`). It is the law of a jet no hotter than its air, taken for the drive's |
| the flow of a perfect gas through a nozzle to a given pressure, as textbooks of gas dynamics and rocket propulsion have it | textbook method | how wide the plume is where its pressure has met the air's, and so its note, as one over that (`plumeWidth`); the chamber's hundred atmospheres and the gas's γ = 1.2 are this project's |
| C. K. W. Tam, M. Golebiowski and J. M. Seiner, *On the two components of turbulent mixing noise from supersonic jets*, AIAA 96-1716 (1996) | an idea | that a jet's mixing noise has one shape of spectrum whatever the jet, a broad haystack; the curve used here and its slopes are this project's |
| J. E. Ffowcs Williams, J. Simson and V. J. Virchis, *'Crackle': an annoying component of jet noise*, J. Fluid Mech. 71 (1975) | the paper's result | crackle is a skewed pressure, sharp rises and slow falls; the test asks the bed for it |
| K. M. Eldred, *Acoustic loads generated by the propulsion system*, NASA SP-8072 (1971) | public domain, a work of the US government | that a rocket is loudest well off its axis and gives little ahead of itself; the curve (`aimed`) is this project's, drawn to that |
| J. B. Allen and D. A. Berkley, *Image method for efficiently simulating small-room acoustics*, J. Acoust. Soc. Am. 65 (1979); a surface that holds no pressure, as textbooks of acoustics have it | textbook methods | the ways by the deck, by the top of the open Ring's air (which gives a wave back upside down) and by its walls, as images; that a sheet of air spreads a sound as a line's from beyond its own depth |
| Lord Rayleigh, *On bells*, Phil. Mag. 29 (1890), and the bell founders' trade | facts | the notes a bell is tuned to have: under the one it is known by, its hum an octave down; over it a minor third, a fifth, an octave. Which notes the six bells strike, how strong and how long each part is, and when they are struck, are this project's |
| G. Fant, *Acoustic theory of speech production* (1960) | textbook method | a voice as a buzz shaped by two resonances: the craft's alerts, which say no words. Their tunes are this project's |
| G. Marsaglia, *Xorshift RNGs*, J. Stat. Software 8 (2003); G. E. P. Box and M. E. Muller (above) | the papers' methods | every chance in the sound, seeded: the shifts 13, 17, 5; normal deviates from uniform ones |
| this project | — | the sound's instrument, its beds and every level and trim; the hull's modes for a 28 m craft; the runway's joints every 6 m; the flight deck's voices (the hover's thrum and its mode, the duct, the lift jet's whine, the roll posts, the actuators, the plating's modes) and how the jets' work is found from the craft's motion; thrust vectoring's (the gimbal's motors, the note bent, the groans) and the cooling bells' ticks; the Ring's rooms' shapes, their echoes and the lifts of the bands' answers; how the open Ring's land is asked for what is heard of it, how leaves, water, falls and a town sound and how far each is heard; the footsteps' surfaces, the canal, the draught, the lifts, the hatch; when the craft speaks, and what; the tour's tone. The map's views, its layout and the Ring's orbit found from the readouts |

#### The flight director

`core/fd.cpp`, `orbit_fd.h`, `fd_state.h`, `web/src/fd-view.js`, `fd-hud.js` and their tests are ours,
MIT. The guidance it shows is the crews' own (above, and "The flight home"); it runs their functions on a
copy of the state. What is taken below is taken as ideas and methods; no code is copied.

| source | licence | what is taken |
|---|---|---|
| the flight director and the primary flight display: a pitch bar and a bank bar the pilot flies the aircraft symbol onto, a bank scale with a commanded index, a flight path director to fly the velocity onto | general aviation knowledge | the ideas only: the bars, the single cue (here for the nose, since the crews command an attitude), magenta for what is commanded. The layout, the soft scales and the colours are this project's |
| the ILS's geometry: ICAO Annex 10, Volume I, as in 1f; and the FAA's *Aeronautical Information Manual*, 1-1-9, Instrument Landing System: a localizer course tailored to 700 ft wide at the threshold, a glide slope's coverage | public domain (the AIM, a work of the US government); ICAO as a method | as in 1f: full scale two dots, 350 ft either side of the centreline at the threshold in angle from the antenna; a dot of the glide slope 0.12 of its angle; the localizer received within 18 NM and 35° of the course, the glide slope within 10 NM and 8°. The runway's place, heading and length are `flight/web`'s (1f); the 3° path through 50 ft is the PAPI's there (`GLIDE`) |
| D. T. McRuer and H. R. Jex, "A review of quasi-linear pilot models", *IEEE Transactions on Human Factors in Electronics* HFE-8(3), 1967 | the paper's method | the test's person: a gain on each cue's error, limited at the stick's stops, a reaction time, 0.3 s, and lead where the craft lags (the flight home's person leads by 0.4 s); and that a gain too high for the delay and the craft's lag oscillates (here the roll in thin air). The gains are this project's |
| this project | — | which guidance runs in the shadow and when, the margins on its phases, the readouts, the shadow's start from oc_auto's pick and returnEngage, the localizer's antenna 1,000 ft past the far end (1f's typical siting) and the glide slope judged at the wheels, the 8 key's three modes, and the person's gains |

#### Thrust vectoring

`flight/orbit/core/tv.cpp`, `orbit_tv.h`, `tv_state.h`, `tv_internal.h`, the display (`show.cpp`, `orbit_show.h`, `show_state.h`), their
tests, the air past the burst in `core/orbit_core.cpp`, and the page's `web/src/tv-*.js` with their tests are ours, MIT, written fresh. Published methods and numbers only; no
code, table or picture is taken. Figures marked "read off" were read from the report's own graphs by eye, to a degree or so.

| source | licence | what is taken |
|---|---|---|
| W. H. Wentz Jr. and D. L. Kohlman, *Wind tunnel investigations of vortex breakdown on slender sharp-edged wings*, NASA-CR-98737 (1968), NTRS 19690005430; also *Journal of Aircraft* 8(3) (1971), 156–161 | public use permitted | where the vortices burst, by the edge's sweep, read off: at the trailing edge 33° of attack for 72.5° of sweep and 35 to 37° for 75, at the apex 50° and 51 to 55°. Between them, for this craft's 73 to 74°, we take 34 and 51. That a 72.5° wing's normal force is still 1.3 to 1.4 at 50 to 62°, from which the third more that the burst swirl gives our plate |
| L. A. Viterna and R. D. Corrigan, *Fixed pitch rotor performance of large horizontal axis wind turbines*, NASA CP-2230 (1982), 69–85, NTRS 19830010962 | public domain, a work of the US government | a stalled plate's drag broadside, 1.11 + 0.018 of the aspect ratio: 1.149 for this wing's 2.16 |
| X. Ortiz, D. Rival and D. Wood, "Forces and moments on flat plates of small aspect ratio with application to PV wind loads and small wind turbine blades", *Energies* 8(4) (2015), 2438–2453 | CC BY 4.0; facts only, nothing copied | the check on that number, 1.08 to 1.10 measured at aspect ratios 1.7 to 2.5; that the centre of pressure walks aft with the attack, from 0.42 of the chord at 40° to 0.50 at 90, which our arm's walk follows |
| L. T. Nguyen, M. E. Ogburn, W. P. Gilbert, K. S. Kibler, P. W. Brown and P. L. Deal, *Simulator study of stall/post-stall characteristics of a fighter airplane with relaxed longitudinal static stability*, NASA TP-1538 (1979), NTRS 19800005879 | public domain, a work of the US government | how a fighter's controls fade past the stall, read off: its roll control to a third by 40° of attack and a fifth by 60, its rudder to a fifth by 50 and nothing by 60; ours fade alike. Its fins turning the nose from the wind past 30° is not taken (`INVARIANTS.md`, GV2) |
| C. E. Brown, *The reversibility theorem for thin airfoils in subsonic and supersonic flow*, NACA Report 986 (1950), NTRS 19930092046 | public domain, a work of the US government | that a wing flown backward keeps its lift's slope; we take it for the attached part only, with no vortices |
| D. S. Miller and R. M. Wood, *Lee-side flow over delta wings at supersonic speeds*, NASA TP-2430 (1985), NTRS 19850021609 | public domain, a work of the US government | that where the flow square to the edge passes Mach 1 the rolled-up vortex gives way: why the entry keeps the air it had |
| A. H. Craven and A. J. Alexander, *An investigation of vortex breakdown at Mach 2*, College of Aeronautics Note Aero 158 (1963) | known to us by its abstract only | that a burst has been seen at Mach 2: why the fade from Mach 1 to 1.5 is called a choice |
| J. S. Orme, R. Hathaway and M. D. Ferguson, *Initial flight test evaluation of the F-15 ACTIVE axisymmetric vectoring nozzle performance*, NASA/TM-1998-206558, NTRS 19980228162 | public domain, a work of the US government | that a nozzle turning 20° any way has flown |
| K. W. Iliff and K.-S. C. Wang, *Flight-determined subsonic longitudinal stability and control derivatives of the F-18 High Angle of Attack Research Vehicle (HARV) with thrust vectoring*, NASA/TP-97-206539 (1997), NTRS 19980007172; J. T. Bosworth and P. C. Stoliker, *The X-31A quasi-tailless flight test results*, NASA TP-3624 (1996), NTRS 19960029101 | public domain, works of the US government | how fast such hardware moves, 80°/s and 60°/s: ours moves at 80 |
| S. A. Snell, D. F. Enns and W. L. Garrard, "Nonlinear inversion flight control for a supermaneuverable aircraft", *Journal of Guidance, Control, and Dynamics* 15(4) (1992), 976–984 | the paper's method; cited, not read past its abstract | that dynamic inversion, which the sketch's rate loop already was, is a way to fly past the stall |
| W. B. Herbst, "Future fighter technologies", *Journal of Aircraft* 17(8) (1980), 561–566, and "Dynamics of air combat", 20(7) (1983), 594–598 | the papers' idea; cited, not read past their abstracts | that turning past the stall on thrust buys room; the test's comparison is ours |
| M. Goman and A. Khrabrov, "State-space representation of aerodynamic characteristics of an aircraft at high angles of attack", *Journal of Aircraft* 31(5) (1994), 1109–1115 | the paper's method | not used: the lag we say we leave out (`INVARIANTS.md`, GV1) |
| this project | — | the share of the wing a burst leaves, x²; how the push's arm walks; the damping past the stall; the fins' shadow; the surfaces' last fifth, third and tenth; the limits, the rates and gains, the hang and the way back; the page's instrument and camera; the display's programme, its captions and the coach's words. The figures are called what they are; "cobra" and "tail slide" are common words for them, and no person's or programme's name is used |

The craft is a sketch's. Nothing here is a real aircraft's data, and no claim is made for any.

#### Rigour

`flight/orbit/INVARIANTS.md`, `flight/orbit/test/test_invariants.cpp` and `flight/orbit/evidence/` are
ours, MIT. Nothing in them is copied from the sources below; the two of the owner's are read for their
method, and Abacus is run, not shipped.

| source | licence | what is taken |
|---|---|---|
| Subsim, the owner's own submarine simulator (a private repository, read at `ceb0059`): its `INVARIANTS.md`, `GATES.md`, `CONVENTIONS.md`, and ADRs 0008 (determinism and numerics), 0011 (data with receipts) and 0016 (gates with negative controls) | the owner's own | as a doctrine. Each invariant names what enforces it. Each check is shown able to fail. A test that could not set up what it measures fails rather than passes. A tolerance is derived, never fitted. Every quoted number has a receipt. The same binary gives the same hash, and different builds a bounded deviation |
| Abacus, the owner's catalogue of certified math commands (a private repository; abacus 0.1.0 at `14025b5`, built outside this repository for this work) | MIT, the owner's | used, not shipped: its `check.contains`, `check.equal`, `check.units`, `units.const` and `float.inspect` certify the sketch's numbers. Its 76 requests and answers, each with its SHA-256 receipt, are in `flight/orbit/evidence/`, whose `INDEX.md` says what each backs; `abacus batch` re-runs them. Nothing of Abacus is in this repository or in any build |
| NIST, CODATA 2022 recommended values, through Abacus's frozen copy of NIST's table | facts | standard gravity, 9.80665 m/s², exact |
| IERS Conventions (2010), Table 1.1; WGS 84 (NIMA TR8350.2) | facts | the Earth's gravitational parameter, 3.986004418×10¹⁴ m³/s², which the core uses. The Earth's turn among the stars, 7.292115×10⁻⁵ rad/s, against which the core's 7.2921159×10⁻⁵ (2π over the mean sidereal day) was checked |
| H. Moritz, *Geodetic Reference System 1980* | facts | the Earth's mean radius, 6,371,008.8 m, of which the core's sphere is the kilometre |
| ISO 2533:1975, *Standard Atmosphere* | facts | the gas constant the core uses, 287.05287 J/(kg K), the 1976 standard's own being 287.05307 |
| The Astronomical Almanac's low-precision formulas for the Sun; J. Meeus, *Astronomical Algorithms* (2nd ed., 1998), chapter 25 | methods | the Sun's declination on 12 November 2026, worked two ways, against the core's −17.9° |
| D. Brouwer, "On the accumulation of errors in numerical integration", *Astronomical Journal* 46 (1937), 149–153 | method | rounding over many steps as a random walk, for the invariants' bounds |
| W. Kahan, "Further remarks on reducing truncation errors", *Communications of the ACM* 8 (1965), 40 | method | compensated summation, so the ledgers add no rounding of their own |
| E. Hairer, S. P. Nørsett and G. Wanner, *Solving Ordinary Differential Equations I* (2nd ed., 1993) | method | RK4's order, and the difference of a second- and a fourth-order rule as an estimate of error, for the ledgers' bounds |

#### The guide

`flight/orbit/guide/` (`guide.html`, `build-guide.mjs`) is ours, MIT: a guide to the sketch, printed to a
PDF from screenshots of the built page. Neither the screenshots nor the PDF is committed (`guide/out/`). It
drives Chrome, Chromium or Edge with this repository's own DevTools driver (`app/tools/chrome.mjs`) and
fetches nothing. Its type is named, not shipped: Charter or Cambria (Caladea where neither is installed),
Inter and JetBrains Mono, as the printing machine has them; the PDF embeds subsets of those it finds, each
under its own licence (Caladea Apache-2.0; Inter and JetBrains Mono the SIL Open Font License).

The drive, 2,000 s of specific impulse at 1.2 times the take-off weight, is the sketch's one fiction,
and its README says so. The coastlines are real; the land's colours and the clouds are not. Nothing
here is fit for navigation, and none of it describes a real vehicle.

---

#### The Unreal plugin

`flight/orbit/unreal` is ours, MIT: a plugin for Unreal Engine 5.8, a project to fly it in, their scripts and tests. No
source, header, asset or generated file of Epic's is in it: none was opened for it. The engine is not on the machine it
was written on. Its stand-ins for the engine's headers (`unreal/mock`) are this project's own, written from the
documentation and from memory, and declare only what the plugin calls.

| source | licence | what is taken |
|---|---|---|
| Epic Games, the documentation of Unreal Engine 5.8 at dev.epicgames.com, read on 2026-12-23 through a web reader; the pages are listed in `flight/orbit/handoff/SOURCES.md`, U1 to U8 | © Epic Games, read as documentation | the names of classes, functions, macros, configuration sections and console variables, their arguments, and what the pages say they do. No sample is copied. Each file names the pages it rests on |
| Epic's forum, four threads: on `FPSemantics` in a module (`forums.unrealengine.com/t/debug-game-development/2668723`), and on the colour parameter of the engine's basic shapes' material (`.../simple-changing-of-base-color-for-static-mesh-material-from-c/25547`), and two on the sky (`.../new-sky-atmosphere-model-in-4-24/133086`, `.../skyatmosphere-and-world-rebasing/134939`) | © their authors | four facts: that a module may ask for precise floating point since 5.4; that the parameter is called `Color`; that what lies under the surface of the sky's planet gets no sunlight; and that a sky light sees the sky from where it stands |
| the Khronos Group, *glTF 2.0*, the specification of the file format; ISO/IEC 15948, *Portable Network Graphics* | the formats, free to implement | the layout of a `.glb` file and of a PNG, written and read by code of our own (`tools/export-shapes.mjs`, `Private/Bridge/Glb.cpp`). The specification's page could not be opened on that day: from knowledge of the format |
| the page's own craft and Ring (`flight/orbit/web/src/craft.js`, `ring.js`) | MIT, ours | their shapes and paint, exported by running them |
| this project | — | the bridge, its tests, the plain shapes, which are made from the core's header, and everything else |

The plugin claims nothing about any real vehicle, and is not affiliated with Epic Games. Unreal and Unreal Engine are
Epic's trademarks.

## 2 · Third-party dependencies

| dependency | scope | licence | vendored? |
|---|---|---|---|
| TypeScript | build only, `npm run build:web` | Apache-2.0 | no, `npm i` |
| esbuild | build only, bundles `app/web/app.js`; its three-line class-field helper ships inside it | MIT | no, `npm i` |
| JSBSim | `flight/` from P7 | LGPL-2.1 | no, cloned separately, `66f7faf` |
| JSBSim's 737 and CFM56 data | `flight/` from P7, read at run time | GPL; LGPL-2.1 | no, read from the JSBSim clone |
| JSBSim's CFM56_5 data | `flight/`: the seed of our A320's engines, six of its numbers kept in our engine file (§1e); read at run time until those engines were fitted | LGPL-2.1 | no; not read since |
| FlyByWire A32NX | `flight/` from P6 | GPLv3 | no, cloned separately, `66021c2` |
| Emscripten (emsdk) | `flight/`'s WebAssembly build (P7), and `flight/orbit`'s: build only, but its JavaScript runtime and system libraries are linked into the module (§2b) | emsdk MIT; Emscripten MIT or NCSA; musl MIT; libc++ Apache-2.0 with LLVM exception | no, installed separately, `6.0.12` |
| three.js | `flight/web`: the out-the-window view, bundled into the page at build time; `flight/orbit`'s page too, from `flight/web`'s install | MIT | no, `npm i`, `0.186.1` |
| esbuild | `flight/web` too: bundles the page and its worker | MIT | no, `npm i`, `0.28.2` |
| MSVC (Visual Studio 2022) | `flight/launcher`: builds `A32X.exe`, whose C runtime it links in statically (§2a) | Visual Studio's; the runtime a System Library in GPLv3's sense | no, installed separately |

Runtime dependencies in `app/`: **none.** It is Node built-ins and a browser.

### 2b · Emscripten — the WebAssembly toolchain

`emscripten-core/emsdk`, release `6.0.12`, commit `35ff8a6` (2026-10-08), which installs Emscripten
6.0.12 (`5488e087`) with its own LLVM, Binaryen and node. It compiles `flight/` — the A32NX computers,
JSBSim and our harness — to WebAssembly (P7, step 6). It is a build tool, but not only that: the module
it links carries Emscripten's JavaScript runtime and system libraries, musl libc and LLVM's libc++
beside our code. Their licences — MIT, NCSA, Apache-2.0 with the LLVM exception — sit with the module's
GPLv3, and their notices go with any distributed build (§2a). The orbit sketch's module (1h) links
Emscripten's own libraries, musl, libc++ and libc++abi without exceptions, compiler-rt's builtins and
dlmalloc, and sits with the sketch's MIT; its built page carries their notices (`flight/orbit/NOTICE.md`).

Installed outside the repository, fetched by hash (exercised 2026-11-01, in WSL's Ubuntu 24.04):

```
git init emsdk
git -C emsdk remote add origin https://github.com/emscripten-core/emsdk.git
git -C emsdk fetch --depth 1 origin 35ff8a6d150541276abbc6bae512ca90bcfbe220
git -C emsdk checkout FETCH_HEAD
emsdk/emsdk install 6.0.12
emsdk/emsdk activate 6.0.12
source emsdk/emsdk_env.sh
```

The WebAssembly build then runs as `flight/README.md` says. Moving the pin means rebuilding and
re-running both suites, native and WebAssembly.

### 2a · What ships, and under which licence

Decided 2026-11-01 (`ROADMAP.md` §4, P7: *packaging*). Two artefacts:

| artefact | holds | licence |
|---|---|---|
| `a32x-cbt.zip` (P5) | the systems trainer: `app/` built, its data, `LICENSE`, `README.txt` | MIT |
| the flyable simulator (from P7): `a32x-sim-<version>-win64.zip` | `A32X.exe`, our launcher; `web/`: the page with three.js bundled in, and the A32NX computers, JSBSim and our airframe as WebAssembly; `trainer/`: P5's package as it is; `LICENSE.txt`, GPLv3; `notices/`; `README.txt` | GPLv3; `trainer/` MIT |
| its Corresponding Source: `a32x-sim-<version>-source.zip` | this repository at the commit; A32NX `66021c2`'s flight-control code, which is what is compiled (`fbw-a32nx/src/wasm/fbw_a320/`), and its licence; JSBSim `66f7faf`, whole; the three.js files the page bundles; Emscripten `6.0.12` named, with where to get it | each part its own |

The second carries the first's code, never the reverse: `app/` imports nothing from `flight/`.
Every distributed build of it comes with its Corresponding Source from the same place — our source
and build scripts and the exact upstream sources compiled into it — and with every licence text and
notice: GPLv3, A32NX's notices, LGPL-2.1 for JSBSim, the aircraft files' headers, MIT for Three.js
and for the trainer. Nothing is published without the operator's word.

**The first build of it, 2026-11-01, for Windows, not published.** `flight/web/tools/release.mjs`
makes the source archive first, from git's objects at the commits pinned, and then builds everything
that ships from that archive, unzipped: the module by the pinned Emscripten, the page by esbuild,
`A32X.exe` by MSVC, the trainer by P5's packager. The upstream sources travel only inside that archive,
exported, each folder naming its commit in a `SOURCE-COMMIT` file; the repository still vendors none.
Its `notices/` carries A32NX's licence, JSBSim's LGPL-2.1 and authors, the headers of the aircraft and
engine files the module embeds, the licence of Emscripten and of each system library the module links
(musl, libc++, libc++abi, libunwind, compiler-rt, and dlmalloc's dedication to the public domain),
three.js's MIT, and the airport data's public-domain sources (§1f). The release refuses a notice that
is missing or does not carry its licence's text, and a system library linked whose licence it does not
know. `flight/README.md`, *The Windows release*, has the rest.

`A32X.exe` is ours, GPLv3 (`flight/launcher`): it opens the page in Microsoft Edge's app mode, or in the
default browser. It links Microsoft's C runtime statically, a System Library in GPLv3's sense (section 1:
part of the compiler used), which Visual Studio's licence lets a program carry. No WebView2 shell for
now: its SDK's licence and its loader DLL need a check of their own before anything ships with them.

---

## 3 · Trademarks

"Airbus", "A320" and "A32NX" belong to their owners. This is an unofficial training aid, not
affiliated with Airbus, FlyByWire Simulations, or Aerowinx, and not suitable for type training.

---

## 4 · What was verified, and how

Every claim in `docs/architecture.md` marked `[R]` was read out of a running system rather than
guessed. The PSX notes were made from a study of a licensed copy; they describe its behaviour in
our own words and carry no references into its code.

The trainer's own behaviour is held by 182 tests. That is the evidence that matters day to day:
`npm run test:all`.
