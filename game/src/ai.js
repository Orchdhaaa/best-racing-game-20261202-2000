// AI driver: chases a lookahead point on the centreline, brakes early for
// corners, and gets a small rubber-band so the field stays close all race.

import { circuit, pointAtDistance, nearestOnTrack } from './track.js';
import { TRACK } from './config.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Curvature ahead: how much the track turns over the next `dist` units. */
function turnAhead(car, dist) {
  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  const a0 = circuit.angle[near.index];
  const ahead = pointAtDistance(near.along + dist);
  return Math.abs(angleDiff(ahead.angle, a0));
}

export function driveAI(car, player, dt) {
  const def = car.def;
  const speed = Math.abs(car.speed);
  const lookahead = 120 + speed * 0.85;
  const near = nearestOnTrack(car.x, car.y, car.trackIndex);
  const target = pointAtDistance(near.along + lookahead);

  // Steer toward the lookahead point, with a small per-driver wobble so the
  // AI line is not a perfect rail.
  const want = Math.atan2(target.y - car.y, target.x - car.x);
  const err = angleDiff(want, car.angle);
  car.steer = Math.max(-1, Math.min(1, err * 2.4));

  // Brake early: the sharper the turn ahead, the sooner the lift.
  const skill = def.skill ?? 0.8;
  const sharp = turnAhead(car, 260);
  const sharpFar = turnAhead(car, 520);
  const brakePoint = 0.55 - skill * 0.1;
  const wantSpeed = sharp > brakePoint ? 130 : sharpFar > 0.35 ? 210 : def.topSpeed;
  const skillJitter = 1 - (1 - skill) * 0.14;

  // Rubber-band: a trailing AI gains a little pace, a leading one eases off,
  // so the pack never strings out.
  let targetSpeed = Math.min(wantSpeed, def.topSpeed * skillJitter);
  const gap = player.raceScore - car.raceScore;
  if (gap > 250) targetSpeed *= 1.1;
  else if (gap < -450) targetSpeed *= 0.94;

  if (speed < targetSpeed) {
    car.throttle = 1;
    car.brake = 0;
  } else {
    car.throttle = 0;
    car.brake = speed > targetSpeed + 40 ? 1 : 0.25;
  }
  // Nudge back toward the centreline when running wide off the asphalt.
  if (Math.abs(near.lateral) > TRACK.halfWidth - 8) {
    car.steer -= Math.sign(near.lateral) * 0.35;
    car.steer = Math.max(-1, Math.min(1, car.steer));
  }
}
