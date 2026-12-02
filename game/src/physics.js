// Arcade car physics: one car, one job — accelerate, steer, drift, scrape.
// Velocity is a vector so slides survive the steering; grip bleeds the
// sideways part away each frame. Drifty cars keep more slide.

import { RACE, TRACK } from './config.js';
import { circuit, nearestOnTrack } from './track.js';

export function makeCar(def, x, y, angle) {
  return {
    def,
    name: def.name,
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    speed: 0,
    steer: 0,
    throttle: 0,
    brake: 0,
    sliding: 0,
    offTrack: false,
    scraping: false,
    trackIndex: 0,
    lap: 0,
    lapStart: 0,
    lapTimes: [],
    finished: false,
    finishTime: 0,
    raceScore: 0,
  };
}

/** One fixed step of arcade physics. `dt` in seconds. Returns events. */
export function stepCar(car, dt, raceTime) {
  const events = { lap: false, scrape: false };
  const onGrass = Math.abs(car._lateral ?? 0) > TRACK.halfWidth;
  car.offTrack = onGrass;

  const grip = car.def.grip * (onGrass ? RACE.offTrackGrip : 1);
  const maxSpeed = car.def.topSpeed * (onGrass ? RACE.grassSlow : 1);

  // Throttle / brake along the heading.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  if (car.throttle > 0) {
    const a = car.def.accel * car.throttle * (onGrass ? 0.55 : 1);
    car.vx += fx * a * dt;
    car.vy += fy * a * dt;
  }
  if (car.brake > 0) {
    const sp = Math.hypot(car.vx, car.vy);
    if (sp > 1) {
      const b = 420 * car.brake;
      car.vx -= (car.vx / sp) * b * dt;
      car.vy -= (car.vy / sp) * b * dt;
    }
  }
  // Rolling drag + grass drag.
  const drag = onGrass ? 0.55 : 0.22;
  car.vx *= Math.max(0, 1 - drag * dt);
  car.vy *= Math.max(0, 1 - drag * dt);

  // Steering: sharper at low speed, numb at the top end, weaker on grass.
  const sp = Math.hypot(car.vx, car.vy);
  const steerAuthority = Math.min(1, sp / 90) * (onGrass ? 0.7 : 1);
  car.angle += car.steer * car.def.turn * steerAuthority * dt * (car.speed >= 0 ? 1 : -1);

  // Split velocity into forward / sideways; grip eats the sideways part.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const fwd = car.vx * nfx + car.vy * nfy;
  let lat = car.vx * -nfy + car.vy * nfx;
  const latBefore = lat;
  lat *= Math.max(0, 1 - grip * 7.5 * dt);
  car.vx = nfx * fwd + -nfy * lat;
  car.vy = nfy * fwd + nfx * lat;
  car.sliding = Math.min(1, Math.abs(latBefore) / 130);

  // Cap top speed.
  const sp2 = Math.hypot(car.vx, car.vy);
  if (sp2 > maxSpeed) {
    car.vx *= maxSpeed / sp2;
    car.vy *= maxSpeed / sp2;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = fwd;

  // Track position, wall scrape and lap counting.
  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car._lateral = near.lateral;
  const wallAt = TRACK.halfWidth + 26;
  car.scraping = false;
  if (Math.abs(near.lateral) > wallAt) {
    // Shove back inside the wall, kill outward velocity, spark + slow.
    const a = circuit.angle[near.index];
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const over = Math.abs(near.lateral) - wallAt;
    const sign = Math.sign(near.lateral);
    car.x -= nx * sign * over;
    car.y -= ny * sign * over;
    const vn = car.vx * nx + car.vy * ny;
    if (vn * sign > 0) {
      car.vx -= nx * vn * 0.9;
      car.vy -= ny * vn * 0.9;
    }
    car.scraping = true;
    events.scrape = true;
  }
  if (car._lapTracker) {
    if (car._lapTracker.update(near.index)) {
      events.lap = true;
      const lapTime = raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      car.lapStart = raceTime;
      car.lap = car._lapTracker.lap;
      if (car.lap >= TRACK.laps) {
        car.finished = true;
        car.finishTime = raceTime;
      }
    }
  }
  // Race score: laps completed, then distance along the circuit.
  car.raceScore = car.lap * circuit.total + near.along;
  return events;
}

/** Push two overlapping cars apart so the field cannot stack. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d > 0.01 && d < min) {
    const push = (min - d) / 2;
    const ux = dx / d;
    const uy = dy / d;
    a.x -= ux * push;
    a.y -= uy * push;
    b.x += ux * push;
    b.y += uy * push;
    const swap = 0.5;
    const avx = a.vx;
    const avy = a.vy;
    a.vx = a.vx * (1 - swap) + b.vx * swap;
    a.vy = a.vy * (1 - swap) + b.vy * swap;
    b.vx = b.vx * (1 - swap) + avx * swap;
    b.vy = b.vy * (1 - swap) + avy * swap;
  }
}

export function kmh(car) {
  return Math.round(Math.abs(car.speed) * RACE.kmhScale);
}
