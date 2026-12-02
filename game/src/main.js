// Emberline Grand Prix — boot, state machine and game loop.
// Phases: title (car select) -> countdown -> race -> results, plus pause.
// A ?shot= URL parameter renders one deterministic screenshot scene instead
// of starting the loop, so screenshots are real renders of this code.

import { CARS, OPPONENTS, TRACK } from './config.js';
import { gridSlot, makeLapTracker } from './track.js';
import { makeCar, stepCar, separateCars } from './physics.js';
import { driveAI } from './ai.js';
import { makeRenderer } from './render.js';
import { makeInput, readDriving } from './input.js';
import { makeAudio } from './audio.js';
import { SHOTS } from './shots.js';

window.addEventListener('error', (e) => {
  document.title = 'ERR: ' + (e.message || 'unknown');
});

const canvas = document.getElementById('game');
const renderer = makeRenderer(canvas);
const input = makeInput();
const audio = makeAudio();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

function fitCanvas() {
  canvas.width = renderer.VIEW_W;
  canvas.height = renderer.VIEW_H;
}
fitCanvas();

function newRace(selectedCar) {
  const playerDef = CARS[selectedCar];
  const player = makeCar(playerDef, 0, 0, 0);
  player.name = 'YOU';
  const rivals = OPPONENTS.map((o, i) => {
    const base = CARS[i % CARS.length];
    return makeCar({ ...base, color: o.color, dark: o.dark, shape: o.shape, name: o.name, skill: o.skill }, 0, 0, 0);
  });
  const cars = [player, ...rivals];
  cars.forEach((car, i) => {
    const slot = gridSlot(i);
    car.x = slot.x;
    car.y = slot.y;
    car.angle = slot.angle;
    car.trackIndex = 0;
    car._lapTracker = makeLapTracker();
    car._lapTracker.reset(0);
    car.lapStart = 0;
  });
  return {
    cars,
    player,
    positions: [...cars],
    marks: [],
    sparks: [],
    raceTime: 0,
    countdownMs: 3000,
    goFlash: 0,
    phase: 'countdown',
    selectedCar,
    carCards: [],
    startButton: null,
    lastBeep: 4,
    finishedCount: 0,
  };
}

let state = newRace(1);
state.phase = 'title';

function sortPositions() {
  state.positions = [...state.cars].sort((a, b) => b.raceScore - a.raceScore);
}

function addTyreMarks(car, dt) {
  if (car.sliding < 0.4 || Math.abs(car.speed) < 60) return;
  const bx = Math.cos(car.angle);
  const by = Math.sin(car.angle);
  const nx = -by;
  const ny = bx;
  for (const side of [-11, 11]) {
    const x = car.x + nx * side - bx * 20;
    const y = car.y + ny * side - by * 20;
    state.marks.push({ x1: x, y1: y, x2: x + car.vx * dt, y2: y + car.vy * dt, life: 1 });
  }
  if (state.marks.length > 900) state.marks.splice(0, state.marks.length - 900);
}

function addSparks(car) {
  for (let i = 0; i < 3; i++) {
    const a = Math.random() * Math.PI * 2;
    state.sparks.push({ x: car.x + Math.cos(a) * 26, y: car.y + Math.sin(a) * 26, life: 0.6 + Math.random() * 0.4 });
  }
}

function step(dt) {
  if (state.phase === 'countdown') {
    state.countdownMs -= dt * 1000;
    const stepLeft = Math.ceil(state.countdownMs / 1000);
    if (stepLeft < state.lastBeep && stepLeft >= 1) {
      state.lastBeep = stepLeft;
      audio.countdown(false);
    }
    if (state.countdownMs <= 0) {
      state.phase = 'race';
      state.goFlash = 1.4;
      audio.countdown(true);
    }
    return;
  }
  if (state.phase !== 'race') return;

  state.raceTime += dt;
  if (state.goFlash > 0) state.goFlash -= dt;

  // Player input.
  const drive = readDriving(input);
  state.player.throttle = drive.throttle;
  state.player.brake = drive.brake;
  state.player.steer = drive.steer;

  for (const car of state.cars) {
    if (car.finished) {
      car.throttle = 0.25;
      car.brake = 0;
      car.steer *= 0.5;
    } else if (car !== state.player) {
      driveAI(car, state.player, dt);
    }
    const ev = stepCar(car, dt, state.raceTime);
    if (car === state.player) addTyreMarks(car, dt);
    if (ev.scrape) {
      addSparks(car);
      if (car === state.player) audio.scrape();
    }
    if (ev.lap && car === state.player) audio.countdown(true);
    if (car.finished && !car._counted) {
      car._counted = true;
      state.finishedCount += 1;
      if (car === state.player) audio.finish();
    }
  }
  // Car-to-car contact.
  for (let i = 0; i < state.cars.length; i++) {
    for (let j = i + 1; j < state.cars.length; j++) separateCars(state.cars[i], state.cars[j]);
  }
  // Fade marks and sparks.
  for (const m of state.marks) m.life -= dt * 0.12;
  state.marks = state.marks.filter((m) => m.life > 0);
  for (const s of state.sparks) s.life -= dt * 1.6;
  state.sparks = state.sparks.filter((s) => s.life > 0);

  sortPositions();
  audio.update(
    Math.abs(state.player.speed) / state.player.def.topSpeed,
    state.player.sliding,
    true,
  );

  // All four home: results.
  if (state.finishedCount >= state.cars.length) state.phase = 'results';
}

function render() {
  if (state.phase === 'title') {
    renderer.drawWorld(state);
    renderer.drawTitle(state, state.selectedCar);
    return;
  }
  renderer.drawWorld(state);
  if (state.phase === 'results') {
    renderer.drawResults(state);
    return;
  }
  renderer.drawSpeedLines(state);
  renderer.drawHud(state);
  if (state.phase === 'countdown') renderer.drawCountdown(state);
  else if (state.phase === 'pause') renderer.drawPause();
}

function handleMenus() {
  const clicks = input.takeClicks();
  if (state.phase === 'title') {
    for (const c of clicks) {
      for (const card of state.carCards || []) {
        if (c.x >= card.x && c.x <= card.x + card.w && c.y >= card.y && c.y <= card.y + card.h) {
          state.selectedCar = card.index;
          audio.unlock();
        }
      }
      const b = state.startButton;
      if (b && c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) {
        audio.unlock();
        state = newRace(state.selectedCar);
      }
    }
    if (input.pressed('1')) state.selectedCar = 0;
    if (input.pressed('2')) state.selectedCar = 1;
    if (input.pressed('3')) state.selectedCar = 2;
    if (input.pressed('Enter', ' ')) {
      audio.unlock();
      state = newRace(state.selectedCar);
    }
    return;
  }
  if (state.phase === 'results') {
    if (clicks.length > 0 || input.pressed('r', 'R', 'Enter')) {
      state = newRace(state.selectedCar);
      state.phase = 'title';
    }
    return;
  }
  if (input.pressed('p', 'P', 'Escape')) {
    state.phase = state.phase === 'pause' ? 'race' : 'pause';
    input.keys.delete('p');
    input.keys.delete('P');
    input.keys.delete('Escape');
  }
  if (input.pressed('r', 'R')) {
    state = newRace(state.selectedCar);
    state.phase = 'title';
  }
  if (input.pressed('m', 'M')) {
    audio.toggleMute();
    input.keys.delete('m');
    input.keys.delete('M');
  }
}

// ---- screenshot mode: one deterministic frame, no loop ----
if (shotName && SHOTS[shotName]) {
  const shot = SHOTS[shotName]();
  state = shot;
  render();
  document.title = 'Emberline Grand Prix — shot ' + shotName;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleMenus();
    if (state.phase !== 'pause' && state.phase !== 'title') step(dt);
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
