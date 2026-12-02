// Keyboard + mouse input. Keys are read as a live set each frame; mouse
// clicks are queued so menus can consume them exactly once.

export function makeInput() {
  const keys = new Set();
  const clicks = [];
  let mouse = { x: 0, y: 0 };

  function onKey(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.key)) e.preventDefault();
    if (e.type === 'keydown') keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    else keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  }

  function onMouse(e) {
    const rect = e.target.getBoundingClientRect();
    // Map CSS pixels back to the canvas's 1280x800 logical pixels.
    const sx = e.target.width / rect.width;
    const sy = e.target.height / rect.height;
    mouse = { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
    if (e.type === 'mousedown') clicks.push({ x: mouse.x, y: mouse.y });
  }

  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('mousedown', onMouse);
  window.addEventListener('mousemove', onMouse);

  return {
    get keys() {
      return keys;
    },
    get mouse() {
      return mouse;
    },
    pressed(...names) {
      return names.some((n) => keys.has(n));
    },
    /** Drain queued clicks (menus consume them; the game ignores them). */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}

/** Player controls from the live key set: throttle, brake, steering. */
export function readDriving(input) {
  const up = input.pressed('ArrowUp', 'w', 'W');
  const down = input.pressed('ArrowDown', 's', 'S');
  const left = input.pressed('ArrowLeft', 'a', 'A');
  const right = input.pressed('ArrowRight', 'd', 'D');
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
  };
}
