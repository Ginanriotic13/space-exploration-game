// Tuning numbers and the fixed screen layout. The playfield is a fixed 1280 x 720 logical
// canvas scaled to the window, so every rule and every HUD rectangle is resolution independent.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  maxSpeed: 260,
  thrust: 196,
  retro: 118,
  turn: 3.15,
  drag: 0.34,
  fuelBurn: 3.4,
  retroBurn: 1.5,
  scanBurn: 1.0,
  fuelMax: 100,
  hullMax: 100,
  invulnerable: 1.35,
  asteroidDamage: 8,
  start: { x: 214, y: 386 },
};

export const SCAN = {
  time: 1.85,
  gateTime: 2.4,
  decay: 1.1,
  pad: 42,
  fuel: 1.0,
};

export const DOCK = { radius: 82, cooldown: 2.5 };

export const RESCUE = { after: 7.5, fuel: 32, salvageCost: 10 };

export const SALVAGE = {
  ember: 15,
  thalassa: 15,
  vesper: 25,
  khepri: 20,
  orpheus: 25,
  lodestar: 25,
  nadir: 40,
};

export const UI = {
  top: 92,
  log: { x: 996, y: 100, w: 272, h: 512 },
  card: { x: 20, y: 598, w: 338, h: 78 },
  action: { x: 742, y: 620, w: 228, h: 48 },
  bottom: 34,
  toast: { x: 380, y: 104, w: 520, h: 62 },
};

export const COLORS = {
  void: '#04060f',
  void2: '#080d1c',
  panel: 'rgba(7, 13, 26, 0.84)',
  panelSolid: '#0a1222',
  panelEdge: 'rgba(112, 168, 224, 0.26)',
  panelGlow: 'rgba(92, 190, 255, 0.10)',
  text: '#e4eefc',
  muted: '#8fa6c2',
  faint: '#5b718c',
  cyan: '#63e2f4',
  cyanDim: '#2d8fa6',
  gold: '#f7c96b',
  amber: '#ffad5c',
  green: '#74e6a8',
  red: '#ff6f7d',
  violet: '#a894ff',
  white: '#ffffff',
  fuel: '#59d7f0',
  fuelLow: '#ffad5c',
  hull: '#77e3a6',
  hullLow: '#ff6f7d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const MONO = '"Cascadia Mono", "Consolas", "SFMono-Regular", monospace';

/** Words used by the log and the UI, kept here so the fiction stays consistent. */
export const FICTION = {
  ship: 'KESTREL',
  shipLong: 'SURVEY SHIP KESTREL',
  sector: 'HOLLOW REACH / SECTOR 7',
  gate: 'NADIR GATE',
  shards: 'STAR SHARDS',
};
