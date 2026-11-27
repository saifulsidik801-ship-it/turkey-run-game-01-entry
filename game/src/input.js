// Gobble Dash v2 — keyboard input. Fresh authoring.
// ARROWS / WASD run, SPACE / UP / W jump, DOWN / S duck, P pause,
// ENTER / SPACE start + restart, M mute.
export function createInput() {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered, consumed by the game each frame
  let onFirstKey = null;

  function down(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
    if (onFirstKey) { const f = onFirstKey; onFirstKey = null; f(); }
  }
  function up(e) {
    keys.delete(e.code);
  }
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  return {
    held(code) { return keys.has(code); },
    // True once per physical press; the game clears the set every frame.
    wasPressed(code) { return pressed.has(code); },
    clearPressed() { pressed.clear(); },
    setFirstKeyListener(fn) { onFirstKey = fn; },
    get right() { return keys.has('ArrowRight') || keys.has('KeyD'); },
    get left() { return keys.has('ArrowLeft') || keys.has('KeyA'); },
    get jump() { return keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW'); },
    get duck() { return keys.has('ArrowDown') || keys.has('KeyS'); },
    get sprint() { return this.right; },
  };
}
