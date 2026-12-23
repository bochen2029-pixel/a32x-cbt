// tv-view.js — thrust vectoring on the page (orbit_tv.h): the key that switches it, and what it says. tv-hud.js has the
// words, without a browser. MIT.

import { TV_OUT, whyText } from './tv-hud.js';

export const tv = {
  name: 'tv',

  init(ctx) { ctx.core.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT); },

  command(c, ctx) {
    if (c !== 'tv') return false;
    ctx.core.m._oc_tv(ctx.core.tv.on > 0.5 ? 0 : 1);
    ctx.core.read();
    const why = whyText(ctx.core.tv.why);
    ctx.say(ctx.core.tv.on > 0.5 ? `Thrust vectoring on${why ? `: ${why}` : ''}` : 'Thrust vectoring off');
    return true;
  },
};
