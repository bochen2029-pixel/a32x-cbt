// The page's parts beyond the flight itself, each a module of its own with the same few hooks, so each
// grows without touching the others' files. MIT.
//
// A feature is an object with any of:
//   init(ctx)            once, when the scene is built
//   command(name, ctx)   a page command, from a key or a button; true if it took it
//   slow(ctx)            the most the time may run at now, before the core steps (Infinity: as it is set)
//   pose(ctx, base, { axes, P, up })   the eye placed by the feature: { eye, target, up } (site frame), and fov, degrees, where
//                        its lens is not the page's; or null to leave base, which may be an earlier feature's
//   update(ctx)          each frame, after the core has stepped and the camera is placed, before drawing
//   over(ctx)            drawn over the finished scenes, before the glow and the tone curve
//   hud(ctx)             more readout lines: an array of strings
//   status(ctx)          { line, hint } to stand for the status line, or null
//   owns(ctx)            true while it draws the whole frame itself (the walk)
//   frame(ctx, dt)       then, each frame: step and draw it
// A feature imports three.js itself (so the page's bundle keeps only what is used).
// ctx is main.js's: the core and its readouts (ctx.s), the renderer, the camera, the two scenes (near,
// far), the craft, the ring, the airport, the Earth, the input, say(text), command(name) to give a command
// as a button would, the page's state, and each
// frame the camera's place (ctx.cam, site frame, doubles), rel(sitePoint) -> three.js offset from it,
// the body axes (ctx.axes), the craft's place (ctx.P), now and dt.

import { autoland } from './autoland-view.js';
import { boom } from './boom-view.js';
import { deck } from './deck-view.js';
import { dock } from './dock-view.js';
import { fd } from './fd-view.js';
import { front } from './front-view.js';
import { fx } from './fx.js';
import { map } from './map.js';
import { pads } from './pads-view.js';
import { ret } from './return-view.js';
import { ringAir } from './ring-air.js';
import { ringView } from './ring-view.js';
import { scenes } from './scenes.js';
import { sky } from './sky.js';
import { perf } from './perf.js';
import { sound } from './sound.js';
import { tour } from './tour.js';
import { showing } from './tv-show.js';
import { tv } from './tv-view.js';
import { walk } from './walk-view.js';

// The page's front comes first, for the title goes at any command, and takes none; then the tour, which sees every command
// before the others, so anyone's command can end it. The open Ring's air
// comes next, for the others read its block. Those that may move the camera (the deck, the autoland, thrust vectoring,
// and last the sound barrier's shake) come before the flight director and the effects, so that what those draw is drawn
// from where the eye is.
export const FEATURES = [front, tour, ringAir, ringView, sky, dock, ret, walk, map, deck, autoland, tv, showing, boom, scenes, pads, fd, fx, sound, perf];
