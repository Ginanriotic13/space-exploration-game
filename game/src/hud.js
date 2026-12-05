// The interface: fuel and hull bars, shard progress, salvage, the discovery log, site dossier,
// action button, toasts, and the title, pause, victory and adrift screens. It reads world state
// and paints; it never mutates the run.
import { COLORS, FIELD, FICTION, FONT, MONO, UI } from './config.js';
import { SITE_BY_ID, siteScanRadius } from './sites.js';

function roundRect(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function panel(ctx, rect, options = {}) {
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, options.radius ?? 10);
  ctx.fillStyle = options.fill ?? COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = options.edge ?? COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (options.accent) {
    ctx.save();
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, options.radius ?? 10);
    ctx.clip();
    const gradient = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    gradient.addColorStop(0, options.accent);
    gradient.addColorStop(0.28, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  }
}

function text(ctx, value, x, y, size, color, align = 'left', weight = 400, family = FONT) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

function wrapText(ctx, value, maxWidth, maxLines = 4) {
  const words = String(value).split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || current === '') {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(`${last} \u2026`).width > maxWidth) {
      let trimmed = last;
      while (trimmed.length > 1 && ctx.measureText(`${trimmed}\u2026`).width > maxWidth) trimmed = trimmed.slice(0, -1);
      lines[maxLines - 1] = `${trimmed}\u2026`;
    }
  }
  return lines;
}

function spaced(ctx, value, x, y, spacing, align = 'center') {
  const widths = [];
  let total = 0;
  for (const character of value) {
    const width = ctx.measureText(character).width;
    widths.push(width);
    total += width;
  }
  total += spacing * Math.max(0, value.length - 1);
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const previous = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let index = 0; index < value.length; index += 1) {
    ctx.fillText(value[index], cursor, y);
    cursor += widths[index] + spacing;
  }
  ctx.textAlign = previous;
}

function bar(ctx, x, y, w, h, value, max, color, lowColor) {
  const ratio = Math.max(0, Math.min(1, value / max));
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(10, 18, 32, 0.9)';
  ctx.fill();
  if (ratio > 0) {
    roundRect(ctx, x + 1, y + 1, Math.max(2, (w - 2) * ratio), h - 2, (h - 2) / 2);
    const gradient = ctx.createLinearGradient(x, y, x + w, y);
    gradient.addColorStop(0, ratio < 0.28 ? lowColor : color);
    gradient.addColorStop(1, ratio < 0.28 ? '#ffd18a' : color);
    ctx.fillStyle = gradient;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(126, 170, 214, 0.22)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

function diamond(ctx, x, y, size, filled, color, dim) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * 0.72, y);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * 0.72, y);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = dim;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function drawTopBar(ctx, state) {
  const gradient = ctx.createLinearGradient(0, 0, 0, UI.top);
  gradient.addColorStop(0, 'rgba(6, 11, 22, 0.96)');
  gradient.addColorStop(1, 'rgba(6, 11, 22, 0.68)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, UI.top);
  ctx.strokeStyle = 'rgba(112, 168, 224, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, UI.top + 0.5);
  ctx.lineTo(FIELD.width, UI.top + 0.5);
  ctx.stroke();

  text(ctx, FICTION.ship, 24, 38, 25, COLORS.text, 'left', 700);
  ctx.font = `700 25px ${FONT}`;
  const titleWidth = ctx.measureText(FICTION.ship).width;
  text(ctx, 'SURVEY SHIP', 24 + titleWidth + 10, 26, 8, COLORS.cyan, 'left', 600, MONO);
  text(ctx, FICTION.sector, 24 + titleWidth + 10, 38, 8, COLORS.faint, 'left', 500, MONO);

  text(ctx, 'FUEL', 252, 25, 10, COLORS.muted, 'left', 600, MONO);
  text(ctx, `${Math.round(state.ship.fuel)}`, 412, 27, 13, state.ship.fuel < 25 ? COLORS.amber : COLORS.text, 'right', 700, MONO);
  bar(ctx, 252, 35, 160, 9, state.ship.fuel, 100, COLORS.fuel, COLORS.fuelLow);
  text(ctx, 'HULL', 452, 25, 10, COLORS.muted, 'left', 600, MONO);
  text(ctx, `${Math.round(state.ship.hull)}`, 596, 27, 13, state.ship.hull < 30 ? COLORS.red : COLORS.text, 'right', 700, MONO);
  bar(ctx, 452, 35, 144, 9, state.ship.hull, 100, COLORS.hull, COLORS.hullLow);

  const shardX = 720;
  text(ctx, FICTION.shards, shardX, 25, 10, COLORS.muted, 'left', 600, MONO);
  for (let index = 0; index < 3; index += 1) {
    diamond(ctx, shardX + 8 + index * 22, 43, 6.5, index < state.shards, COLORS.gold, 'rgba(150, 136, 96, 0.65)');
  }
  text(ctx, `${state.shards} / 3`, shardX + 82, 45, 13, COLORS.gold, 'left', 700, MONO);
  text(ctx, `${state.scanned}/${state.scanTotal} SITES`, 846, 45, 10, COLORS.muted, 'left', 500, MONO);

  text(ctx, 'SALVAGE', 1256, 25, 10, COLORS.muted, 'right', 600, MONO);
  text(ctx, `${state.salvage}`, 1256, 49, 24, COLORS.gold, 'right', 700, MONO);
  text(ctx, 'CR', 1256 - 0, 62, 8, COLORS.faint, 'right', 500, MONO);
}

function toneColor(tone) {
  if (tone === 'find') return COLORS.cyan;
  if (tone === 'bad') return COLORS.red;
  if (tone === 'win') return COLORS.gold;
  if (tone === 'dock') return COLORS.green;
  if (tone === 'hint') return COLORS.muted;
  return COLORS.violet;
}

function drawLog(ctx, state) {
  const rect = UI.log;
  panel(ctx, rect, { fill: 'rgba(7, 13, 26, 0.82)', accent: 'rgba(99, 226, 244, 0.16)' });
  text(ctx, 'DISCOVERY LOG', rect.x + 16, rect.y + 26, 10, COLORS.text, 'left', 700, MONO);
  ctx.font = `700 10px ${MONO}`;
  const headerWidth = ctx.measureText('DISCOVERY LOG').width;
  ctx.strokeStyle = 'rgba(99, 226, 244, 0.35)';
  ctx.beginPath();
  ctx.moveTo(rect.x + 22 + headerWidth, rect.y + 22);
  ctx.lineTo(rect.x + rect.w - 16, rect.y + 22);
  ctx.stroke();
  text(ctx, `${state.scanned}/${state.scanTotal}`, rect.x + rect.w - 16, rect.y + 26, 10, COLORS.cyan, 'right', 600, MONO);

  const entries = state.log.slice().reverse();
  let y = rect.y + 48;
  const bottom = rect.y + rect.h - 30;
  for (const entry of entries) {
    ctx.font = `400 11px ${MONO}`;
    const bodyLines = wrapText(ctx, entry.text, rect.w - 42, 3);
    const height = 14 + bodyLines.length * 13 + 10;
    if (y + height > bottom) break;
    const color = toneColor(entry.tone);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(rect.x + 16, y - 6.5, 2.5, 7);
    ctx.globalAlpha = 1;
    text(ctx, `SOL ${entry.sol}  \u00b7  ${entry.site.toUpperCase()}`, rect.x + 25, y, 9, color, 'left', 600, MONO);
    ctx.font = `400 11px ${MONO}`;
    ctx.fillStyle = entry.tone === 'bad' ? 'rgba(255, 186, 190, 0.9)' : 'rgba(202, 218, 236, 0.88)';
    ctx.textAlign = 'left';
    for (let index = 0; index < bodyLines.length; index += 1) {
      ctx.fillText(bodyLines[index], rect.x + 25, y + 15 + index * 13);
    }
    y += height;
    ctx.strokeStyle = 'rgba(112, 168, 224, 0.1)';
    ctx.beginPath();
    ctx.moveTo(rect.x + 16, y - 5);
    ctx.lineTo(rect.x + rect.w - 16, y - 5);
    ctx.stroke();
  }
  text(ctx, 'SITES CHARTED', rect.x + 16, rect.y + rect.h - 12, 8, COLORS.faint, 'left', 500, MONO);
  text(ctx, `${state.scanned} / ${state.scanTotal}`, rect.x + rect.w - 16, rect.y + rect.h - 12, 9, COLORS.cyan, 'right', 600, MONO);
}

function siteStatus(site, state) {
  if (site.scanned) return { label: 'SURVEYED', color: COLORS.green };
  if (site.needsShards && state.shards < site.needsShards) return { label: `SEALED ${state.shards}/${site.needsShards}`, color: COLORS.amber };
  if (site.hidden && !site.visible) return { label: 'UNKNOWN', color: COLORS.faint };
  return { label: 'SIGNAL', color: COLORS.cyan };
}

function drawCard(ctx, state) {
  const rect = UI.card;
  const site = state.sites.find((entry) => entry.id === state.selectedId && entry.visible) ?? null;
  panel(ctx, rect, { fill: 'rgba(7, 13, 26, 0.8)' });
  if (!site) {
    text(ctx, 'NO TARGET', rect.x + 16, rect.y + 26, 10, COLORS.muted, 'left', 600, MONO);
    text(ctx, 'Click a world to open its survey file.', rect.x + 16, rect.y + 48, 12, COLORS.text, 'left', 400);
    return;
  }
  const status = siteStatus(site, state);
  text(ctx, site.name, rect.x + 16, rect.y + 28, 17, COLORS.text, 'left', 700);
  text(ctx, site.kindLabel, rect.x + 16, rect.y + 46, 8, COLORS.muted, 'left', 600, MONO);
  const dist = Math.round(Math.hypot(site.x - state.ship.x, site.y - state.ship.y));
  text(ctx, `DIST ${dist}`, rect.x + rect.w - 16, rect.y + 26, 10, COLORS.faint, 'right', 500, MONO);
  const pillW = 70;
  roundRect(ctx, rect.x + rect.w - 16 - pillW, rect.y + 34, pillW, 16, 8);
  ctx.fillStyle = 'rgba(12, 22, 38, 0.9)';
  ctx.fill();
  ctx.strokeStyle = status.color;
  ctx.globalAlpha = 0.55;
  ctx.stroke();
  ctx.globalAlpha = 1;
  text(ctx, status.label, rect.x + rect.w - 16 - pillW / 2, rect.y + 45, 8, status.color, 'center', 700, MONO);
  ctx.font = `400 11px ${FONT}`;
  ctx.fillStyle = 'rgba(190, 208, 228, 0.8)';
  ctx.textAlign = 'left';
  const lines = wrapText(ctx, site.blurb, rect.w - 32, 2);
  for (let index = 0; index < lines.length; index += 1) ctx.fillText(lines[index], rect.x + 16, rect.y + 63 + index * 13);
}

function drawAction(ctx, state, action) {
  const rect = UI.action;
  const scanning = state.scanningId ? state.sites.find((site) => site.id === state.scanningId) : null;
  const isScan = action.kind === 'scan' || scanning;
  const isDock = action.kind === 'dock';
  const isSealed = action.kind === 'sealed';
  const edge = isScan ? COLORS.cyan : isDock ? COLORS.gold : isSealed ? COLORS.amber : 'rgba(112, 168, 224, 0.3)';
  const fill = isScan
    ? 'rgba(18, 62, 82, 0.88)'
    : isDock
      ? 'rgba(68, 49, 18, 0.88)'
      : 'rgba(10, 18, 32, 0.82)';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = isScan || isDock ? 1.6 : 1;
  ctx.stroke();

  if (scanning && scanning.progress > 0) {
    ctx.save();
    roundRect(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 8);
    ctx.clip();
    ctx.fillStyle = 'rgba(99, 226, 244, 0.18)';
    ctx.fillRect(rect.x, rect.y, (rect.w) * scanning.progress, rect.h);
    ctx.restore();
  }

  let label = action.label;
  if (scanning && scanning.progress > 0) label = `SCANNING ${scanning.name.toUpperCase()} ${Math.round(scanning.progress * 100)}%`;
  else if (state.message && action.kind === 'none') label = state.message;
  const color = isScan || scanning ? '#c9f7ff' : isDock ? '#ffe0a4' : isSealed ? '#ffd7a0' : COLORS.muted;
  text(ctx, label, rect.x + (action.key ? 18 : rect.w / 2), rect.y + 29, 12, color, action.key ? 'left' : 'center', 700, MONO);
  if (action.key) {
    const keyW = action.key.length > 1 ? 58 : 34;
    roundRect(ctx, rect.x + rect.w - keyW - 12, rect.y + 11, keyW, 26, 6);
    ctx.fillStyle = 'rgba(4, 10, 20, 0.7)';
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, action.key, rect.x + rect.w - keyW / 2 - 12, rect.y + 29, 10, color, 'center', 700, MONO);
  }
}

function drawToast(ctx, state) {
  if (!state.toast || state.toastTimer <= 0) return;
  const rect = UI.toast;
  const fadeIn = Math.min(1, (6.2 - state.toastTimer) / 0.35);
  const fadeOut = Math.min(1, state.toastTimer / 0.7);
  const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));
  const color = state.toast.kind === 'win' ? COLORS.gold : state.toast.kind === 'bad' ? COLORS.red : state.toast.kind === 'dock' ? COLORS.green : COLORS.cyan;
  ctx.save();
  ctx.globalAlpha = alpha;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
  ctx.fillStyle = 'rgba(6, 12, 24, 0.94)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha * 0.7;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(rect.x, rect.y + 10, 3, rect.h - 20);
  text(ctx, state.toast.title, rect.x + 18, rect.y + 24, 11, color, 'left', 700, MONO);
  ctx.font = `400 12px ${FONT}`;
  ctx.fillStyle = 'rgba(220, 234, 250, 0.92)';
  const lines = wrapText(ctx, state.toast.text, rect.w - 36, 2);
  for (let index = 0; index < lines.length; index += 1) {
    ctx.fillText(lines[index], rect.x + 18, rect.y + 41 + index * 14);
  }
  ctx.restore();
}

function drawHintBar(ctx, state, input) {
  const y = FIELD.height - UI.bottom;
  ctx.fillStyle = 'rgba(5, 10, 20, 0.9)';
  ctx.fillRect(0, y, FIELD.width, UI.bottom);
  ctx.strokeStyle = 'rgba(112, 168, 224, 0.15)';
  ctx.beginPath();
  ctx.moveTo(0, y + 0.5);
  ctx.lineTo(FIELD.width, y + 0.5);
  ctx.stroke();
  text(ctx, 'W/S THRUST \u00b7 A/D TURN \u00b7 SPACE SCAN \u00b7 E DOCK \u00b7 P PAUSE \u00b7 M SOUND', 20, y + 22, 9, COLORS.faint, 'left', 500, MONO);
  const sound = input && input.muted ? 'SOUND OFF' : 'SOUND ON';
  text(ctx, `${sound}  \u00b7  ?seed`, FIELD.width - 20, y + 22, 9, COLORS.faint, 'right', 500, MONO);
}

export function drawHud(ctx, state, time, action, input) {
  drawCard(ctx, state);
  drawAction(ctx, state, action);
  drawLog(ctx, state);
  drawTopBar(ctx, state);
  drawToast(ctx, state);
  drawHintBar(ctx, state, input);
}

export function drawTitle(ctx, state, time) {
  const veil = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  veil.addColorStop(0, 'rgba(3, 6, 14, 0.62)');
  veil.addColorStop(0.45, 'rgba(3, 6, 14, 0.72)');
  veil.addColorStop(1, 'rgba(3, 6, 14, 0.9)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `600 10px ${MONO}`;
  ctx.fillStyle = COLORS.cyan;
  spaced(ctx, 'A SURVEY OF THE HOLLOW REACH', FIELD.width / 2, 204, 2.6);

  ctx.font = `800 78px ${FONT}`;
  ctx.fillStyle = 'rgba(99, 226, 244, 0.18)';
  spaced(ctx, 'KESTREL', FIELD.width / 2 + 2, 284, 12);
  const titleGradient = ctx.createLinearGradient(0, 226, 0, 296);
  titleGradient.addColorStop(0, '#ffffff');
  titleGradient.addColorStop(0.55, '#cdefff');
  titleGradient.addColorStop(1, '#7fb6d2');
  ctx.fillStyle = titleGradient;
  spaced(ctx, 'KESTREL', FIELD.width / 2, 282, 12);

  ctx.font = `600 19px ${MONO}`;
  ctx.fillStyle = COLORS.gold;
  spaced(ctx, 'T H E   N A D I R   G A T E', FIELD.width / 2, 322, 3.2);

  ctx.strokeStyle = 'rgba(99, 226, 244, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(FIELD.width / 2 - 250, 344);
  ctx.lineTo(FIELD.width / 2 - 26, 344);
  ctx.moveTo(FIELD.width / 2 + 26, 344);
  ctx.lineTo(FIELD.width / 2 + 250, 344);
  ctx.stroke();
  diamond(ctx, FIELD.width / 2, 344, 5, true, COLORS.cyan, COLORS.cyan);

  ctx.font = `400 15px ${FONT}`;
  ctx.fillStyle = 'rgba(216, 231, 247, 0.9)';
  const premise = [
    'Three star shards are missing from an ancient gate. Pilot the survey ship Kestrel across the Hollow Reach,',
    'scan its worlds for fuel, repairs and relics, and open the way before the dark catches up.',
  ];
  for (let index = 0; index < premise.length; index += 1) ctx.fillText(premise[index], FIELD.width / 2, 386 + index * 22);

  const chipY = 448;
  const chips = [
    { label: '3', sub: 'STAR SHARDS' },
    { label: '7', sub: 'SITES TO CHART' },
    { label: '1', sub: 'ANCIENT GATE' },
  ];
  for (let index = 0; index < chips.length; index += 1) {
    const x = FIELD.width / 2 + (index - 1) * 172;
    roundRect(ctx, x - 74, chipY, 148, 46, 8);
    ctx.fillStyle = 'rgba(8, 16, 30, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(112, 168, 224, 0.26)';
    ctx.stroke();
    text(ctx, chips[index].label, x - 52, chipY + 31, 24, COLORS.gold, 'center', 700, MONO);
    text(ctx, chips[index].sub, x + 20, chipY + 28, 8, COLORS.muted, 'center', 600, MONO);
  }

  const controls = [
    ['W / S', 'THRUST / BRAKE'],
    ['A / D', 'TURN'],
    ['SPACE', 'SCAN'],
    ['E', 'DOCK'],
    ['P', 'PAUSE'],
  ];
  for (let index = 0; index < controls.length; index += 1) {
    const x = FIELD.width / 2 + (index - 2) * 138;
    roundRect(ctx, x - 56, 518, 112, 30, 6);
    ctx.fillStyle = 'rgba(6, 12, 24, 0.7)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(112, 168, 224, 0.2)';
    ctx.stroke();
    text(ctx, controls[index][0], x, 531, 9, COLORS.cyan, 'center', 700, MONO);
    text(ctx, controls[index][1], x, 543, 7, COLORS.faint, 'center', 500, MONO);
  }

  const blink = 0.55 + 0.45 * Math.sin(time * 3.4);
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS SPACE OR CLICK TO LAUNCH', FIELD.width / 2, 600, 15, COLORS.gold, 'center', 700, MONO);
  ctx.globalAlpha = 1;
  text(ctx, 'Mouse: hover a site for its dossier, click to select, click SCAN to hold a scan.', FIELD.width / 2, 626, 10, COLORS.muted, 'center', 400, MONO);
  text(ctx, 'AN ORIGINAL OFFLINE GAME  \u00b7  DESKTOP CHROME  \u00b7  NO NETWORK', FIELD.width / 2, 664, 8, COLORS.faint, 'center', 500, MONO);
  ctx.restore();
}

export function drawPause(ctx, state, time) {
  ctx.fillStyle = 'rgba(2, 5, 12, 0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const rect = { x: FIELD.width / 2 - 270, y: 178, w: 540, h: 340 };
  panel(ctx, rect, { fill: 'rgba(7, 13, 26, 0.96)', accent: 'rgba(99, 226, 244, 0.14)' });
  text(ctx, 'PAUSED', FIELD.width / 2, rect.y + 66, 34, COLORS.text, 'center', 800);
  text(ctx, 'THE HOLLOW REACH WAITS', FIELD.width / 2, rect.y + 92, 9, COLORS.cyan, 'center', 600, MONO);
  ctx.strokeStyle = 'rgba(112, 168, 224, 0.2)';
  ctx.beginPath();
  ctx.moveTo(rect.x + 40, rect.y + 112);
  ctx.lineTo(rect.x + rect.w - 40, rect.y + 112);
  ctx.stroke();
  const rows = [
    ['W / S', 'thrust and retro-brake'],
    ['A / D', 'turn the Kestrel'],
    ['SPACE', 'hold to scan a site'],
    ['E', 'dock, refuel and repair'],
    ['M', 'toggle sound'],
  ];
  for (let index = 0; index < rows.length; index += 1) {
    text(ctx, rows[index][0], rect.x + 90, rect.y + 148 + index * 28, 11, COLORS.cyan, 'left', 700, MONO);
    text(ctx, rows[index][1], rect.x + 186, rect.y + 148 + index * 28, 12, COLORS.text, 'left', 400);
  }
  text(ctx, `SHARDS ${state.shards}/3  \u00b7  SALVAGE ${state.salvage}  \u00b7  SITES ${state.scanned}/${state.scanTotal}`, FIELD.width / 2, rect.y + 308, 10, COLORS.gold, 'center', 600, MONO);
  text(ctx, 'P / ESC RESUME   \u00b7   R RESTART', FIELD.width / 2, rect.y + 332, 11, COLORS.muted, 'center', 600, MONO);
}

export function drawWin(ctx, state, time) {
  const veil = ctx.createRadialGradient(FIELD.width / 2, 330, 60, FIELD.width / 2, 360, 720);
  veil.addColorStop(0, 'rgba(30, 24, 8, 0.72)');
  veil.addColorStop(0.55, 'rgba(5, 8, 18, 0.88)');
  veil.addColorStop(1, 'rgba(2, 4, 10, 0.96)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const rect = { x: FIELD.width / 2 - 330, y: 148, w: 660, h: 438 };
  panel(ctx, rect, { fill: 'rgba(9, 13, 24, 0.94)', accent: 'rgba(247, 201, 107, 0.16)' });
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `700 12px ${MONO}`;
  ctx.fillStyle = COLORS.gold;
  spaced(ctx, 'MISSION COMPLETE', FIELD.width / 2, rect.y + 52, 4);
  ctx.font = `800 42px ${FONT}`;
  const title = ctx.createLinearGradient(0, rect.y + 68, 0, rect.y + 118);
  title.addColorStop(0, '#fff8dc');
  title.addColorStop(1, '#e8b95c');
  ctx.fillStyle = title;
  spaced(ctx, 'THE NADIR GATE OPENS', FIELD.width / 2, rect.y + 112, 3.4);
  ctx.font = `400 13px ${FONT}`;
  ctx.fillStyle = 'rgba(216, 231, 247, 0.86)';
  ctx.fillText('The three shards seat in the ancient ring. A corridor of light unfolds beyond the Hollow Reach.', FIELD.width / 2, rect.y + 146);
  const stats = [
    ['SITES CHARTED', `${state.scanned} / ${state.scanTotal}`],
    ['STAR SHARDS', `${state.shards} / 3`],
    ['SALVAGE', `${state.salvage}`],
    ['SOLS ELAPSED', `${Math.max(1, state.sol)}`],
    ['FUEL LEFT', `${Math.round(state.ship.fuel)}`],
    ['HULL', `${Math.round(state.ship.hull)}`],
  ];
  for (let index = 0; index < stats.length; index += 1) {
    const column = index % 3;
    const row = Math.floor(index / 3);
    const x = rect.x + 110 + column * 220;
    const y = rect.y + 210 + row * 74;
    roundRect(ctx, x - 90, y - 34, 180, 58, 8);
    ctx.fillStyle = 'rgba(16, 24, 40, 0.7)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 201, 107, 0.18)';
    ctx.stroke();
    text(ctx, stats[index][1], x, y - 2, 24, COLORS.gold, 'center', 700, MONO);
    text(ctx, stats[index][0], x, y + 16, 8, COLORS.muted, 'center', 600, MONO);
  }
  ctx.strokeStyle = 'rgba(247, 201, 107, 0.26)';
  ctx.beginPath();
  ctx.moveTo(rect.x + 60, rect.y + 362);
  ctx.lineTo(rect.x + rect.w - 60, rect.y + 362);
  ctx.stroke();
  const blink = 0.6 + 0.4 * Math.sin(time * 3.2);
  ctx.globalAlpha = blink;
  text(ctx, 'R OR CLICK TO FLY AGAIN', FIELD.width / 2, rect.y + 396, 13, COLORS.gold, 'center', 700, MONO);
  ctx.globalAlpha = 1;
  text(ctx, 'KESTREL SURVEY GUILD  \u00b7  HOLLOW REACH', FIELD.width / 2, rect.y + 424, 8, COLORS.faint, 'center', 500, MONO);
  ctx.restore();
}

export function drawLost(ctx, state, time) {
  ctx.fillStyle = 'rgba(8, 3, 6, 0.8)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const rect = { x: FIELD.width / 2 - 260, y: 202, w: 520, h: 316 };
  panel(ctx, rect, { fill: 'rgba(14, 8, 14, 0.95)', accent: 'rgba(255, 111, 125, 0.16)' });
  text(ctx, 'KESTREL ADRIFT', FIELD.width / 2, rect.y + 64, 38, COLORS.red, 'center', 800);
  text(ctx, 'THE SURVEY GOES DARK', FIELD.width / 2, rect.y + 90, 9, 'rgba(255, 170, 178, 0.8)', 'center', 600, MONO);
  text(ctx, 'Hull integrity lost in the Hollow Reach.', FIELD.width / 2, rect.y + 134, 14, COLORS.text, 'center', 400);
  text(ctx, `SHARDS ${state.shards}/3  \u00b7  SALVAGE ${state.salvage}  \u00b7  SITES ${state.scanned}/${state.scanTotal}`, FIELD.width / 2, rect.y + 178, 10, COLORS.muted, 'center', 600, MONO);
  text(ctx, 'Fly wide of the drifting rocks, or repair at Halcyon before the hull gives out.', FIELD.width / 2, rect.y + 216, 11, COLORS.muted, 'center', 400);
  const blink = 0.6 + 0.4 * Math.sin(time * 3.2);
  ctx.globalAlpha = blink;
  text(ctx, 'R OR CLICK TO RELAUNCH', FIELD.width / 2, rect.y + 268, 13, COLORS.red, 'center', 700, MONO);
  ctx.globalAlpha = 1;
}

