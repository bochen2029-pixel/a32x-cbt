// boom-view.js — the sound barrier on the page (orbit_boom.h): what is seen, felt and heard of Mach 1. MIT.

import { BOOM_OUT } from './boom-hud.js';

export const boom = {
  name: 'boom',

  init(ctx) { ctx.core.addBlock('boom', '_oc_boom_out', '_oc_boom_out_len', BOOM_OUT); },
};
