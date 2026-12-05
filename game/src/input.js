// Keyboard and pointer input. Held keys drive the ship; one-shot presses are queued as bit
// flags so a tap between frames is never lost. Pointer coordinates are mapped into the fixed
// 1280 x 720 logical canvas by the renderer before the game reads them.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_DOCK = 8;
export const ACTION_MUTE = 16;

const KEYS = {
  thrust: new Set(['KeyW', 'ArrowUp']),
  brake: new Set(['KeyS', 'ArrowDown']),
  left: new Set(['KeyA', 'ArrowLeft']),
  right: new Set(['KeyD', 'ArrowRight']),
  scan: new Set(['Space']),
  confirm: new Set(['Space', 'Enter']),
  pause: new Set(['KeyP', 'Escape']),
  restart: new Set(['KeyR']),
  dock: new Set(['KeyE']),
  mute: new Set(['KeyM']),
};

export function pointInRect(x, y, rect) {
  return rect && x >= rect.x && y >= rect.y && x <= rect.x + rect.w && y <= rect.y + rect.h;
}

export function createInput(canvas, onGesture) {
  const held = { thrust: false, brake: false, left: false, right: false, space: false };
  let actions = 0;
  let clicks = [];
  const pointer = { x: FIELD_POINTER, y: FIELD_POINTER, down: false };

  function mapToWorld(clientX, clientY) {
    return { x: clientX, y: clientY };
  }
  let mapper = mapToWorld;
  let lastClient = { x: 0, y: 0 };

  function refreshPointer() {
    const point = mapper(lastClient.x, lastClient.y);
    pointer.x = point.x;
    pointer.y = point.y;
  }

  function gesture() {
    if (typeof onGesture === 'function') onGesture();
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (KEYS.thrust.has(event.code) || KEYS.brake.has(event.code) || KEYS.left.has(event.code) || KEYS.right.has(event.code) || KEYS.scan.has(event.code)) {
        event.preventDefault();
      }
      return;
    }
    if (KEYS.thrust.has(event.code)) held.thrust = true;
    else if (KEYS.brake.has(event.code)) held.brake = true;
    else if (KEYS.left.has(event.code)) held.left = true;
    else if (KEYS.right.has(event.code)) held.right = true;
    else if (KEYS.scan.has(event.code)) held.space = true;

    if (KEYS.confirm.has(event.code)) actions |= ACTION_CONFIRM;
    if (KEYS.pause.has(event.code)) actions |= ACTION_PAUSE;
    if (KEYS.restart.has(event.code)) actions |= ACTION_RESTART;
    if (KEYS.dock.has(event.code)) actions |= ACTION_DOCK;
    if (KEYS.mute.has(event.code)) actions |= ACTION_MUTE;

    if (
      KEYS.thrust.has(event.code) ||
      KEYS.brake.has(event.code) ||
      KEYS.left.has(event.code) ||
      KEYS.right.has(event.code) ||
      KEYS.scan.has(event.code) ||
      KEYS.pause.has(event.code) ||
      KEYS.confirm.has(event.code)
    ) {
      event.preventDefault();
    }
    gesture();
  });

  window.addEventListener('keyup', (event) => {
    if (KEYS.thrust.has(event.code)) held.thrust = false;
    else if (KEYS.brake.has(event.code)) held.brake = false;
    else if (KEYS.left.has(event.code)) held.left = false;
    else if (KEYS.right.has(event.code)) held.right = false;
    else if (KEYS.scan.has(event.code)) held.space = false;
  });

  function updatePointer(event) {
    lastClient = { x: event.clientX, y: event.clientY };
    refreshPointer();
  }

  canvas.addEventListener('pointermove', updatePointer);
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    updatePointer(event);
    pointer.down = true;
    clicks.push({ x: pointer.x, y: pointer.y });
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // A synthetic or already-released pointer: the click still counts.
      }
    }
    event.preventDefault();
    gesture();
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });
  window.addEventListener('pointercancel', () => {
    pointer.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('blur', () => {
    held.thrust = false;
    held.brake = false;
    held.left = false;
    held.right = false;
    held.space = false;
    pointer.down = false;
  });

  return {
    setPointerMapper(fn) {
      mapper = fn;
      refreshPointer();
    },
    control() {
      return {
        thrust: held.thrust,
        brake: held.brake,
        left: held.left,
        right: held.right,
        scan: held.space,
      };
    },
    scanKeyHeld() {
      return held.space;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    pointer() {
      return pointer;
    },
    refreshPointer,
  };
}

const FIELD_POINTER = 0;
