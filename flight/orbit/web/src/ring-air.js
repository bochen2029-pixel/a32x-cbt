// ring-air.js — the open Ring on the page: which world is flown in and the button that changes it, the air's readouts at
// the craft, and the air by height as a table filled once from the core's own function (orbit_ring_air.h), so that the
// picture, the sound and the walk all have the one air and none of them its formula. MIT.

import { fmtDistance } from './hud.js';
import { RingFly, leverForWings } from './ring-fly.js';

// orbit_ring_air.h's, held equal to it by a test
export const RING_AIR_OUT = ['open', 'height', 'inside', 'sigma', 'pressure', 'nozzleSigma', 'nozzlePressure', 'nozzleHeight', 'airspeed', 'qbar', 'suck',
  'jetOn', 'jetS', 'jetC', 'jetRange', 'jetSlant', 'jetRadius', 'jetPressure', 'jetWash', 'jetDust',
  'wind', 'windAlong', 'windAcross', 'windUp', 'refused', 'pitch', 'bank'];
export const AIR = { rho: 0, pressure: 1, temp: 2, sound: 3, sigma: 4 };
export const WORLD = { roofed: 0, open: 1 };
export const AIR_TOP_M = 50, AIR_PLATEAU_M = 30, WORLD_CLEAR_M = 8000;

// The Ring's air h m over the floor and y m along the axis from its plane, by the core: { rho, pressure, temp, sound, sigma }.
export function airAt(core, h, y = 0) {
  if (!core.airPlace) core.airPlace = core.m._malloc(8 * Object.keys(AIR).length);
  core.m._oc_ring_air(h, y, core.airPlace);
  const heap = core.m.HEAPF64, at = core.airPlace / 8;
  return Object.fromEntries(Object.entries(AIR).map(([name, i]) => [name, heap[at + i]]));
}

// The density over the floor's, at n + 1 heights evenly from the floor (0) to the layer's top (n): what a shader or a
// sound samples. In a straight line between two of 256, it is within 0.0002 of the core's.
export function airTable(core, n = 256) {
  const sigma = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) sigma[i] = airAt(core, (AIR_TOP_M * i) / n).sigma;
  return { top: AIR_TOP_M, n, sigma };
}

// The table read at a height, as a shader's linear filter reads it.
export function sigmaIn(table, h) {
  if (!(h < table.top)) return 0;
  const x = (Math.max(h, 0) / table.top) * table.n, i = Math.min(Math.floor(x), table.n - 1);
  return table.sigma[i] + (table.sigma[i + 1] - table.sigma[i]) * (x - i);
}

// What the page says when a world is asked for: which it is now, or why the Ring will not change. The core refuses while the
// craft is docked, on the deck or near: the walls do not move under a craft. s: the readouts; dock, deck: docking's and the
// deck's, where the page has them.
export function worldText(open, done, s, dock = null, deck = null) {
  if (done) return open ? 'The open Ring: no roof over the band, and 50 m of air on its floor' : 'The roofed Ring: glass over the town, the deck in vacuum between bulkheads';
  const does = open ? 'opens' : 'closes';
  if (dock && dock.docked > 0.5) return `The Ring ${does} only while nothing is docked at it: its walls do not move with a craft held to them`;
  if (deck && deck.onDeck > 0.5) return `The Ring ${does} only while nothing is on its deck: its walls do not move with a craft among them`;
  return `The Ring ${does} only while the craft is clear of it, ${WORLD_CLEAR_M / 1000} km from its centre or more: it is ${fmtDistance(s.ringRange)} from it now`;
}

export const ringAir = {
  name: 'ringAir',

  init(ctx) {
    ctx.core.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
    const grid = document.getElementById('buttons');
    if (grid) {   // OPEN RING, lit while it is open; autoland-view.js puts AUTOLAND beside it
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'btn-world';
      b.dataset.cmd = 'world';
      b.textContent = 'OPEN RING';
      b.title = 'The Ring with no roof over its band, and 50 m of air on its floor: the world the autoland flies in';
      b.addEventListener('click', (e) => { ctx.input.commands.push('world'); e.stopPropagation(); });
      (grid.querySelector('.group') || grid).appendChild(b);
      this.button = b;
    }
    // the page opens on the open Ring, which is the better place to come to; the core's own default stays the roofed one
    const asked = new URLSearchParams(location.search).get('world');
    this.set(ctx, asked in WORLD ? WORLD[asked] : WORLD.open);
    this.show(ctx);
  },

  show(ctx) {
    const open = ctx.core.ringAir.open > 0.5;
    if (this.button && this.shown !== open) this.button.setAttribute('aria-pressed', String(open));
    this.shown = open;
  },

  // Ask the core for a world; what it says is in force. It refuses near the Ring: the walls do not move under a craft.
  set(ctx, world) {
    const now = ctx.core.m._oc_world(world);
    ctx.core.read();
    return now === world;
  },

  // 'world' changes it to the other; 'world-open' and 'world-roofed' ask for the one (the tour does), saying nothing when it
  // is that one already.
  command(c, ctx) {
    if (/^sas[0-4]$/.test(c)) leverForWings(ctx.core.read(), ctx.core.deck, ctx.input.hands);   // and the hold asked for is main.js's to give
    if (c !== 'world' && c !== 'world-open' && c !== 'world-roofed') return false;
    const is = ctx.core.ringAir.open > 0.5, open = c === 'world' ? !is : c === 'world-open';
    if (c !== 'world' && open === is) return true;
    ctx.say(worldText(open, this.set(ctx, open ? WORLD.open : WORLD.roofed), ctx.core.s, ctx.core.dock, ctx.core.deck));
    return true;
  },

  update(ctx) { this.show(ctx); this.fly.update(ctx); },

  // A person flying inside the Ring (ring-fly.js): the eye, the way the craft goes, and the words. The hooks after this one's may
  // have their own: the crews' views, the approach's.
  fly: new RingFly(),
  touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
  pose(ctx, base, { axes, P }) { return this.fly.pose(ctx, base, axes, P); },
  going(ctx) { return this.fly.going(ctx); },
  hud(ctx) { return this.fly.hud(ctx); },
  status(ctx) { return this.fly.status(ctx, this.touch); },
};
