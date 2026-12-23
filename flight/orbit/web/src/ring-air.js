// ring-air.js — the open Ring on the page: which world is flown in, the air's readouts at the craft, and the air by
// height as a table filled once from the core's own function (orbit_ring_air.h), so that the picture, the sound and the
// walk all have the one air and none of them its formula. MIT.

// orbit_ring_air.h's, held equal to it by a test
export const RING_AIR_OUT = ['open', 'height', 'inside', 'sigma', 'pressure', 'nozzleSigma', 'nozzlePressure', 'nozzleHeight', 'airspeed', 'qbar', 'suck'];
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

export const ringAir = {
  name: 'ringAir',

  init(ctx) {
    ctx.core.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
    const asked = new URLSearchParams(location.search).get('world');
    if (asked in WORLD) this.set(ctx, WORLD[asked]);
  },

  // Ask the core for a world; what it says is in force. It refuses near the Ring: the walls do not move under a craft.
  set(ctx, world) {
    const now = ctx.core.m._oc_world(world);
    ctx.core.read();
    return now === world;
  },

  command(c, ctx) {
    if (c !== 'world') return false;
    const world = ctx.core.ringAir.open > 0.5 ? WORLD.roofed : WORLD.open;
    if (!this.set(ctx, world)) ctx.say(`The Ring changes only while the craft is clear of it, ${WORLD_CLEAR_M / 1000} km off and more`);
    else ctx.say(world === WORLD.open ? 'The open Ring: no roof, and 50 m of air on its floor' : 'The roofed Ring');
    return true;
  },
};
