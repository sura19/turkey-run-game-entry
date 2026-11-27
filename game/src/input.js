// Turkey Run — input.
//
// One small box that owns every key and pointer: it listens once, remembers
// what is held down, and hands the game edge-triggered presses (a jump is a
// press, not a hold). The game reads it each frame; nothing else touches the
// keyboard. Space, ArrowUp and W jump; ArrowDown and S duck; a click or a
// tap jumps too, so the game plays with mouse alone.

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const DUCK_KEYS = new Set(['ArrowDown', 'KeyS']);
const START_KEYS = new Set(['Space', 'Enter', 'ArrowUp', 'KeyW']);
const RESTART_KEYS = new Set(['KeyR', 'Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

/** Wire the listeners onto the window and the canvas; return the controls. */
export function makeInput(canvas) {
  const held = new Set();
  let jumpQueued = false;
  let startQueued = false;
  let restartQueued = false;
  let pauseQueued = false;

  function press(code) {
    if (JUMP_KEYS.has(code)) jumpQueued = true;
    if (START_KEYS.has(code)) startQueued = true;
    if (RESTART_KEYS.has(code)) restartQueued = true;
    if (PAUSE_KEYS.has(code)) pauseQueued = true;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (JUMP_KEYS.has(event.code) || DUCK_KEYS.has(event.code) || event.code === 'Space') {
      event.preventDefault();
    }
    held.add(event.code);
    press(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });

  // A click or tap on the canvas is a jump, and a start, and a restart:
  // the screens are driven by the same press the game already understands.
  // Right-clicks and middle-clicks are not jumps: only the main button.
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    jumpQueued = true;
    startQueued = true;
    restartQueued = true;
  });

  return {
    /** True while any duck key is held down. */
    ducking() {
      for (const code of DUCK_KEYS) if (held.has(code)) return true;
      return false;
    },
    /** One jump press since the last frame, if any. */
    takeJump() {
      const pressed = jumpQueued;
      jumpQueued = false;
      return pressed;
    },
    /** One start press (Space, Enter, up, or a click) since the last frame. */
    takeStart() {
      const pressed = startQueued;
      startQueued = false;
      return pressed;
    },
    /** One restart press (R, Space, Enter, or a click) since the last frame. */
    takeRestart() {
      const pressed = restartQueued;
      restartQueued = false;
      return pressed;
    },
    /** One pause press (P or Escape) since the last frame. */
    takePause() {
      const pressed = pauseQueued;
      pauseQueued = false;
      return pressed;
    },
    /** Forget every queued press, for a clean screen change. */
    clear() {
      jumpQueued = false;
      startQueued = false;
      restartQueued = false;
      pauseQueued = false;
    },
  };
}
