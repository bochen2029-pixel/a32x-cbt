# The look lane's notes

Branch `lane/look`. The art direction of the whole: the first second, one exposure and one camera for all the parts, what looks cheap.
Read this, then `git log --oneline -15`, then go on at **Next**. Newest state first.

## Decisions, and why

- **The runway begins at sunrise** (`hours.js`, 13:05 UTC). Shot from both hours the whole journey is a better film from dawn: the climb
  through lit cloud, the Sun over the limb at 100 km, the Ring with the Sun beside it, the entry's fire against the night. The price is that no pad
  on the Ring is ever in the Sun on that flight (28 degrees from the axis); the start points at the Ring keep 19:00 and their sunlit deck.
- **The title** is one long-lens shot from the grass: Sun, city, craft. No wheel in the corner, no boxes.
- **The light on near things is the globe's** (`main.js`, from `earth-air.js`'s tables, at `uGain`): the craft's print has the exposure only above
  the air (`fx.js`), or it would be counted twice.
- **A camera nobody touches takes the crew's shots** (`crew-shots.js`), by height; a pilot's is the plain one.

## How to look

`tools/film.mjs --out <dir> [--before <dir>] [--q medium|ultra] [--jobs 3]`: thirty frames on a sheet, four minutes at medium on four cores.
`tools/reel.mjs --query scene=runway --from 0 --to 36 --every 2`: the camera as it moves. `web/tools/look.mjs`: the Earth's places.

## Files touched outside the lane's own

`main.js` (near lights from the tables; `ctx.chase`), `sky.js` (the hour, the field's lamps), `scenes.js`, `scenes-cards.js` (the hour of a start; the look in orbit), `front.js`,
`front-view.js` (the title's other camera taken out; `quiet`), `index.html` (the title), `pipeline.js` (the glow's hue), `fx.js` (night by degrees, the print's exposure, no wing
ropes on the wheels), `fx-plume.js` (the sheet between the jets, thicker as it goes), `craft-skin.js` (the fins' floodlights halved; the belly's streaks faint), `earth.js` (the airglow by its
slant), `earth-cloud.js` (fibres in the high cloud), `earth-night.js`, `autoland-view.js`, `autoland-path.js`, `fd-view.js` (the path gone while nobody flies; the eye in after a landing), `ground-folk.js`, `ground-life.js`,
`ring-deck-life.js`, `ring-deck-built.js` (the people), `ring-deck-shade.js` (the Sun's shadows finer on foot), `ground-paint.js` (the setts), `quality.js` (`field`), `features.js`.

## Next

1. By daylight the field and the land under the final are plain: brown slabs of one height from 700 m up, lawn without a blade from 12.
2. The hub from the port: flat white on black, with nothing between; it wants a grey of its own and something small beside it.
3. On the wet deck a flood's reflection near the eye is a white sheet cut off along a slab's edge; and the pools of light have hard rims.
4. The guide (`guide/guide.html`) is an edition of 21 November; its next one has the hours to tell of.
5. Dawn costs low a fifth more on the roll and in the climb than one in the afternoon does, in the globe's own shader (the README's figures).
