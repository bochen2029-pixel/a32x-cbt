// scenes.js — start points on the page (orbit_scene.h): places worth flying from, one press away. MIT.

// orbit_scene.h's, held equal to it by a test
export const SCENE = { runway: 0, aerobatics: 1, final: 2, edge: 3, orbit: 4, port: 5, approach: 6, hover: 7, deck: 8, entry: 9 };

export const scenes = {
  name: 'scenes',

  // Put the craft in a scene; true if there is one.
  go(ctx, scene) {
    const there = ctx.core.m._oc_scene(scene) === 1;
    ctx.core.read();
    return there;
  },

  command(c, ctx) {
    if (c !== 'scenes') return false;
    ctx.say('The start points are not built yet');
    return true;
  },
};
