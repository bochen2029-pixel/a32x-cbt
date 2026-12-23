// autoland-view.js — the autoland on the page (orbit_autoland.h): the button and the key that ask for it, and what it
// says. autoland-hud.js has the words and the numbers, without a browser. MIT.

import { AUTO } from './core.js';
import { AUTOLAND_OUT, refusedText } from './autoland-hud.js';

export const autoland = {
  name: 'autoland',

  init(ctx) { ctx.core.addBlock('autoland', '_oc_autoland_out', '_oc_autoland_out_len', AUTOLAND_OUT); },

  command(c, ctx) {
    if (c !== 'autoland') return false;
    ctx.core.auto(AUTO.autoland);
    if (Math.round(ctx.core.s.auto) !== AUTO.autoland) ctx.say(refusedText(ctx.core.autoland.refused));
    return true;
  },
};
