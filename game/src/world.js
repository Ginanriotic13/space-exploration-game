// The Hollow Reach simulation: ship physics, fuel and hull, asteroid drift, scanning,
// docking, discoveries and the win condition. It touches no browser API, so the same rules
// drive the live game and the deterministic screenshot scenes.
import {
  DOCK,
  FIELD,
  RESCUE,
  SALVAGE,
  SCAN,
  SHIP,
  STEP,
} from './config.js';
import {
  SCANNABLE_COUNT,
  SITE_BY_ID,
  SITE_DEFS,
  siteDockRadius,
  siteScanRadius,
} from './sites.js';

const SHIP_RADIUS = SHIP.radius;
const BOUNDS = { left: 34, right: 952, top: 102, bottom: 678 };

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function createWorld(random) {
  const state = {
    sites: [],
    ship: null,
    asteroids: [],
    log: [],
    salvage: 0,
    shards: 0,
    scanned: 0,
    scanTotal: SCANNABLE_COUNT,
    scanner: 1,
    elapsed: 0,
    sol: 0,
    selectedId: 'vesper',
    hoverId: null,
    scanTargetId: null,
    scanningId: null,
    toast: null,
    toastTimer: 0,
    message: '',
    messageTimer: 0,
    denyTimer: 0,
    scanTick: 0,
    dockCooldown: 0,
    rescueTimer: 0,
    flash: 0,
    won: false,
    lost: false,
    cues: [],
    trailTimer: 0,
    bestSalvage: 0,
  };

  let initialRocks = [];

  function cue(name) {
    state.cues.push(name);
  }

  function drainCues() {
    const taken = state.cues;
    state.cues = [];
    return taken;
  }

  function getSite(id) {
    return state.sites.find((site) => site.id === id) ?? null;
  }

  function visibleSites() {
    return state.sites.filter((site) => site.visible);
  }

  function makeSites() {
    return SITE_DEFS.map((def) => ({
      ...def,
      scanned: false,
      visible: !def.hidden,
      progress: 0,
    }));
  }

  function makeAsteroids() {
    const rocks = [];
    const margin = 44;
    let attempts = 0;
    while (rocks.length < 18 && attempts < 400) {
      attempts += 1;
      const x = 80 + random() * 850;
      const y = 130 + random() * 500;
      let clear = true;
      for (const site of state.sites) {
        if (Math.hypot(x - site.x, y - site.y) < site.radius + 86) {
          clear = false;
          break;
        }
      }
      if (Math.hypot(x - SHIP.start.x, y - SHIP.start.y) < 130) clear = false;
      for (const rock of rocks) {
        if (Math.hypot(x - rock.x, y - rock.y) < 46) clear = false;
      }
      if (!clear) continue;
      const radius = 5 + random() * 10;
      rocks.push({
        x,
        y,
        radius,
        vx: (random() - 0.5) * 26,
        vy: (random() - 0.5) * 22,
        rotation: random() * Math.PI * 2,
        spin: (random() - 0.5) * 1.4,
        shape: Array.from({ length: 8 }, () => 0.72 + random() * 0.5),
        seed: random() * 1000,
      });
    }
    void margin;
    return rocks;
  }

  function addLog(site, text, tone, sol) {
    state.log.push({
      sol: sol ?? Math.floor(state.elapsed / 20),
      site,
      text,
      tone,
    });
    if (state.log.length > 60) state.log.shift();
  }

  function reset() {
    state.sites = makeSites();
    state.ship = {
      x: SHIP.start.x,
      y: SHIP.start.y,
      angle: 0.12,
      vx: 0,
      vy: 0,
      fuel: SHIP.fuelMax,
      hull: SHIP.hullMax,
      invulnerable: 0,
      thrusting: false,
      braking: false,
      trail: [],
    };
    state.asteroids = initialRocks.map((rock) => ({ ...rock, shape: rock.shape.slice() }));
    state.log = [];
    state.salvage = 0;
    state.shards = 0;
    state.scanned = 0;
    state.scanner = 1;
    state.elapsed = 0;
    state.sol = 0;
    state.selectedId = 'vesper';
    state.hoverId = null;
    state.scanTargetId = null;
    state.scanningId = null;
    state.toast = null;
    state.toastTimer = 0;
    state.message = '';
    state.messageTimer = 0;
    state.denyTimer = 0;
    state.scanTick = 0;
    state.dockCooldown = 0;
    state.rescueTimer = 0;
    state.flash = 0;
    state.won = false;
    state.lost = false;
    state.cues = [];
    state.trailTimer = 0;
    addLog('Halcyon', 'Kestrel casts off. Three star shards are missing from the Nadir Gate.', 'system', 0);
    addLog('Mission', 'Survey the Hollow Reach: fly inside a scan ring, then hold SPACE. Dock at Halcyon with E.', 'hint', 0);
  }

  // The asteroid field is laid out once, then copied by reset(), so a restart keeps the same
  // sector while the run's own choices differ.
  state.sites = makeSites();
  initialRocks = makeAsteroids();
  reset();

  function toast(title, text, kind) {
    state.toast = { title, text, kind };
    state.toastTimer = 6.2;
  }

  function setMessage(text, seconds = 2.6) {
    state.message = text;
    state.messageTimer = seconds;
  }

  function completeSite(site, options = {}) {
    if (!site || site.scanned) return false;
    site.scanned = true;
    site.progress = 1;
    state.scanned += 1;
    const effect = site.effect ?? {};
    if (effect.fuel) state.ship.fuel = clamp(state.ship.fuel + effect.fuel, 0, SHIP.fuelMax);
    if (effect.hull) state.ship.hull = clamp(state.ship.hull + effect.hull, 0, SHIP.hullMax);
    if (effect.salvage) state.salvage += effect.salvage;
    if (effect.shards) state.shards = clamp(state.shards + effect.shards, 0, 3);
    if (effect.scanner) state.scanner = Math.max(state.scanner, effect.scanner);
    if (site.reveals) {
      for (const id of site.reveals) {
        const hidden = getSite(id);
        if (hidden && !hidden.visible) {
          hidden.visible = true;
          addLog('Scanner', `New signal logged: ${hidden.name} is now on the chart.`, 'system', options.sol);
        }
      }
    }
    addLog(site.name, site.discovery, 'find', options.sol);
    toast(`DISCOVERY \u00b7 ${site.name}`, site.discovery, 'find');
    cue('discover');
    state.flash = 0.8;
    if (site.id === 'nadir') {
      state.won = true;
      addLog('Nadir Gate', 'The three shards seat. A corridor of light unfolds beyond the ring.', 'win', options.sol);
      toast('THE NADIR GATE OPENS', 'The Hollow Reach is charted. Kestrel flies into the light.', 'win');
      cue('win');
    }
    if (state.ship.hull <= 0) {
      state.lost = true;
      addLog('Kestrel', 'Hull integrity lost. The survey ship goes dark.', 'bad', options.sol);
      toast('KESTREL ADRIFT', 'Hull integrity lost.', 'bad');
      cue('lost');
    }
    return true;
  }

  function applyDiscovery(id, options = {}) {
    return completeSite(getSite(id), { ...options, sol: options.sol ?? 0 });
  }

  function nearestScannable() {
    let best = null;
    let bestDistance = Infinity;
    for (const site of state.sites) {
      if (!site.visible || site.kind === 'station' || site.scanned) continue;
      const dist = distance(state.ship, site);
      if (dist <= siteScanRadius(site) && dist < bestDistance) {
        best = site;
        bestDistance = dist;
      }
    }
    return best;
  }

  function siteAt(x, y, pad = 20) {
    let best = null;
    let bestDistance = Infinity;
    for (const site of state.sites) {
      if (!site.visible) continue;
      const dist = Math.hypot(x - site.x, y - site.y);
      if (dist <= site.radius + pad && dist < bestDistance) {
        best = site;
        bestDistance = dist;
      }
    }
    return best;
  }

  function selectedSite() {
    return state.selectedId ? getSite(state.selectedId) : null;
  }

  function actionInfo() {
    const halcyon = getSite('halcyon');
    if (halcyon && distance(state.ship, halcyon) <= siteDockRadius(halcyon)) {
      return { kind: 'dock', site: halcyon, label: 'DOCK / REFUEL', key: 'E' };
    }
    const target = nearestScannable();
    if (target) {
      if (target.needsShards && state.shards < target.needsShards) {
        return {
          kind: 'sealed',
          site: target,
          label: `GATE SEALED \u00b7 ${state.shards}/${target.needsShards} SHARDS`,
          key: '',
        };
      }
      return { kind: 'scan', site: target, label: `SCAN ${target.name.toUpperCase()}`, key: 'SPACE' };
    }
    const surveyed = state.sites.find(
      (site) => site.visible && site.kind !== 'station' && site.scanned && distance(state.ship, site) <= siteScanRadius(site),
    );
    if (surveyed) return { kind: 'none', site: surveyed, label: 'SITE SURVEYED', key: '' };
    return { kind: 'none', site: null, label: 'APPROACH A SITE TO SCAN', key: '' };
  }

  function dock() {
    const halcyon = getSite('halcyon');
    if (!halcyon || distance(state.ship, halcyon) > siteDockRadius(halcyon)) {
      setMessage('Move inside Halcyon\u2019s dock ring to refuel.');
      cue('deny');
      return false;
    }
    if (state.dockCooldown > 0) return false;
    const changed = state.ship.fuel < SHIP.fuelMax || state.ship.hull < SHIP.hullMax;
    state.ship.fuel = SHIP.fuelMax;
    state.ship.hull = SHIP.hullMax;
    state.ship.invulnerable = Math.max(state.ship.invulnerable, 1.2);
    state.dockCooldown = DOCK.cooldown;
    state.ship.vx = 0;
    state.ship.vy = 0;
    addLog(
      'Halcyon',
      changed ? 'Dock clamps engage. Fuel and hull restored to full.' : 'Dock clamps engage. Tanks and seals already nominal.',
      'dock',
    );
    toast('DOCKED \u00b7 HALCYON', changed ? 'Fuel and hull restored to full.' : 'All systems nominal.', 'dock');
    cue('dock');
    state.flash = 0.55;
    return true;
  }

  function rescue() {
    const halcyon = getSite('halcyon');
    state.ship.x = halcyon.x + 74;
    state.ship.y = halcyon.y + 10;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.fuel = RESCUE.fuel;
    state.ship.invulnerable = 2;
    state.salvage = Math.max(0, state.salvage - RESCUE.salvageCost);
    state.rescueTimer = 0;
    addLog('Halcyon', 'A rescue tug hauls Kestrel back to the waystation. Fuel reserve restored.', 'dock');
    toast('RESCUE TOW', 'Out of fuel. Tugged to Halcyon with a reserve tank.', 'dock');
    cue('dock');
  }

  function updateShip(dt, control) {
    const ship = state.ship;
    if (control.left) ship.angle -= SHIP.turn * dt;
    if (control.right) ship.angle += SHIP.turn * dt;
    ship.thrusting = false;
    ship.braking = false;
    if (ship.fuel > 0.001 && control.thrust) {
      ship.thrusting = true;
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    }
    if (ship.fuel > 0.001 && control.brake) {
      ship.braking = true;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 1) {
        ship.vx -= (ship.vx / speed) * SHIP.retro * dt;
        ship.vy -= (ship.vy / speed) * SHIP.retro * dt;
      }
      ship.fuel = Math.max(0, ship.fuel - SHIP.retroBurn * dt);
    }
    const drag = 1 - SHIP.drag * dt;
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < BOUNDS.left) {
      ship.x = BOUNDS.left;
      ship.vx = Math.abs(ship.vx) * 0.35;
    } else if (ship.x > BOUNDS.right) {
      ship.x = BOUNDS.right;
      ship.vx = -Math.abs(ship.vx) * 0.35;
    }
    if (ship.y < BOUNDS.top) {
      ship.y = BOUNDS.top;
      ship.vy = Math.abs(ship.vy) * 0.35;
    } else if (ship.y > BOUNDS.bottom) {
      ship.y = BOUNDS.bottom;
      ship.vy = -Math.abs(ship.vy) * 0.35;
    }
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    state.trailTimer += dt;
    const moving = Math.hypot(ship.vx, ship.vy) > 18;
    if (moving && state.trailTimer > 0.035) {
      state.trailTimer = 0;
      ship.trail.push({ x: ship.x, y: ship.y, life: 1 });
      if (ship.trail.length > 46) ship.trail.shift();
    }
    for (const dot of ship.trail) dot.life -= dt * 1.45;
    ship.trail = ship.trail.filter((dot) => dot.life > 0);
  }

  function updateAsteroids(dt) {
    const ship = state.ship;
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rotation += rock.spin * dt;
      if (rock.x < 24) rock.x = 958;
      else if (rock.x > 958) rock.x = 24;
      if (rock.y < 96) rock.y = 682;
      else if (rock.y > 682) rock.y = 96;

      if (ship.invulnerable > 0 || state.won || state.lost) continue;
      const minDistance = rock.radius + SHIP_RADIUS;
      const dist = distance(rock, ship);
      if (dist >= minDistance) continue;
      const nx = dist > 0.001 ? (ship.x - rock.x) / dist : 1;
      const ny = dist > 0.001 ? (ship.y - rock.y) / dist : 0;
      ship.x = rock.x + nx * (minDistance + 1);
      ship.y = rock.y + ny * (minDistance + 1);
      const impact = Math.hypot(ship.vx - rock.vx, ship.vy - rock.vy);
      ship.vx = nx * Math.max(40, impact * 0.55);
      ship.vy = ny * Math.max(40, impact * 0.55);
      ship.hull = Math.max(0, ship.hull - SHIP.asteroidDamage);
      ship.invulnerable = SHIP.invulnerable;
      state.flash = 0.65;
      addLog('Kestrel', `Micrometeor strike. Hull -${SHIP.asteroidDamage}.`, 'bad');
      cue('hit');
      if (ship.hull <= 0) {
        state.lost = true;
        addLog('Kestrel', 'Hull integrity lost. The survey ship goes dark.', 'bad');
        toast('KESTREL ADRIFT', 'Hull integrity lost.', 'bad');
        cue('lost');
      }
    }
  }

  function updateScan(dt, control) {
    const target = nearestScannable();
    state.scanTargetId = target ? target.id : null;
    const ship = state.ship;
    let held = false;
    if (target && control.scan && ship.fuel > 0.01) {
      if (target.needsShards && state.shards < target.needsShards) {
        state.denyTimer -= dt;
        if (state.denyTimer <= 0) {
          state.denyTimer = 1.7;
          setMessage(`The Nadir Gate is sealed. Recover ${target.needsShards} star shards first.`);
          cue('deny');
        }
      } else {
        held = true;
        state.scanningId = target.id;
        target.progress = Math.min(1, target.progress + dt / (target.needsShards ? SCAN.gateTime : SCAN.time));
        ship.fuel = Math.max(0, ship.fuel - SCAN.fuel * dt);
        state.scanTick -= dt;
        if (state.scanTick <= 0) {
          state.scanTick = 0.3;
          cue('scan');
        }
        if (target.progress >= 1) completeSite(target);
      }
    }
    if (!held) {
      state.scanningId = null;
      for (const site of state.sites) {
        if (!site.scanned && site.progress > 0) site.progress = Math.max(0, site.progress - SCAN.decay * dt);
      }
    }
  }

  function step(dt, control) {
    if (state.won || state.lost) return;
    state.elapsed += dt;
    state.sol = Math.floor(state.elapsed / 20);
    updateShip(dt, control);
    updateAsteroids(dt);
    updateScan(dt, control);

    if (state.dockCooldown > 0) state.dockCooldown = Math.max(0, state.dockCooldown - dt);
    if (state.toastTimer > 0) {
      state.toastTimer = Math.max(0, state.toastTimer - dt);
      if (state.toastTimer === 0) state.toast = null;
    }
    if (state.messageTimer > 0) {
      state.messageTimer = Math.max(0, state.messageTimer - dt);
      if (state.messageTimer === 0) state.message = '';
    }
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.8);

    const halcyon = getSite('halcyon');
    const docked = halcyon && distance(state.ship, halcyon) <= siteDockRadius(halcyon);
    if (state.ship.fuel <= 0.01 && !docked) {
      state.rescueTimer += dt;
      if (state.rescueTimer >= RESCUE.after) rescue();
    } else {
      state.rescueTimer = 0;
    }
  }

  return {
    state,
    reset,
    step,
    dock,
    actionInfo,
    applyDiscovery,
    completeSite,
    siteAt,
    selectedSite,
    getSite,
    visibleSites,
    drainCues,
    cue,
    setMessage,
    addLog,
    toast,
    STEP,
  };
}
