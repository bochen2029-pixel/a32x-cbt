// The graphics tiers: what a phone, a laptop's own graphics, a desktop card and the fastest cards each draw, and
// which of the four a device gets from what it reports about itself. No three.js and no browser here, so the
// tests can read all of it. MIT.
//
// A tier is chosen from the device's report (chooseTier), overridden by ?q=low|medium|high|ultra in the
// address or by the page's control (9, or the GFX button), which is remembered. Left to itself, the page
// then holds its frame rate (adapt.js): it draws fewer pixels when frames come slowly and more again
// when they come quickly, steps a tier down when half the pixels are not enough, and tries the tier above
// after a minute with room.

export const TIERS = ['low', 'medium', 'high', 'ultra'];
export const CHOICES = ['auto', ...TIERS];

// What each tier sets. Every tier has every key (a test holds that), and no cost falls as the tier
// rises (the same test; the few settings where a smaller number costs more say so).
//
//   pixelRatio, pixels   caps on the drawing buffer: device pixels per CSS pixel, and its whole area
//   msaa                 samples of the off-screen target the scene is drawn into (0: none)
//   hdr                  draw into a half-float target and tone-map once at the end; bloom needs it
//   bloom                strength of the glow round the Sun, the lights and the plume (0: none)
//   bloomDivide          the glow is blurred at 1/bloomDivide of the picture's size (smaller costs more)
//   shadowMap            side of the Sun's shadow map round the craft, texels (0: none; under 2048 only the craft takes
//                        shadow from it)
//   envMap               side of the reflected sky's cube faces, texels (0: no reflections)
//   envEvery             frames between redrawing it (smaller costs more)
//   anisotropy           texture filtering at glancing angles
//   stars                how many
//   earth.mask           the land mask's width, texels (its height is half)
//   earth.cities         the night lights' map's width
//   earth.map            the painted land's width: its tones, growth and snow
//   earth.weather        the weather's map's width
//   earth.grain          side of the noise blocks the globe's detail is cut from, texels
//   earth.country        side of each of the five maps of the country round the start (earth-country.js)
//   earth.skyWidth, skyRows   the sky's table, drawn each frame: angles round from the Sun, heights from the horizon
//   earth.viewSteps      samples of the air along each of its rays
//   earth.bands          bands of detail on the ground, each seven times as fine as the last
//   earth.cloudShadows   0 none, 1 the clouds' shadows on the ground and on each other, and their own dark sides
//   earth.glitter        the Sun's glint on the sea broken into wave facets
//   earth.cumulusSteps   steps through the low clouds near a low eye, drawn with their depth (0: flat, as from orbit)
//   earth.cumulusShare   the share of the picture's size they are drawn at
//   earth.lights         the share of the towns' and the start's lamps drawn by night
//   earth.homes          how far round a low eye the houses and trees stand up, m (0: painted only; earth-standing.js)
//   earth.resolution     the share of the picture's size, each way, at which the air and the ground are
//                        worked out, the rest brought up to full size by the composite (earth.js)
//   field.grass, step, blades   the tufts a side of the square of grass that stands up before a low eye on the airfield (0: painted
//                        only), m from one to the next, blades in each (airfield-view.js); a smaller step costs no less a tuft, and is finer
//   field.mist           the rings the morning's ground mist is hung on; none at low, where six of them were a fifth of a frame on the runway
//   field.damp           the sky in the damp concrete (0: dry)
//   ring.around          segments round the Ring
//   ring.texture         the Ring's painted textures' longer side, texels
//   ring.normalMaps      relief on the hull, the walls and the hub
//   ring.struts          the spokes' and rims' trusses built member by member (false: painted lattices)
//   ring.bay, rimBay     a bay of the spokes' and the rims' trusses, m (smaller costs more)
//   ring.ribs            ribs round each end wall
//   ring.lights          lights round each ring of them on the end walls
//   ring.lightRings      rings of lights on each end wall
//   ring.city            the town under the roof: 1 painted, 2 with its buildings standing
//   edges                the finished picture's edges gone over once more (pipeline.js, SMOOTH): 0 no, 1 yes
//   craft.detail         how finely the craft is made and painted: 0 plain, 1 its panels, tiles and relief and the
//                        cockpit's fittings, 2 the smallest things too (craft-parts.js, DETAIL; craft-skin.js)
//   craft.plumeSteps     samples through each plume
export const SETTINGS = {
  low: {
    name: 'low', label: 'LOW', device: 'phones, integrated graphics',
    pixelRatio: 1.5, pixels: 1.3e6,
    msaa: 0, edges: 0, hdr: false, bloom: 0, bloomDivide: 4,
    shadowMap: 0, envMap: 0, envEvery: 0, anisotropy: 2, stars: 2500,
    earth: { mask: 2048, cities: 2048, map: 1024, weather: 512, grain: 32, country: 768, skyWidth: 48, skyRows: 80, viewSteps: 16, bands: 3, cloudShadows: 0, glitter: false, cumulusSteps: 0, cumulusShare: 0.33, lights: 0.2, homes: 0, resolution: 0.5 },
    field: { grass: 0, step: 0.5, blades: 0, mist: 0, damp: 0 },
    ring: { around: 192, texture: 512, normalMaps: false, struts: false, bay: 280, rimBay: 240, ribs: 120, lights: 180, lightRings: 2, city: 1 },
    craft: { detail: 0, plumeSteps: 5 },
  },
  medium: {
    name: 'medium', label: 'MEDIUM', device: 'a recent laptop, an older card',
    pixelRatio: 2, pixels: 2.4e6,
    msaa: 4, edges: 1, hdr: true, bloom: 0.4, bloomDivide: 2,
    shadowMap: 1024, envMap: 64, envEvery: 45, anisotropy: 8, stars: 5000,
    earth: { mask: 4096, cities: 4096, map: 2048, weather: 1024, grain: 64, country: 1024, skyWidth: 64, skyRows: 128, viewSteps: 24, bands: 5, cloudShadows: 1, glitter: true, cumulusSteps: 40, cumulusShare: 0.5, lights: 0.6, homes: 1900, resolution: 1 },
    field: { grass: 140, step: 0.42, blades: 5, mist: 15, damp: 1 },
    ring: { around: 384, texture: 1024, normalMaps: true, struts: true, bay: 140, rimBay: 120, ribs: 240, lights: 360, lightRings: 4, city: 2 },
    craft: { detail: 1, plumeSteps: 14 },
  },
  high: {
    name: 'high', label: 'HIGH', device: 'a desktop card',
    pixelRatio: 2, pixels: 6.0e6,
    msaa: 4, edges: 1, hdr: true, bloom: 0.5, bloomDivide: 1,
    shadowMap: 2048, envMap: 128, envEvery: 15, anisotropy: 16, stars: 9000,
    earth: { mask: 8192, cities: 4096, map: 2048, weather: 1024, grain: 64, country: 1536, skyWidth: 96, skyRows: 192, viewSteps: 32, bands: 6, cloudShadows: 1, glitter: true, cumulusSteps: 64, cumulusShare: 0.6, lights: 1, homes: 2600, resolution: 1 },
    field: { grass: 270, step: 0.28, blades: 6, mist: 24, damp: 1 },
    ring: { around: 512, texture: 2048, normalMaps: true, struts: true, bay: 70, rimBay: 60, ribs: 240, lights: 720, lightRings: 5, city: 2 },
    craft: { detail: 2, plumeSteps: 26 },
  },
};

// The fastest cards' tier is high's settings with more of what a picture can use, written as what it changes: a
// setting that high gains is ultra's too, until ultra is given its own.
SETTINGS.ultra = {
  ...SETTINGS.high,
  name: 'ultra', label: 'ULTRA', device: 'the fastest desktop cards',
  pixels: 8.9e6,   // every pixel of a 4K screen
  msaa: 8, shadowMap: 4096, envMap: 256, envEvery: 6, stars: 14000,
  earth: { ...SETTINGS.high.earth, country: 2048, skyWidth: 128, skyRows: 256, viewSteps: 48, bands: 7, cumulusSteps: 160, cumulusShare: 0.75, homes: 3800 },
  field: { ...SETTINGS.high.field, grass: 380, step: 0.24, blades: 7, mist: 36 },
  ring: { ...SETTINGS.high.ring },
  craft: { ...SETTINGS.high.craft, plumeSteps: 40 },
};

// Settings where a smaller number is the dearer one.
export const INVERSE = ['bloomDivide', 'envEvery', 'field.step', 'ring.bay', 'ring.rimBay'];

const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render|lavapipe/i;
const PHONE_GPU = /adreno|mali|powervr|xclipse|immortalis|videocore|vivante|tegra|maleoon/i;
const NVIDIA = /nvidia|geforce|quadro|\brtx\b|\bgtx\b/i;
const NVIDIA_OLD = /\b(gt|mx)\s?\d{3,4}\b|\bgtx\s?[4-7]\d{2}\b|\bgtx\s?9[0-6]0\b|\bgtx\s?10[0-5]0\b|\b[89]\d{2}m\b|quadro\s?[kmp]?\d{3,4}\b/i;
const FASTEST = /\brtx\s?(4080|4090|5070\s?ti|5080|5090)\b|\brx\s?(7900|9070)\b/i;   // these start at the top; the page steps down if it is slow there
const RADEON_CARD = /\brx\s?(vega\s?)?\d{2,4}\b|radeon\s?vii\b/i;
const RADEON_MIDDLE = /radeon\s?pro|firepro|\b\d{3}m\b|vangogh|custom gpu|\bw\d{4}\b|\br9\b/i;

// What a device says of itself, read by the page (deviceReport in main.js fills it):
//   renderer        WEBGL_debug_renderer_info's unmasked renderer, or '' when the browser withholds it
//   maxTextureSize  the largest texture side
//   width, height   the screen's, CSS pixels
//   touch           a coarse pointer: a finger
//   cores, memory   navigator.hardwareConcurrency and deviceMemory (GB), 0 when withheld
//   halfFloat       a half-float target can be drawn into (EXT_color_buffer_half_float or _float)
// Returns { tier, why }: why is a short phrase for the page to show.
export function chooseTier(report = {}) {
  const r = String(report.renderer || '');
  const phone = isPhone(report);
  const capped = (tier, why) => {
    // above low the page draws into a half-float target and reads a 4096 mask; high and ultra want memory too
    if (tier !== 'low' && report.halfFloat === false) return { tier: 'low', why: `${why}, no half-float target` };
    if (tier !== 'low' && report.maxTextureSize > 0 && report.maxTextureSize < 4096) return { tier: 'low', why: `${why}, small textures only` };
    if ((tier === 'high' || tier === 'ultra') && report.memory > 0 && report.memory < 8) return { tier: 'medium', why: `${why}, ${report.memory} GB of memory` };
    return { tier, why };
  };
  if (SOFTWARE.test(r)) return { tier: 'low', why: 'drawn in software' };
  if (PHONE_GPU.test(r)) return { tier: 'low', why: 'a phone\'s or tablet\'s graphics' };
  const silicon = r.match(/apple\s+m\d+(\s*(pro|max|ultra))?/i);
  if (silicon) return silicon[2] ? capped('high', 'Apple silicon, a Pro or better') : capped('medium', 'Apple silicon');
  if (FASTEST.test(r)) return capped('ultra', 'one of the fastest cards');
  if (NVIDIA.test(r)) {
    const old = NVIDIA_OLD.test(r) && !/\brtx\b/i.test(r);
    return capped(old ? 'medium' : 'high', old ? 'an older NVIDIA card' : 'an NVIDIA card');
  }
  if (/intel/i.test(r)) {
    if (!/\barc\b/i.test(r)) return { tier: 'low', why: 'Intel integrated graphics' };
    return /\b[ab]\d{3}\b/i.test(r) ? capped('high', 'an Intel Arc card') : capped('medium', 'Intel Arc graphics');
  }
  if (/radeon|\bamd\b|\bati\b/i.test(r)) {
    if (RADEON_CARD.test(r)) return capped('high', 'a Radeon card');
    if (RADEON_MIDDLE.test(r)) return capped('medium', 'Radeon graphics');
    return { tier: 'low', why: 'AMD integrated graphics' };
  }
  // Safari says only "Apple GPU", and some browsers nothing at all: go by the rest
  if (phone) return { tier: 'low', why: 'a phone' };
  if (report.touch) return capped('medium', 'a tablet');
  if (/apple/i.test(r)) return capped('medium', 'a Mac');
  if (report.cores > 0 && report.cores <= 4) return { tier: 'low', why: 'an unnamed renderer, four cores or fewer' };
  return capped('medium', 'an unnamed renderer');
}

// A phone: a finger for a pointer and a screen under 700 CSS pixels on its short side. The frame rate it
// aims at is 30 frames a second, where a desktop's is 60 (adapt.js).
export function isPhone(report = {}) {
  const short = Math.min(report.width || 0, report.height || 0);
  return Boolean(report.touch) && short > 0 && short < 700;
}

// ?q= in the address, else what the page's control saved, else the device's own tier.
// Returns { choice, tier, why }: choice is what was asked ('auto' or a tier).
export function resolveTier({ query = null, saved = null, report = {} } = {}) {
  const pick = (v) => (typeof v === 'string' && TIERS.includes(v.toLowerCase()) ? v.toLowerCase() : null);
  const q = pick(query);
  if (q) return { choice: q, tier: q, why: 'asked for in the address' };
  const s = pick(saved);
  if (s) return { choice: s, tier: s, why: 'chosen on this page before' };
  const auto = chooseTier(report);
  return { choice: 'auto', tier: auto.tier, why: auto.why };
}

// The control's next choice: auto, low, medium, high, ultra, and round again.
export function nextChoice(choice) {
  return CHOICES[(Math.max(0, CHOICES.indexOf(choice)) + 1) % CHOICES.length];
}

// The drawing buffer's device pixels per CSS pixel: the device's own, under the tier's two caps, times
// scale, the frame rate's controller's (adapt.js), never under half a device pixel per CSS pixel.
export function pixelRatioFor(settings, width, height, devicePixelRatio = 1, scale = 1) {
  const area = Math.max(1, width * height);
  const byArea = Math.sqrt(settings.pixels / area);
  return Math.max(0.5, Math.min(devicePixelRatio || 1, settings.pixelRatio, byArea) * scale);
}

// The share of the picture's size at which the Earth is worked out (earth.js, setResolution): the tier's
// own, and at most a half once the frame rate's controller (adapt.js) has had to draw fewer pixels.
export function earthResolution(settings, rung = 0) {
  return Math.min(settings.earth.resolution, rung > 0 ? 0.5 : 1);
}

// Every leaf of a tier's settings as 'a.b' -> value, for the tests and for the page's report.
export function flatten(settings, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(settings)) {
    if (v && typeof v === 'object') Object.assign(out, flatten(v, `${prefix}${k}.`));
    else out[`${prefix}${k}`] = v;
  }
  return out;
}
