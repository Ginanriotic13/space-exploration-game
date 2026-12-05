// Boot and the one loop. Input is read every frame, the world advances in fixed 1/60 s steps,
// and the renderer paints the result. The game has five screens: title, play, paused, win and
// lost.
//
// ?seed=N fixes the sector. ?shot=start|play|scan|win stages a deterministic scene, paints it
// twice and sets window.__GAME_READY__ = true for the screenshot harness.
import { FIELD, STEP, UI } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput, pointInRect, ACTION_CONFIRM, ACTION_DOCK, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART } from './input.js';
import { createRenderer, SCREEN_LOST, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : (Math.random() * 4294967296) >>> 0;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, seed);
const audio = createAudio();
const input = createInput(canvas, () => audio.unlock());
input.setPointerMapper((clientX, clientY) => renderer.screenToWorld(clientX, clientY));

window.__GAME_READY__ = false;

window.addEventListener('error', (event) => {
  if (status) status.textContent = `Game error: ${event.message}`;
});

function announce(message) {
  if (status) status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  const action = world.actionInfo();
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.time, action, { muted: false });
    painted += 1;
    if (painted < 2) {
      requestAnimationFrame(paint);
    } else {
      window.__GAME_READY__ = true;
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let paints = 0;
  let lastToastTitle = '';

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Kestrel launched. Survey the Hollow Reach, recover three star shards, then open the Nadir Gate.');
    audio.play('launch');
  }

  function restart() {
    startGame();
    world.state.flash = 0.4;
  }

  function processClicks() {
    const clicks = input.takeClicks();
    for (const click of clicks) {
      if (screen === SCREEN_TITLE) {
        startGame();
        continue;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        audio.play('click');
        continue;
      }
      if (screen === SCREEN_WIN || screen === SCREEN_LOST) {
        restart();
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      if (pointInRect(click.x, click.y, UI.action)) {
        const info = world.actionInfo();
        if (info.kind === 'dock') {
          world.dock();
        } else if (info.kind === 'sealed') {
          world.setMessage('The Nadir Gate is sealed. Recover 3 star shards first.');
          world.cue('deny');
        } else if (info.kind === 'scan') {
          audio.play('click');
        }
        continue;
      }
      const site = world.siteAt(click.x, click.y, 26);
      if (site) {
        world.state.selectedId = site.id;
        world.state.hoverId = site.id;
        audio.play('click');
      }
    }
  }

  function processActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.toggleMute();
      audio.play('click');
    }
    if (screen === SCREEN_TITLE) {
      if (actions & (ACTION_CONFIRM | ACTION_RESTART)) startGame();
      return;
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused. Press P or Escape to resume.');
      }
      if (actions & ACTION_RESTART) restart();
      if (actions & ACTION_DOCK) world.dock();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        audio.play('click');
      }
      if (actions & ACTION_RESTART) restart();
      return;
    }
    if (screen === SCREEN_WIN || screen === SCREEN_LOST) {
      if (actions & (ACTION_RESTART | ACTION_CONFIRM)) restart();
    }
  }

  function updateHover() {
    const pointer = input.pointer();
    const overInterface =
      pointer.x > UI.log.x - 6 ||
      pointer.y < UI.top ||
      pointer.y > FIELD.height - UI.bottom ||
      pointInRect(pointer.x, pointer.y, UI.action) ||
      pointInRect(pointer.x, pointer.y, UI.card);
    if (overInterface) {
      world.state.hoverId = null;
      return;
    }
    const site = world.siteAt(pointer.x, pointer.y, 18);
    world.state.hoverId = site ? site.id : null;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;

    processClicks();
    processActions();

    const pointer = input.pointer();
    const control = input.control();
    const info = world.actionInfo();
    if (pointer.down && pointInRect(pointer.x, pointer.y, UI.action) && info.kind === 'scan') {
      control.scan = true;
    }
    if (screen === SCREEN_PLAY) updateHover();
    else world.state.hoverId = null;

    if (screen === SCREEN_PLAY) {
      accumulator += delta;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        world.step(STEP, control);
        accumulator -= STEP;
        if (world.state.won) {
          screen = SCREEN_WIN;
          announce('The Nadir Gate opens. Mission complete.');
        } else if (world.state.lost) {
          screen = SCREEN_LOST;
          announce('Kestrel adrift. Hull integrity lost.');
        }
      }
    } else {
      accumulator = 0;
    }

    for (const cue of world.drainCues()) {
      audio.play(cue);
      if (cue === 'discover' && world.state.toast && world.state.toast.title !== lastToastTitle) {
        lastToastTitle = world.state.toast.title;
        announce(`${world.state.toast.title}. ${world.state.toast.text}`);
      }
    }

    const speed = Math.hypot(world.state.ship.vx, world.state.ship.vy) / 260;
    audio.setThrust(screen === SCREEN_PLAY && world.state.ship.thrusting, speed);

    const action = world.actionInfo();
    renderer.draw(world.state, screen, now / 1000, action, { muted: audio.isMuted() });
    paints += 1;
    if (paints >= 2 && !window.__GAME_READY__) window.__GAME_READY__ = true;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  if (params.get('debug') === '1') {
    window.__KESTREL_DEBUG__ = {
      world,
      snapshot() {
        const state = world.state;
        return {
          screen,
          fuel: state.ship.fuel,
          hull: state.ship.hull,
          salvage: state.salvage,
          shards: state.shards,
          scanned: state.scanned,
          x: state.ship.x,
          y: state.ship.y,
          vx: state.ship.vx,
          vy: state.ship.vy,
          selected: state.selectedId,
          scanning: state.scanningId,
          won: state.won,
          lost: state.lost,
          sites: state.sites.map((site) => ({ id: site.id, scanned: site.scanned, visible: site.visible, progress: Number(site.progress.toFixed(3)) })),
          logCount: state.log.length,
          lastLog: state.log[state.log.length - 1]?.text ?? '',
        };
      },
      applyDiscovery(id, sol) {
        return world.applyDiscovery(id, { sol: sol ?? 0 });
      },
      moveTo(x, y) {
        world.state.ship.x = x;
        world.state.ship.y = y;
        world.state.ship.vx = 0;
        world.state.ship.vy = 0;
      },
    };
  }

  announce('Kestrel: The Nadir Gate. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
