// Compose a frame: the Hollow Reach, then the interface for the current screen. The fixed
// 1280 x 720 logical canvas is scaled and letterboxed into the window; screenToWorld() maps a
// pointer back into that logical space for the input layer.
import { COLORS, FIELD } from './config.js';
import { createSpace } from './space.js';
import { drawHud, drawLost, drawPause, drawTitle, drawWin } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_LOST = 'lost';

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const space = createSpace(seed);
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(window.innerWidth * ratio));
    const height = Math.max(1, Math.round(window.innerHeight * ratio));
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  resize();
  window.addEventListener('resize', resize);

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    const px = ((clientX - rect.left) / rect.width) * canvas.width;
    const py = ((clientY - rect.top) / rect.height) * canvas.height;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  function draw(state, screen, time, action, options = {}) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.void;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    space.drawBackground(ctx);
    space.drawWorld(ctx, state, time);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(150, 235, 255, ${Math.min(0.16, state.flash * 0.12)})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === SCREEN_TITLE) {
      drawTitle(ctx, state, time);
      return;
    }
    drawHud(ctx, state, time, action, options);
    if (screen === SCREEN_PAUSED) drawPause(ctx, state, time);
    else if (screen === SCREEN_WIN) drawWin(ctx, state, time);
    else if (screen === SCREEN_LOST) drawLost(ctx, state, time);
  }

  return { draw, screenToWorld, resize };
}
