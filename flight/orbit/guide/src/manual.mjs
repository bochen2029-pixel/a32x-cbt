// manual.mjs: the whole manual, in its order. Each part is a file of its own (part-*.mjs) that adds its pages to the
// book, from the flights, the headers and the README by way of facts.mjs. MIT.

import { Book } from './book.mjs';
import { country } from './country.mjs';
import { craftModel } from './model.mjs';

export const TITLE = 'Runway to Ring: the flight manual';
export const PARTS = ['front', 'craft', 'cockpit', 'climb', 'ring', 'aboard', 'home', 'play', 'annex'];

export async function manual(facts, { parts = PARTS, extra = {} } = {}) {
  const book = new Book({ air: facts.air.overhead }), model = extra.model ?? await craftModel(), open = facts.F.world === 'open', land = open ? await country({ out: extra.out }) : null;   // the Ring as the page opens on it
  for (const name of parts) {
    let make;
    try { make = (await import(`./part-${name}.mjs`)).default; } catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && String(e.message).includes(`part-${name}.mjs`)) continue; throw e; }
    await make(book, { ...facts, ...extra, model, land, open });
  }
  return book;
}
