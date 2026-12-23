// autoland-hud.js — the autoland on the page, without a browser: orbit_autoland.h's readouts, numbers and names, held
// equal to it by a test, and its words. autoland-view.js draws it. MIT.

export const AUTOLAND_OUT = [
  'phase', 'pad', 'toGo', 'time', 'gs', 'loc', 'speed', 'speedRef', 'height', 'sink', 'pull', 'propUsed', 'propNeed', 'refused', 'waved',
  'fdValid', 'fdAlong', 'fdAcross', 'fdVertical',
];
export const AUTOLAND = { glide: 3, fix: 200, decide: 60, fixSpeed: 80, decideSpeed: 47.6, reserve: 1500 };
export const AL_PH = { none: 0, transfer: 1, depart: 2, capture: 3, final: 4, convert: 5, hover: 6, descend: 7, landed: 8, waveoff: 9 };
export const AL_NO = { none: 0, roofed: 12, reserve: 13, built: 14 };   // 1 to 11 are the deck's (deck-hud.js, DECK_NO)
export const AL_WO = { none: 0, path: 1, line: 2, speed: 3, pad: 4 };

export function refusedText(refused) {
  switch (Math.round(refused)) {
    case AL_NO.none: return '';
    case AL_NO.roofed: return 'The autoland needs the open Ring: this one is roofed';
    case AL_NO.built: return 'The autoland is not built yet';
    default: return 'The autoland cannot start here';
  }
}
