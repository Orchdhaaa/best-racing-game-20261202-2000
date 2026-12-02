// All drawing: the world (pre-rendered track layer), the cars with distinct
// silhouettes, the HUD that stays off the road, and every menu screen.

import { CARS, TRACK, WORLD } from './config.js';
import { circuit, pointAtDistance } from './track.js';
import { kmh } from './physics.js';

const VIEW_W = 1280;
const VIEW_H = 800;

function hexA(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Static world layer: grass, asphalt ribbon, curbs, start line, scenery. */
function buildWorldLayer() {
  const layer = document.createElement('canvas');
  layer.width = WORLD.width;
  layer.height = WORLD.height;
  const g = layer.getContext('2d');

  // Grass with mown stripes and scattered tufts.
  g.fillStyle = '#2e6b34';
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  g.fillStyle = '#2a6130';
  for (let y = 0; y < WORLD.height; y += 160) g.fillRect(0, y, WORLD.width, 80);
  const rng = (() => {
    let s = 987654321;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  })();
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    g.fillRect(rng() * WORLD.width, rng() * WORLD.height, 7, 7);
  }
  // Infield trees (dark green blobs with a lighter crown) kept off the road.
  for (let i = 0; i < 90; i++) {
    const x = rng() * WORLD.width;
    const y = rng() * WORLD.height;
    g.fillStyle = '#1d4d24';
    g.beginPath();
    g.arc(x, y, 26 + rng() * 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2f7a38';
    g.beginPath();
    g.arc(x - 5, y - 6, 18 + rng() * 10, 0, Math.PI * 2);
    g.fill();
  }

  const path = new Path2D();
  circuit.points.forEach((p, i) => (i === 0 ? path.moveTo(p[0], p[1]) : path.lineTo(p[0], p[1])));
  path.closePath();

  // Run-off gravel ring, then asphalt.
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#8a7a5e';
  g.lineWidth = TRACK.halfWidth * 2 + 34;
  g.stroke(path);
  g.strokeStyle = '#3a3f46';
  g.lineWidth = TRACK.halfWidth * 2;
  g.stroke(path);
  // Asphalt centre shading + edge lines.
  g.strokeStyle = '#34383f';
  g.lineWidth = TRACK.halfWidth * 2 - 26;
  g.stroke(path);
  g.strokeStyle = '#e8e8e8';
  g.lineWidth = 4;
  g.setLineDash([46, 54]);
  g.stroke(path);
  g.setLineDash([]);
  // Red/white curbs on both edges.
  for (const side of [-1, 1]) {
    const off = TRACK.halfWidth + TRACK.curbWidth / 2;
    const curb = new Path2D();
    circuit.points.forEach((p, i) => {
      const a = circuit.angle[i];
      const x = p[0] + -Math.sin(a) * off * side;
      const y = p[1] + Math.cos(a) * off * side;
      if (i === 0) curb.moveTo(x, y);
      else curb.lineTo(x, y);
    });
    curb.closePath();
    g.strokeStyle = '#d9382b';
    g.lineWidth = TRACK.curbWidth;
    g.setLineDash([34, 34]);
    g.stroke(curb);
    g.strokeStyle = '#f2f2f2';
    g.setLineDash([34, 34]);
    g.lineDashOffset = 34;
    g.stroke(curb);
    g.setLineDash([]);
    g.lineDashOffset = 0;
  }
  // Checkered start/finish line across the asphalt at sample 0.
  const s0 = pointAtDistance(0);
  const nx = -Math.sin(s0.angle);
  const ny = Math.cos(s0.angle);
  const fx = Math.cos(s0.angle);
  const fy = Math.sin(s0.angle);
  const cell = 14;
  for (let r = -3; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      g.fillStyle = (r + c) % 2 === 0 ? '#111' : '#fff';
      const cx = s0.x + nx * (r * cell + cell / 2) + fx * (c * cell - cell);
      const cy = s0.y + ny * (r * cell + cell / 2) + fy * (c * cell - cell);
      g.save();
      g.translate(cx, cy);
      g.rotate(s0.angle);
      g.fillRect(-cell / 2, -cell / 2, cell, cell);
      g.restore();
    }
  }
  return layer;
}

let worldLayer = null;
export function getWorldLayer() {
  if (!worldLayer) worldLayer = buildWorldLayer();
  return worldLayer;
}

/** Car body silhouettes: hatch (short + tall roof), coupe (long + low),
 *  muscle (long hood, wide rear). Drawn pointing +x, rotated by heading. */
function drawCarBody(g, car, isPlayer) {
  const c = car.def;
  const s = c.shape;
  g.save();
  g.translate(car.x, car.y);
  g.rotate(car.angle);
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(3, 5, 26, 15, 0, 0, Math.PI * 2);
  g.fill();
  // Body.
  g.fillStyle = c.color;
  g.strokeStyle = c.dark;
  g.lineWidth = 2.5;
  g.beginPath();
  if (s === 'hatch') {
    g.moveTo(24, -11);
    g.lineTo(10, -13);
    g.lineTo(-8, -13);
    g.quadraticCurveTo(-24, -12, -24, 0);
    g.quadraticCurveTo(-24, 12, -8, 13);
    g.lineTo(10, 13);
    g.lineTo(24, 11);
    g.quadraticCurveTo(27, 0, 24, -11);
  } else if (s === 'coupe') {
    g.moveTo(28, -9);
    g.lineTo(6, -12);
    g.lineTo(-14, -11);
    g.quadraticCurveTo(-28, -9, -28, 0);
    g.quadraticCurveTo(-28, 9, -14, 11);
    g.lineTo(6, 12);
    g.lineTo(28, 9);
    g.quadraticCurveTo(31, 0, 28, -9);
  } else {
    // muscle: long hood, wide haunches, rear spoiler lip.
    g.moveTo(30, -8);
    g.lineTo(8, -13);
    g.lineTo(-12, -14);
    g.lineTo(-26, -12);
    g.lineTo(-30, -6);
    g.lineTo(-30, 6);
    g.lineTo(-26, 12);
    g.lineTo(-12, 14);
    g.lineTo(8, 13);
    g.lineTo(30, 8);
    g.quadraticCurveTo(33, 0, 30, -8);
  }
  g.closePath();
  g.fill();
  g.stroke();
  // Windshield + roof.
  g.fillStyle = 'rgba(20,30,44,0.9)';
  if (s === 'hatch') {
    g.fillRect(-2, -9, 12, 18);
    g.fillStyle = hexA(c.color, 0.55);
    g.fillRect(-14, -10, 10, 20);
  } else if (s === 'coupe') {
    g.beginPath();
    g.moveTo(8, -8);
    g.lineTo(-6, -9);
    g.lineTo(-12, -6);
    g.lineTo(-12, 6);
    g.lineTo(-6, 9);
    g.lineTo(8, 8);
    g.closePath();
    g.fill();
  } else {
    g.fillRect(2, -8, 10, 16);
    g.fillStyle = '#1c1c22';
    g.fillRect(-28, -13, 5, 26);
  }
  // Headlights + racing stripe.
  g.fillStyle = '#fff8c0';
  g.fillRect(24, -8, 3, 4);
  g.fillRect(24, 4, 3, 4);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(-26, -2.5, 52, 5);
  // Player marker.
  if (isPlayer) {
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, 32, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
  // Name tag above the car.
  g.save();
  g.font = 'bold 13px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillStyle = 'rgba(0,0,0,0.65)';
  const w = g.measureText(car.name).width + 10;
  g.fillRect(car.x - w / 2, car.y - 52, w, 18);
  g.fillStyle = '#fff';
  g.fillText(car.name, car.x, car.y - 38);
  g.restore();
}

export function makeRenderer(canvas) {
  const g = canvas.getContext('2d');
  const layer = getWorldLayer();

  function camera(player) {
    const zoom = 0.62;
    return {
      zoom,
      ox: VIEW_W / 2 - player.x * zoom,
      oy: VIEW_H / 2 - player.y * zoom,
    };
  }

  function drawWorld(state) {
    const cam = camera(state.player);
    g.save();
    g.clearRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle = '#224d28';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.translate(cam.ox, cam.oy);
    g.scale(cam.zoom, cam.zoom);
    g.drawImage(layer, 0, 0);
    // Tyre marks.
    for (const m of state.marks) {
      g.strokeStyle = `rgba(10,10,12,${m.life * 0.55})`;
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(m.x1, m.y1);
      g.lineTo(m.x2, m.y2);
      g.stroke();
    }
    // Sparks.
    for (const s of state.sparks) {
      g.fillStyle = `rgba(255,${180 + Math.floor(s.life * 60)},40,${s.life})`;
      g.beginPath();
      g.arc(s.x, s.y, 2.5 + s.life * 2, 0, Math.PI * 2);
      g.fill();
    }
    for (const car of state.cars) drawCarBody(g, car, car === state.player);
    g.restore();
    return cam;
  }

  function drawSpeedLines(state) {
    const v = Math.abs(state.player.speed) / state.player.def.topSpeed;
    if (v < 0.55) return;
    const n = Math.floor((v - 0.5) * 26);
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const a = (i * 2.399) % (Math.PI * 2);
      const r0 = 340 + ((i * 67) % 160);
      const r1 = r0 + 60 + v * 60;
      const cx = VIEW_W / 2;
      const cy = VIEW_H / 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
    }
    g.restore();
  }

  function pill(x, y, w, h, fill) {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, 10);
    g.fill();
  }

  function drawHud(state) {
    const p = state.player;
    const pos = state.positions.indexOf(p) + 1;
    g.save();
    // Top bar — kept off the road.
    pill(16, 14, 560, 56, 'rgba(8,12,18,0.82)');
    g.fillStyle = '#ffd23e';
    g.font = 'bold 15px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText('LAP', 34, 36);
    g.fillStyle = '#fff';
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText(`${Math.min(p.lap + 1, TRACK.laps)}/${TRACK.laps}`, 34, 62);
    g.fillStyle = '#ffd23e';
    g.font = 'bold 15px system-ui, sans-serif';
    g.fillText('POS', 150, 36);
    g.fillStyle = '#fff';
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText(`${pos}/4`, 150, 62);
    g.fillStyle = '#ffd23e';
    g.font = 'bold 15px system-ui, sans-serif';
    g.fillText('TIME', 258, 36);
    g.fillStyle = '#fff';
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText(fmtTime(state.raceTime), 258, 62);
    g.fillStyle = '#ffd23e';
    g.font = 'bold 15px system-ui, sans-serif';
    g.fillText('BEST LAP', 408, 36);
    g.fillStyle = '#fff';
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText(p.lapTimes.length ? fmtTime(Math.min(...p.lapTimes)) : '--:--.---', 408, 62);

    // Minimap top-right: the whole circuit shape at a glance.
    const mw = 220;
    const mh = 132;
    const mx = VIEW_W - mw - 16;
    const my = 14;
    pill(mx, my, mw, mh, 'rgba(8,12,18,0.82)');
    const sx = mw / (WORLD.width + 120);
    const sy = mh / (WORLD.height + 120);
    const sc = Math.min(sx, sy);
    const ox = mx + 10 - 0 * sc;
    const oy = my + 10;
    g.save();
    g.translate(ox, oy);
    g.scale(sc, sc);
    g.strokeStyle = '#5a6b7a';
    g.lineWidth = 14;
    g.lineJoin = 'round';
    g.beginPath();
    circuit.points.forEach((pt, i) => (i === 0 ? g.moveTo(pt[0], pt[1]) : g.lineTo(pt[0], pt[1])));
    g.closePath();
    g.stroke();
    g.strokeStyle = '#e8e8e8';
    g.lineWidth = 9;
    g.stroke();
    for (const car of state.cars) {
      g.fillStyle = car.def.color;
      g.beginPath();
      g.arc(car.x, car.y, 13, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = car === p ? '#fff' : 'rgba(0,0,0,0.6)';
      g.lineWidth = 3;
      g.stroke();
    }
    g.restore();

    // Speed readout bottom-right, big and readable.
    pill(VIEW_W - 218, VIEW_H - 96, 202, 80, 'rgba(8,12,18,0.82)');
    g.fillStyle = '#fff';
    g.font = 'bold 46px system-ui, sans-serif';
    g.textAlign = 'right';
    g.fillText(String(kmh(p)), VIEW_W - 66, VIEW_H - 34);
    g.fillStyle = '#ffd23e';
    g.font = 'bold 16px system-ui, sans-serif';
    g.fillText('km/h', VIEW_W - 28, VIEW_H - 34);
    g.textAlign = 'left';
    if (p.sliding > 0.45) {
      g.fillStyle = '#ff8a3c';
      g.font = 'bold 22px system-ui, sans-serif';
      g.fillText('DRIFT!', VIEW_W - 218, VIEW_H - 108);
    }
    if (p.offTrack) {
      g.fillStyle = '#ff5a3c';
      g.font = 'bold 20px system-ui, sans-serif';
      g.fillText('OFF TRACK — SLOW', 16, VIEW_H - 24);
    }
    // Last lap flash.
    if (p.lap === TRACK.laps - 1 && !p.finished) {
      g.fillStyle = '#ffd23e';
      g.font = 'bold 24px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('FINAL LAP', VIEW_W / 2, 108);
    }
    g.restore();
  }

  function drawCountdown(state) {
    const t = state.countdownMs;
    if (t <= 0) return;
    const step = Math.ceil(t / 1000);
    g.save();
    g.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const lit = step <= 3 - i;
      g.fillStyle = lit ? '#ff2e2e' : '#3a1518';
      g.beginPath();
      g.arc(VIEW_W / 2 - 56 + i * 56, 170, 24, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.stroke();
    }
    if (state.goFlash > 0) {
      g.fillStyle = `rgba(80,255,90,${Math.min(1, state.goFlash)})`;
      g.font = 'bold 84px system-ui, sans-serif';
      g.fillText('GO!', VIEW_W / 2, 300);
    } else {
      g.fillStyle = '#fff';
      g.font = 'bold 40px system-ui, sans-serif';
      g.fillText(step > 0 ? String(step) : '', VIEW_W / 2, 260);
    }
    g.restore();
  }

  function drawTitle(state, selected) {
    g.save();
    g.fillStyle = 'rgba(6,10,16,0.72)';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.textAlign = 'center';
    g.fillStyle = '#ffd23e';
    g.font = 'bold 26px system-ui, sans-serif';
    g.fillText('COPPERLOOP CIRCUIT  ·  3 LAPS  ·  4 DRIVERS', VIEW_W / 2, 118);
    g.fillStyle = '#fff';
    g.font = 'bold 96px system-ui, sans-serif';
    g.fillText('EMBERLINE', VIEW_W / 2, 218);
    g.fillStyle = '#ffd23e';
    g.font = 'bold 96px system-ui, sans-serif';
    g.fillText('GRAND PRIX', VIEW_W / 2, 312);
    g.fillStyle = '#c8d2dc';
    g.font = '22px system-ui, sans-serif';
    g.fillText('Brake early. Drift the hairpin. Own the final lap.', VIEW_W / 2, 356);

    // Car select cards — click one, or press 1 / 2 / 3.
    g.font = 'bold 18px system-ui, sans-serif';
    g.fillStyle = '#fff';
    g.fillText('PICK YOUR CAR  —  click, or press 1 / 2 / 3', VIEW_W / 2, 412);
    state.carCards = [];
    CARS.forEach((c, i) => {
      const x = VIEW_W / 2 - 330 + i * 230;
      const y = 436;
      const w = 210;
      const h = 168;
      const sel = selected === i;
      g.fillStyle = sel ? hexA(c.color, 0.22) : 'rgba(255,255,255,0.07)';
      g.beginPath();
      g.roundRect(x, y, w, h, 14);
      g.fill();
      g.strokeStyle = sel ? c.color : 'rgba(255,255,255,0.25)';
      g.lineWidth = sel ? 4 : 2;
      g.stroke();
      // Mini silhouette.
      g.save();
      g.translate(x + w / 2, y + 52);
      g.scale(2.1, 2.1);
      g.fillStyle = c.color;
      g.beginPath();
      if (c.shape === 'hatch') g.roundRect(-24, -11, 48, 22, 8);
      else if (c.shape === 'coupe') g.roundRect(-28, -9, 56, 18, 9);
      else g.roundRect(-30, -10, 60, 20, 7);
      g.fill();
      g.fillStyle = 'rgba(20,30,44,0.9)';
      g.fillRect(-4, -7, 12, 14);
      g.restore();
      g.fillStyle = '#fff';
      g.font = 'bold 26px system-ui, sans-serif';
      g.fillText(c.name, x + w / 2, y + 104);
      g.fillStyle = '#c8d2dc';
      g.font = '15px system-ui, sans-serif';
      g.fillText(c.fullName, x + w / 2, y + 128);
      // Stat bars: SPD / GRIP / TURN.
      const stats = [
        ['SPD', c.topSpeed / 400],
        ['GRIP', c.grip],
        ['TURN', c.turn / 3],
      ];
      stats.forEach((s, j) => {
        const bx = x + 16 + j * 62;
        const by = y + 140;
        g.fillStyle = '#c8d2dc';
        g.font = 'bold 10px system-ui, sans-serif';
        g.textAlign = 'left';
        g.fillText(s[0], bx, by);
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.fillRect(bx, by + 4, 52, 6);
        g.fillStyle = c.color;
        g.fillRect(bx, by + 4, 52 * Math.max(0.1, Math.min(1, s[1])), 6);
      });
      g.textAlign = 'center';
      state.carCards.push({ x, y, w, h, index: i });
    });
    // Start button.
    const bx = VIEW_W / 2 - 130;
    const by = 640;
    g.fillStyle = '#ffd23e';
    g.beginPath();
    g.roundRect(bx, by, 260, 64, 12);
    g.fill();
    g.fillStyle = '#111';
    g.font = 'bold 30px system-ui, sans-serif';
    g.fillText('START RACE', VIEW_W / 2, by + 42);
    g.fillStyle = '#c8d2dc';
    g.font = '16px system-ui, sans-serif';
    g.fillText('Arrows / WASD to drive  ·  P pause  ·  M mute  ·  R restart', VIEW_W / 2, 742);
    state.startButton = { x: bx, y: by, w: 260, h: 64 };
    g.restore();
  }

  function drawPause() {
    g.save();
    g.fillStyle = 'rgba(6,10,16,0.78)';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.font = 'bold 72px system-ui, sans-serif';
    g.fillText('PAUSED', VIEW_W / 2, 360);
    g.fillStyle = '#c8d2dc';
    g.font = '22px system-ui, sans-serif';
    g.fillText('P or Esc to resume  ·  R to restart', VIEW_W / 2, 412);
    g.restore();
  }

  function drawResults(state) {
    const order = [...state.positions];
    g.save();
    g.fillStyle = 'rgba(6,10,16,0.82)';
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.textAlign = 'center';
    g.fillStyle = '#ffd23e';
    g.font = 'bold 30px system-ui, sans-serif';
    g.fillText('COPPERLOOP CIRCUIT — RACE RESULT', VIEW_W / 2, 120);
    const playerPos = order.indexOf(state.player) + 1;
    g.fillStyle = '#fff';
    g.font = 'bold 64px system-ui, sans-serif';
    g.fillText(playerPos === 1 ? 'YOU WIN!' : `YOU FINISH P${playerPos}`, VIEW_W / 2, 200);
    // Results table.
    g.font = 'bold 22px system-ui, sans-serif';
    order.forEach((car, i) => {
      const y = 268 + i * 64;
      const isP = car === state.player;
      g.fillStyle = isP ? 'rgba(255,210,62,0.18)' : 'rgba(255,255,255,0.05)';
      g.beginPath();
      g.roundRect(VIEW_W / 2 - 320, y - 30, 640, 52, 10);
      g.fill();
      g.fillStyle = '#fff';
      g.textAlign = 'left';
      g.fillText(`P${i + 1}`, VIEW_W / 2 - 300, y + 6);
      g.fillStyle = car.def.color;
      g.fillRect(VIEW_W / 2 - 250, y - 10, 26, 20);
      g.fillStyle = '#fff';
      g.fillText(car.name + (isP && car.name !== 'YOU' ? '  (YOU)' : ''), VIEW_W / 2 - 208, y + 6);
      g.textAlign = 'right';
      const best = car.lapTimes.length ? fmtTime(Math.min(...car.lapTimes)) : '--:--.---';
      g.fillText(car.finished ? fmtTime(car.finishTime) : 'DNF', VIEW_W / 2 + 300, y + 6);
      g.fillStyle = '#c8d2dc';
      g.font = '18px system-ui, sans-serif';
      g.fillText('best ' + best, VIEW_W / 2 + 150, y + 6);
      g.font = 'bold 22px system-ui, sans-serif';
    });
    g.fillStyle = '#c8d2dc';
    g.font = '20px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('Press R or click to race again', VIEW_W / 2, 560);
    g.restore();
  }

  return {
    drawWorld,
    drawSpeedLines,
    drawHud,
    drawCountdown,
    drawTitle,
    drawPause,
    drawResults,
    VIEW_W,
    VIEW_H,
  };
}

export function fmtTime(t) {
  if (!isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t - Math.floor(t)) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
