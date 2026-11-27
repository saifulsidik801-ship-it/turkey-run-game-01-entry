// Keyboard + mouse input. Arrows/WASD to run and jump, S/Down to duck, P to pause,
// Space/Enter/click to confirm (start / restart). Actions are consumed once per frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_DUCK = 8;

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', Space: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Enter: 'confirm', KeyP: 'pause', Escape: 'pause',
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let jumpQueued = false;

  function press(action) {
    actions |= action;
    if (action & ACTION_JUMP) jumpQueued = true;
  }

  function onKeyDown(event) {
    const key = KEYMAP[event.code];
    if (!key) return;
    event.preventDefault();
    if (event.repeat) return;
    held.add(key);
    if (key === 'up') press(ACTION_JUMP | ACTION_CONFIRM);
    if (key === 'confirm') press(ACTION_CONFIRM);
    if (key === 'pause') press(ACTION_PAUSE);
  }

  function onKeyUp(event) {
    held.delete(KEYMAP[event.code]);
  }

  function onPointer(event) {
    event.preventDefault();
    press(ACTION_JUMP | ACTION_CONFIRM);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointer);

  return {
    direction() {
      let d = 0;
      if (held.has('left')) d -= 1;
      if (held.has('right')) d += 1;
      return d;
    },
    ducking() {
      return held.has('down');
    },
    jumpPressed() {
      const j = jumpQueued;
      jumpQueued = false;
      return j;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      return a;
    },
  };
}
