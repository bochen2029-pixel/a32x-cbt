// tv-hud.js — thrust vectoring on the page, without a browser: orbit_tv.h's readouts and names, held equal to it by a
// test, and its words. tv-view.js draws it. MIT.

export const TV_OUT = ['on', 'flying', 'why', 'gimbalPitch', 'gimbalYaw', 'attack', 'burst', 'grip', 'rollRate', 'pitchRate', 'yawRate'];
export const TV_NO = { none: 0, crew: 1, ground: 2, thrust: 3, prop: 4, deck: 5, built: 6 };

export function whyText(why) {
  switch (Math.round(why)) {
    case TV_NO.crew: return 'the crew is flying';
    case TV_NO.ground: return 'on the ground';
    case TV_NO.thrust: return 'too little throttle';
    case TV_NO.prop: return 'no propellant';
    case TV_NO.deck: return 'the deck hold is flying';
    case TV_NO.built: return 'not built yet';
    default: return '';
  }
}
