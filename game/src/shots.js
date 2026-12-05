// Deterministic scenes behind ?shot=start|play|scan|win. Each scene builds a real world state
// through the same discovery and rendering code the live game uses, so a screenshot is an
// honest frame of the game rather than a painted mock-up.
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

function setTrail(state, points) {
  const count = points.length;
  state.ship.trail = points.map((point, index) => ({
    x: point[0],
    y: point[1],
    life: 0.12 + 0.85 * (index / Math.max(1, count - 1)),
  }));
}

function clearToast(state) {
  state.toast = null;
  state.toastTimer = 0;
  state.message = '';
  state.messageTimer = 0;
}

export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  clearToast(state);
  state.hoverId = null;

  if (name === 'play') {
    world.applyDiscovery('ember', { sol: 2 });
    world.applyDiscovery('thalassa', { sol: 5 });
    world.applyDiscovery('vesper', { sol: 8 });
    world.applyDiscovery('khepri', { sol: 12 });
    state.elapsed = 264;
    state.sol = 13;
    state.ship.fuel = 63;
    state.ship.hull = 82;
    state.salvage = 75;
    state.shards = 1;
    state.scanned = 4;
    state.ship.x = 690;
    state.ship.y = 438;
    state.ship.angle = -2.18;
    state.ship.vx = -74;
    state.ship.vy = -36;
    state.ship.thrusting = true;
    state.ship.braking = false;
    setTrail(state, [
      [792, 486], [778, 478], [764, 470], [750, 463], [736, 457], [724, 451], [712, 446], [700, 442], [690, 438],
    ]);
    state.selectedId = 'vesper';
    state.toast = {
      title: 'SHARD RECOVERED \u00b7 KHEPRI',
      text: 'A shard of the old lighthouse, buried in glass sand. Star Shard 1/3, salvage +20.',
      kind: 'find',
    };
    state.toastTimer = 5.4;
    state.flash = 0.2;
    return { screen: SCREEN_PLAY, time: 2.6 };
  }

  if (name === 'scan') {
    world.applyDiscovery('ember', { sol: 2 });
    world.applyDiscovery('thalassa', { sol: 5 });
    world.applyDiscovery('vesper', { sol: 8 });
    world.applyDiscovery('khepri', { sol: 12 });
    state.elapsed = 272;
    state.sol = 13;
    state.ship.fuel = 58;
    state.ship.hull = 88;
    state.salvage = 88;
    state.shards = 1;
    state.scanned = 4;
    state.ship.x = 676;
    state.ship.y = 584;
    state.ship.angle = 2.59;
    state.ship.vx = -28;
    state.ship.vy = 17;
    state.ship.thrusting = true;
    setTrail(state, [
      [744, 544], [733, 550], [722, 555], [711, 561], [700, 567], [689, 573], [676, 584],
    ]);
    state.selectedId = 'orpheus';
    const orpheus = state.sites.find((site) => site.id === 'orpheus');
    if (orpheus) {
      orpheus.progress = 0.62;
      state.scanningId = 'orpheus';
      state.scanTargetId = 'orpheus';
      state.scanTick = 0.2;
    }
    state.toast = {
      title: 'SCANNER MK II ONLINE',
      text: 'Two hidden signals resolved: Orpheus and Lodestar are now on the chart.',
      kind: 'find',
    };
    state.toastTimer = 5.2;
    state.flash = 0.15;
    return { screen: SCREEN_PLAY, time: 3.4 };
  }

  if (name === 'win') {
    world.applyDiscovery('ember', { sol: 2 });
    world.applyDiscovery('thalassa', { sol: 5 });
    world.applyDiscovery('vesper', { sol: 8 });
    world.applyDiscovery('khepri', { sol: 12 });
    world.applyDiscovery('orpheus', { sol: 16 });
    world.applyDiscovery('lodestar', { sol: 19 });
    world.applyDiscovery('nadir', { sol: 24 });
    state.elapsed = 512;
    state.sol = 25;
    state.ship.fuel = 44;
    state.ship.hull = 61;
    state.salvage = 205;
    state.shards = 3;
    state.scanned = 7;
    state.ship.x = 854;
    state.ship.y = 474;
    state.ship.angle = 0;
    state.ship.vx = 62;
    state.ship.vy = 0;
    state.ship.thrusting = true;
    setTrail(state, [
      [742, 474], [756, 474], [770, 474], [784, 474], [798, 474], [812, 474], [826, 474], [840, 474], [854, 474],
    ]);
    state.selectedId = 'nadir';
    state.toast = {
      title: 'THE NADIR GATE OPENS',
      text: 'The three shards seat and a corridor of light unfolds beyond the ring.',
      kind: 'win',
    };
    state.toastTimer = 5.4;
    state.flash = 0.4;
    return { screen: SCREEN_WIN, time: 4.2 };
  }

  // start (and any unknown shot): the title screen over the quiet sector.
  state.ship.x = 246;
  state.ship.y = 402;
  state.ship.angle = -0.2;
  state.ship.vx = 34;
  state.ship.vy = -7;
  state.ship.thrusting = true;
  setTrail(state, [
    [206, 412], [214, 410], [222, 408], [230, 406], [238, 404], [246, 402],
  ]);
  state.selectedId = 'vesper';
  return { screen: SCREEN_TITLE, time: 1.9 };
}
