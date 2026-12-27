// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is planning your own death, then working alongside your past selves, satisfying enough to want another room?
// Date: 2026-12-27
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },
  // The cat. Jump height is jump_speed^2 / (2 * gravity) = 107 px; the rooms are built around it.
  walk_speed: { value: 240, min: 120, max: 400, step: 10 },      // px/s
  walk_accel: { value: 2400, min: 600, max: 6000, step: 100 },   // px/s^2
  jump_speed: { value: 620, min: 450, max: 800, step: 10 },      // px/s
  gravity: { value: 1800, min: 900, max: 3000, step: 50 },       // px/s^2
  coyote_time: { value: 0.1, min: 0, max: 0.25, step: 0.01 },    // s you can still jump after a ledge
  jump_buffer: { value: 0.12, min: 0, max: 0.25, step: 0.01 },   // s an early jump press is remembered
  nap_speed: { value: 4, min: 2, max: 8, step: 1 },              // times faster while napping
  // Lives
  lives: { value: 9, min: 3, max: 9, step: 1 },                  // per room
  death_pause: { value: 1.3, min: 0.6, max: 3, step: 0.1 },      // s before the room rewinds
  epitaph_time: { value: 4, min: 1, max: 8, step: 0.5 },         // s the line stays up
  // Falling chandelier
  chandelier_warning: { value: 0.5, min: 0.2, max: 1.5, step: 0.05 },   // s of shaking
  chandelier_gravity: { value: 2600, min: 800, max: 5000, step: 100 },  // px/s^2
  chandelier_rest: { value: 1.0, min: 0.2, max: 4, step: 0.1 },         // s on the floor
  chandelier_rewind: { value: 420, min: 100, max: 1200, step: 20 },     // px/s winding back up
  chandelier_trigger: { value: 40, min: 20, max: 80, step: 2 },         // px each side that sets it off
  chandelier_reach: { value: 56, min: 30, max: 90, step: 2 },           // px each side it kills
  // Fireplace
  fire_height: { value: 24, min: 10, max: 32, step: 1 },         // px; must stay under a ghost's 34 px back
  // Swinging axe
  axe_period: { value: 3.6, min: 1.8, max: 6, step: 0.1 },       // s there and back
  axe_angle: { value: 65, min: 30, max: 80, step: 1 },           // degrees each side
  axe_length: { value: 300, min: 200, max: 400, step: 10 },      // px
  axe_blade: { value: 24, min: 12, max: 40, step: 1 },           // px, deadly radius
  axe_fling: { value: 820, min: 500, max: 1100, step: 20 },      // px/s upward throw of a body
};

// The rooms, as data. The floor is y 600; x is a centre except on solids, fires and gates (left edge).
// Alone the cat climbs 107 px; from one ghost's back 141; from two stacked 175.
window.ROOMS = [
  { name: 'The Rug', spawn: 160,
    solids: [{ x: 330, y: 560, w: 60, h: 40, look: 'books' }],
    plates: [{ x: 600 }], chandeliers: [{ x: 600 }], fires: [], axes: [], gates: [],
    exit: { x: 1140, y: 600, plates: [0] } },
  { name: 'The Hearth', spawn: 140,
    solids: [], plates: [], chandeliers: [], fires: [{ x: 500, w: 240 }], axes: [], gates: [],
    exit: { x: 1120, y: 600, plates: [] } },
  { name: 'The High Shelf', spawn: 110,
    solids: [{ x: 760, y: 445, w: 480, h: 155, look: 'cabinet' }],
    plates: [{ x: 300 }], chandeliers: [{ x: 300 }, { x: 700 }], fires: [], axes: [], gates: [],
    exit: { x: 1130, y: 445, plates: [0] } },
  { name: 'The Long Swing', spawn: 110,
    solids: [], plates: [{ x: 230 }, { x: 860 }], chandeliers: [], fires: [],
    axes: [{ x: 460, left: 230, right: 860, phase: 0 }], gates: [{ x: 680, w: 26, h: 130, plates: [1] }],
    exit: { x: 1130, y: 600, plates: [0] } },
  { name: 'The Last Door', spawn: 85,
    solids: [{ x: 1120, y: 478, w: 120, h: 122, look: 'cabinet' }],
    plates: [{ x: 195 }, { x: 1075 }], chandeliers: [{ x: 195 }], fires: [{ x: 300, w: 200 }],
    axes: [{ x: 840, left: 400, right: 1075, phase: 0 }], gates: [{ x: 975, w: 26, h: 130, plates: [1] }],
    exit: { x: 1186, y: 478, plates: [0] } },
];

window.EPITAPHS = {
  chandelier: ['Lit up the room. Briefly.', 'Always wanted to be the centre of attention.', 'Looked up a little too late.', 'Died under good lighting.'],
  fire: ['Found the warm spot.', 'Curiosity was only partly to blame.', 'Asked for it well done.', 'Toasty to the last.'],
  axe: ['Landed on its feet. Eventually.', 'Went further than anyone expected.', 'A clean break from the past.', 'Finally learned to fly.'],
};
