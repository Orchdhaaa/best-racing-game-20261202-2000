// Copperloop Circuit geometry: samples the closed centreline, answers
// "where on the track is this point?" and owns lap counting.

import { TRACK, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const per = Math.floor(TRACK.samples / n);
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < per; k++) raw.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  // Cumulative distance along the loop, plus the tangent angle at each sample.
  const dist = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    dist.push(dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = dist[raw.length];
  const angle = raw.map((p, i) => {
    const q = raw[(i + 1) % raw.length];
    return Math.atan2(q[1] - p[1], q[0] - p[0]);
  });
  return { points: raw, dist, total, angle, count: raw.length };
}

export const circuit = buildSamples();

/**
 * Nearest centreline sample to (x, y), searched around `hint` so it stays
 * cheap and never jumps across the track. Returns { index, lateral, along }
 * where lateral is signed distance off the centreline (positive = left of
 * travel) and along is distance from the start line in world units.
 */
export function nearestOnTrack(x, y, hint) {
  const { points, dist, count } = circuit;
  const span = 48;
  let best = hint;
  let bestD = Infinity;
  for (let o = -span; o <= span; o++) {
    const i = (((hint + o) % count) + count) % count;
    const dx = points[i][0] - x;
    const dy = points[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const p = points[best];
  const a = circuit.angle[best];
  const dx = x - p[0];
  const dy = y - p[1];
  // Left normal of the travel direction.
  const lateral = -Math.sin(a) * dx + Math.cos(a) * dy;
  return { index: best, lateral, along: dist[best] };
}

/** World position + heading at a distance along the loop from the start line. */
export function pointAtDistance(d) {
  const { points, dist, total, count } = circuit;
  let target = ((d % total) + total) % total;
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (dist[mid + 1] < target) lo = mid + 1;
    else hi = mid;
  }
  const i = lo;
  const segLen = dist[i + 1] - dist[i] || 1;
  const t = (target - dist[i]) / segLen;
  const a = points[i];
  const b = points[(i + 1) % count];
  return {
    x: a[0] + (b[0] - a[0]) * t,
    y: a[1] + (b[1] - a[1]) * t,
    angle: circuit.angle[i],
    index: i,
  };
}

/** Grid slot for car `slot` (0 = pole) just behind the start/finish line. */
export function gridSlot(slot) {
  const col = slot % 2;
  const row = Math.floor(slot / 2);
  const back = 62 + row * 88;
  const side = col === 0 ? -42 : 42;
  const base = pointAtDistance(-back);
  const nx = -Math.sin(base.angle);
  const ny = Math.cos(base.angle);
  return { x: base.x + nx * side, y: base.y + ny * side, angle: base.angle };
}

/**
 * Lap tracker for one car. It unwraps the sample index into continuous
 * progress, so the start-line crossing is caught even though the index
 * wraps from the last sample back to 0. A lap counts only after a full
 * loop of forward travel, so reversing over the line (or cutting across
 * the infield in one jump) cannot farm laps.
 */
export function makeLapTracker() {
  const count = circuit.count;
  let last = 0;
  let total = 0;
  let lap = 0;
  return {
    get lap() {
      return lap;
    },
    reset(startIndex) {
      last = startIndex;
      total = 0;
      lap = 0;
    },
    update(index) {
      let diff = index - last;
      if (diff < -count / 2) diff += count;
      else if (diff > count / 2) diff -= count;
      last = index;
      if (Math.abs(diff) >= count / 4) return false;
      total += diff;
      if (total >= (lap + 1) * count) {
        lap += 1;
        return true;
      }
      return false;
    },
  };
}
