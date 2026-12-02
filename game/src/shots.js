// Deterministic screenshot scenes: ?shot=start | play | select | finish.
// Each builds a fixed race state (seeded, no randomness at capture time) and
// hands it to the renderer once, so a screenshot is a real render of the
// game's own code — never edited, composited or borrowed.

import { CARS, OPPONENTS, SHOT_SEED, TRACK, mulberry32 } from './config.js';
import { circuit, gridSlot, makeLapTracker, pointAtDistance } from './track.js';
import { makeCar } from './physics.js';

function placeOnTrack(car, along, lateral) {
  const p = pointAtDistance(along);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.trackIndex = p.index;
  car._lateral = lateral;
  car._lapTracker = makeLapTracker();
  car._lapTracker.reset(p.index);
  car.speed = 240 + lateral;
  car.vx = Math.cos(p.angle) * car.speed;
  car.vy = Math.sin(p.angle) * car.speed;
}

function baseState() {
  return {
    cars: [],
    player: null,
    positions: [],
    marks: [],
    sparks: [],
    raceTime: 0,
    countdownMs: 0,
    goFlash: 0,
    phase: 'race',
    carCards: [],
    startButton: null,
  };
}

/** Mid-race action: lap 2, the field bunched through the S-curves, the
 *  player P2 at 187 km/h with fresh tyre marks and a scrape spark behind. */
export function shotPlay() {
  const rng = mulberry32(SHOT_SEED);
  const state = baseState();
  const player = makeCar(CARS[1], 0, 0, 0);
  player.name = 'YOU';
  const rivals = OPPONENTS.map((o, i) => makeCar({ ...CARS[i % 3], color: o.color, dark: o.dark, shape: o.shape, name: o.name }, 0, 0, 0));
  // Spread the field along the S-curve descent, player in the middle.
  const anchor = circuit.total * 0.42;
  const slots = [
    { car: rivals[0], along: anchor + 190, lat: -30 },
    { car: player, along: anchor + 60, lat: 26 },
    { car: rivals[1], along: anchor - 40, lat: -44 },
    { car: rivals[2], along: anchor - 210, lat: 34 },
  ];
  for (const s of slots) placeOnTrack(s.car, s.along, s.lat);
  for (const [i, c] of [player, ...rivals].entries()) {
    void i;
    c.lap = 1;
    c.lapStart = 0;
    c.lapTimes = [61.204 + i * 1.7, 58.931 + i * 0.9];
    c.raceScore = c.lap * circuit.total + (c.trackIndex / circuit.count) * circuit.total;
  }
  state.cars = [player, ...rivals];
  state.player = player;
  state.positions = [...state.cars].sort((a, b) => b.raceScore - a.raceScore);
  state.raceTime = 124.583;
  state.phase = 'race';
  // Tyre marks through the corner + a scrape spark at the wall.
  for (let i = 0; i < 26; i++) {
    const d = anchor - 260 + i * 18;
    const p = pointAtDistance(d);
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const lat = 30 + Math.sin(i * 0.5) * 8;
    state.marks.push({
      x1: p.x + nx * lat,
      y1: p.y + ny * lat,
      x2: p.x + nx * lat + Math.cos(p.angle) * 16,
      y2: p.y + ny * lat + Math.sin(p.angle) * 16,
      life: 0.5 + rng() * 0.5,
    });
  }
  const sp = pointAtDistance(anchor - 300);
  for (let i = 0; i < 8; i++) {
    state.sparks.push({ x: sp.x + (rng() - 0.5) * 60, y: sp.y + (rng() - 0.5) * 40, life: 0.5 + rng() * 0.5 });
  }
  player.sliding = 0.62;
  return state;
}

/** The grid before the lights: all four cars on the start line, countdown
 *  at 3, HUD live, the whole track shape visible behind the title. */
export function shotStart() {
  const state = baseState();
  const player = makeCar(CARS[1], 0, 0, 0);
  player.name = 'YOU';
  const rivals = OPPONENTS.map((o, i) => makeCar({ ...CARS[i % 3], color: o.color, dark: o.dark, shape: o.shape, name: o.name }, 0, 0, 0));
  const all = [player, ...rivals];
  all.forEach((car, i) => {
    const slot = gridSlot(i);
    car.x = slot.x;
    car.y = slot.y;
    car.angle = slot.angle;
    car.trackIndex = 0;
    car._lapTracker = makeLapTracker();
    car._lapTracker.reset(0);
    car.lap = 0;
    car.lapTimes = [];
    car.raceScore = 0;
  });
  state.cars = all;
  state.player = player;
  state.positions = all;
  state.raceTime = 0;
  state.countdownMs = 2600;
  state.phase = 'countdown';
  return state;
}

/** Car select: the title screen over the grid, VEX highlighted. */
export function shotSelect() {
  const state = shotStart();
  state.phase = 'title';
  state.selectedCar = 1;
  return state;
}

/** The finish: results table, player P1, best lap shown, confetti-free and
 *  readable at a glance. */
export function shotFinish() {
  const state = shotPlay();
  const order = [...state.cars].sort((a, b) => b.raceScore - a.raceScore);
  const player = state.player;
  player.finished = true;
  player.finishTime = 187.442;
  player.lapTimes = [61.204, 58.931, 62.118];
  player.lap = TRACK.laps;
  player.raceScore = 1e9;
  order.forEach((c, i) => {
    if (c !== player) {
      c.finished = i < 2;
      c.finishTime = 187.442 + (i + 1) * 2.31;
      c.lapTimes = [62.4 + i, 60.1 + i, 63.2 + i];
      c.lap = TRACK.laps;
      c.raceScore = 1e9 - (i + 1) * 1000;
    }
  });
  state.positions = [...state.cars].sort((a, b) => b.raceScore - a.raceScore);
  state.phase = 'results';
  return state;
}

export const SHOTS = { start: shotStart, play: shotPlay, select: shotSelect, finish: shotFinish };
