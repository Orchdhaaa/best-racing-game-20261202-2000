// Emberline Grand Prix — configuration: track shape, cars, race rules.
// Every tunable number for the game lives here so the other files stay logic-only.

export const WORLD = { width: 3200, height: 2000 };

// Closed-loop centreline control points for Copperloop Circuit: a long start
// straight, a climbing right-hander, a tight hairpin at the top, an S-curve
// descent, and a looping left-hand bowl back onto the straight. The shape is
// the track's signature — recognisable from a single screenshot.
export const TRACK_POINTS = [
  [1150, 1660],
  [1980, 1610],
  [2580, 1420],
  [2920, 1020],
  [2790, 560],
  [2310, 300],
  [1830, 430],
  [1520, 820],
  [1080, 640],
  [680, 920],
  [430, 1240],
  [420, 1520],
];

export const TRACK = {
  halfWidth: 92,
  curbWidth: 16,
  samples: 720,
  laps: 3,
};

// Three cars with clearly different silhouettes and handling. Each car is
// drawn as a distinct body shape (hatch, coupe, muscle) so the field reads
// apart at a glance.
export const CARS = [
  {
    id: 'pip',
    name: 'PIP',
    fullName: 'Pip Hatchback',
    color: '#ffd23e',
    dark: '#b98a00',
    shape: 'hatch',
    topSpeed: 335,
    accel: 235,
    grip: 0.94,
    turn: 2.9,
    blurb: 'Grippy hatch. Forgiving in corners, gentle on the straights.',
  },
  {
    id: 'vex',
    name: 'VEX',
    fullName: 'Vex Coupe',
    color: '#3ec6ff',
    dark: '#0a6ea8',
    shape: 'coupe',
    topSpeed: 365,
    accel: 250,
    grip: 0.88,
    turn: 2.7,
    blurb: 'Balanced coupe. Quick everywhere, loose nowhere.',
  },
  {
    id: 'brute',
    name: 'BRUTE',
    fullName: 'Brute Muscle',
    color: '#ff5a3c',
    dark: '#a8230d',
    shape: 'muscle',
    topSpeed: 395,
    accel: 285,
    grip: 0.78,
    turn: 2.45,
    blurb: 'Drifty muscle. Fastest top end, slides wide if you brake late.',
  },
];

// Opponents: name, colour, car shape and a skill number (0..1) that sets how
// early they brake and how cleanly they hold a line. Spread keeps the field
// close for a whole race.
export const OPPONENTS = [
  { name: 'MIRA', color: '#7dff6a', dark: '#2c8a1e', shape: 'coupe', skill: 0.86 },
  { name: 'JUNO', color: '#ff7ad9', dark: '#a8237e', shape: 'hatch', skill: 0.8 },
  { name: 'KOBO', color: '#c9a7ff', dark: '#6a3fb5', shape: 'muscle', skill: 0.74 },
];

export const RACE = {
  countdownMs: 3000,
  offTrackDrag: 0.55,
  offTrackGrip: 0.55,
  grassSlow: 0.62,
  rubberBand: 0.12,
  kmhScale: 0.62,
};

export const SHOT_SEED = 20261203;

// Deterministic PRNG (mulberry32) for screenshot scenes and cosmetic scatter.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
