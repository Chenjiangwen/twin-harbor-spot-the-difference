// levels.js — the six Twin Harbor scenes and every hidden difference.
//
// Each difference has a stable id. scene-painters.js draws the SAME scene for
// both panels; when painting the right-hand panel it receives the set of ids
// for that level and applies exactly those mutations (a recoloured sail, a
// missing gull, an extra barrel...). Positions are normalised panel
// coordinates (0..1 across, 0..1 down) so hit-testing, found markers and
// hint pulses all agree with where the painter put the element. `r` is the
// generous click radius, also normalised to panel width.
//
// Difficulty rises level by level: more differences, less time, and the
// mutations get quieter (a neighbouring hue instead of a new colour, one
// window among twelve instead of a whole boat).

export const LEVELS = [
  {
    name: 'Harbor Dawn',
    tagline: 'Fishing boats, first light, one sleepy lighthouse.',
    time: 150,
    hints: 3,
    seed: 1101,
    diffs: [
      { id: 'sail-color',   x: 0.365, y: 0.545, r: 0.075, label: 'The big sail changed colour' },
      { id: 'lamp-dark',    x: 0.862, y: 0.285, r: 0.055, label: 'The lighthouse lamp went out' },
      { id: 'gull-missing', x: 0.185, y: 0.150, r: 0.060, label: 'A gull flew away' },
      { id: 'window-lit',   x: 0.663, y: 0.519, r: 0.050, label: 'A harbour window lit up' },
      { id: 'buoy-color',   x: 0.535, y: 0.800, r: 0.060, label: 'The buoy was repainted' },
      { id: 'extra-barrel', x: 0.115, y: 0.745, r: 0.060, label: 'An extra barrel appeared' },
      { id: 'pennant',      x: 0.315, y: 0.365, r: 0.055, label: 'The mast pennant changed' },
      { id: 'cloud-gone',   x: 0.700, y: 0.120, r: 0.070, label: 'A small cloud drifted off' },
    ],
  },
  {
    name: 'Night Market',
    tagline: 'Lanterns, steam and a hundred little stalls.',
    time: 140,
    hints: 3,
    seed: 2202,
    diffs: [
      { id: 'lantern-blue',   x: 0.238, y: 0.215, r: 0.055, label: 'One lantern turned blue' },
      { id: 'lantern-gone',   x: 0.762, y: 0.185, r: 0.055, label: 'A lantern is missing' },
      { id: 'awning-stripe',  x: 0.180, y: 0.470, r: 0.075, label: 'The awning stripes changed' },
      { id: 'sign-number',    x: 0.500, y: 0.330, r: 0.060, label: 'The stall number changed' },
      { id: 'extra-cat',      x: 0.845, y: 0.820, r: 0.060, label: 'A cat snuck in' },
      { id: 'moon-flip',      x: 0.880, y: 0.105, r: 0.060, label: 'The crescent moon flipped' },
      { id: 'bulb-out',       x: 0.647, y: 0.191, r: 0.050, label: 'A string-light bulb went out' },
      { id: 'jar-color',      x: 0.360, y: 0.805, r: 0.055, label: 'A storage jar changed colour' },
    ],
  },
  {
    name: 'Botanical Garden',
    tagline: 'Fountains, flowerbeds and one very smug frog.',
    time: 135,
    hints: 3,
    seed: 3303,
    diffs: [
      { id: 'flower-color',   x: 0.160, y: 0.820, r: 0.065, label: 'A flowerbed changed colour' },
      { id: 'butterfly-gone', x: 0.720, y: 0.300, r: 0.055, label: 'A butterfly left' },
      { id: 'extra-mushroom', x: 0.880, y: 0.850, r: 0.055, label: 'A mushroom popped up' },
      { id: 'apple-missing',  x: 0.205, y: 0.360, r: 0.055, label: 'An apple was picked' },
      { id: 'fountain-arc',   x: 0.500, y: 0.520, r: 0.070, label: 'One fountain arc stopped' },
      { id: 'bench-color',    x: 0.790, y: 0.720, r: 0.070, label: 'The bench was repainted' },
      { id: 'birdhouse-roof', x: 0.845, y: 0.380, r: 0.055, label: 'The birdhouse roof changed' },
      { id: 'extra-stone',    x: 0.420, y: 0.900, r: 0.055, label: 'An extra stepping stone' },
    ],
  },
  {
    name: 'Snowy Village',
    tagline: 'Chimney smoke, wreaths and deep, quiet snow.',
    time: 130,
    hints: 3,
    seed: 4404,
    diffs: [
      { id: 'smoke-gone',    x: 0.300, y: 0.300, r: 0.060, label: 'The chimney smoke stopped' },
      { id: 'window-dark',   x: 0.653, y: 0.571, r: 0.050, label: 'A cottage window went dark' },
      { id: 'scarf-color',   x: 0.155, y: 0.700, r: 0.055, label: 'The snowman got a new scarf' },
      { id: 'pine-gone',     x: 0.905, y: 0.620, r: 0.060, label: 'A small pine vanished' },
      { id: 'wreath-bow',    x: 0.500, y: 0.688, r: 0.055, label: 'The wreath bow changed' },
      { id: 'extra-sled',    x: 0.745, y: 0.855, r: 0.065, label: 'A sled appeared' },
      { id: 'star-color',    x: 0.085, y: 0.268, r: 0.055, label: 'The tree star changed colour' },
      { id: 'icicle-gone',   x: 0.430, y: 0.512, r: 0.050, label: 'An icicle fell' },
      { id: 'lamp-out',      x: 0.580, y: 0.740, r: 0.055, label: 'The street lamp went out' },
    ],
  },
  {
    name: 'Desert Oasis',
    tagline: 'Palms, dunes and water that is definitely real.',
    time: 125,
    hints: 2,
    seed: 5505,
    diffs: [
      { id: 'frond-gone',    x: 0.215, y: 0.300, r: 0.065, label: 'A palm frond fell' },
      { id: 'saddle-color',  x: 0.700, y: 0.640, r: 0.060, label: 'The camel saddle changed' },
      { id: 'cactus-flower', x: 0.905, y: 0.720, r: 0.055, label: 'The cactus bloomed' },
      { id: 'tent-stripe',   x: 0.845, y: 0.500, r: 0.070, label: 'The tent stripes changed' },
      { id: 'cloud-gone',    x: 0.480, y: 0.130, r: 0.070, label: 'A cloud evaporated' },
      { id: 'jar-gone',      x: 0.560, y: 0.845, r: 0.055, label: 'A water jar is missing' },
      { id: 'extra-shrub',   x: 0.110, y: 0.880, r: 0.060, label: 'A shrub sprouted' },
      { id: 'lily-extra',    x: 0.400, y: 0.760, r: 0.055, label: 'An extra lily pad' },
      { id: 'tent-flag',     x: 0.845, y: 0.345, r: 0.050, label: 'The tent flag changed' },
    ],
  },
  {
    name: 'Lighthouse Storm',
    tagline: 'Big waves, hard rain, and the light must not fail.',
    time: 120,
    hints: 2,
    seed: 6606,
    diffs: [
      { id: 'second-beam',   x: 0.720, y: 0.395, r: 0.080, label: 'The second beam switched on' },
      { id: 'sail-color',    x: 0.250, y: 0.660, r: 0.070, label: 'The storm sail changed colour' },
      { id: 'window-lit',    x: 0.750, y: 0.707, r: 0.050, label: 'The cottage window lit up' },
      { id: 'gull-gone',     x: 0.335, y: 0.180, r: 0.055, label: 'A storm gull vanished' },
      { id: 'extra-rock',    x: 0.620, y: 0.880, r: 0.065, label: 'A rock surfaced' },
      { id: 'band-color',    x: 0.500, y: 0.460, r: 0.060, label: 'A lighthouse band changed' },
      { id: 'lightning',     x: 0.855, y: 0.200, r: 0.065, label: 'Lightning struck' },
      { id: 'buoy-color',    x: 0.365, y: 0.850, r: 0.055, label: 'The storm buoy was repainted' },
      { id: 'smoke-gone',    x: 0.820, y: 0.545, r: 0.055, label: 'The cottage smoke stopped' },
      { id: 'moon-phase',    x: 0.105, y: 0.110, r: 0.060, label: 'The moon changed phase' },
    ],
  },
];

// Look up one difference definition by level index + id (used by painters so
// mutated elements are drawn exactly where the marker expects them).
export function diffDef(levelIndex, id) {
  return LEVELS[levelIndex].diffs.find((d) => d.id === id);
}
