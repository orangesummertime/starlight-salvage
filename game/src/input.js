// Keyboard and mouse, read fresh every frame. Movement keys give a -1..1
// direction on each axis; confirm, pause and restart are edge-triggered
// actions the main loop consumes once. The pointer steers the drone and
// holding the button fires, so the game plays with mouse alone too.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let pointer = null; // { x, y } in canvas CSS pixels, or null when untouched
  let pointerDown = false;

  function keyName(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    const code = keyName(event);
    if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    held.add(code);
    if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyR') actions |= ACTION_RESTART;
    if (code === 'KeyM') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => {
    held.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    held.clear();
    pointerDown = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    pointerDown = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  return {
    /** -1, 0 or 1 on each axis from the keys held down this frame. */
    keyDirection() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (!move) continue;
        x += move[0];
        y += move[1];
      }
      return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
    },
    firing() {
      return held.has('Space') || pointerDown;
    },
    pointerPosition() {
      return pointer;
    },
    pointerActive() {
      return pointer !== null;
    },
    /** Take and clear the actions queued since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
