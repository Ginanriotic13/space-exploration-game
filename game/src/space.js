// Drawing the Hollow Reach: the cached star field, planets, the gate, the Kestrel and every
// scan effect. Pure canvas painting; it reads the world state but never changes it.
import { COLORS, FIELD, FONT, MONO } from './config.js';
import { createRandom, hashString } from './random.js';
import { siteScanRadius } from './sites.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
}

function drawSpaced(ctx, text, x, y, spacing, align = 'center') {
  const widths = [];
  let total = 0;
  for (const character of text) {
    const width = ctx.measureText(character).width;
    widths.push(width);
    total += width;
  }
  total += spacing * Math.max(0, text.length - 1);
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const oldAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let index = 0; index < text.length; index += 1) {
    ctx.fillText(text[index], cursor, y);
    cursor += widths[index] + spacing;
  }
  ctx.textAlign = oldAlign;
}

function createSky(seed) {
  const canvas = document.createElement('canvas');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');
  const random = createRandom(seed ^ 0x9e3779b9);

  const base = ctx.createLinearGradient(0, 0, FIELD.width, FIELD.height);
  base.addColorStop(0, '#04060f');
  base.addColorStop(0.55, '#070b18');
  base.addColorStop(1, '#03050c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  const clouds = [
    { x: 250, y: 210, r: 520, color: '74, 62, 170', alpha: 0.2 },
    { x: 940, y: 560, r: 560, color: '30, 122, 142', alpha: 0.16 },
    { x: 720, y: 80, r: 430, color: '120, 76, 190', alpha: 0.11 },
    { x: 120, y: 640, r: 400, color: '52, 96, 150', alpha: 0.09 },
  ];
  for (const cloud of clouds) {
    const glow = ctx.createRadialGradient(cloud.x, cloud.y, 0, cloud.x, cloud.y, cloud.r);
    glow.addColorStop(0, `rgba(${cloud.color}, ${cloud.alpha})`);
    glow.addColorStop(0.55, `rgba(${cloud.color}, ${cloud.alpha * 0.35})`);
    glow.addColorStop(1, `rgba(${cloud.color}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(cloud.x - cloud.r, cloud.y - cloud.r, cloud.r * 2, cloud.r * 2);
  }

  // A faint diagonal band of older stars gives the sector a sense of depth.
  for (let index = 0; index < 90; index += 1) {
    const t = random();
    const x = 40 + t * 900 + (random() - 0.5) * 150;
    const y = 80 + t * 430 + (random() - 0.5) * 190;
    const alpha = 0.05 + random() * 0.12;
    ctx.fillStyle = `rgba(185, 205, 245, ${alpha})`;
    ctx.fillRect(x, y, 1, 1);
  }

  for (let index = 0; index < 300; index += 1) {
    const x = random() * FIELD.width;
    const y = random() * FIELD.height;
    const size = 0.4 + Math.pow(random(), 2.4) * 2.1;
    const alpha = 0.2 + random() * 0.72;
    const warm = random() > 0.86;
    const color = warm ? '255, 226, 183' : random() > 0.5 ? '205, 226, 255' : '235, 242, 255';
    ctx.fillStyle = `rgba(${color}, ${alpha})`;
    ctx.fillRect(x, y, size, size);
    if (size > 1.9) {
      const flare = ctx.createRadialGradient(x, y, 0, x, y, 7);
      flare.addColorStop(0, `rgba(${color}, 0.35)`);
      flare.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = flare;
      ctx.fillRect(x - 7, y - 7, 14, 14);
    }
  }

  ctx.strokeStyle = 'rgba(110, 156, 210, 0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= FIELD.width; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, FIELD.height);
    ctx.stroke();
  }
  for (let y = 0; y <= FIELD.height; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(FIELD.width, y + 0.5);
    ctx.stroke();
  }

  const vignette = ctx.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 240, FIELD.width / 2, FIELD.height / 2, 760);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  return canvas;
}

function surfaceDetails(site) {
  const random = createRandom(hashString(site.id) ^ 0x51ed270b);
  const spots = [];
  for (let index = 0; index < 9; index += 1) {
    spots.push({
      x: (random() - 0.5) * 1.35,
      y: (random() - 0.5) * 1.35,
      r: 0.06 + random() * 0.16,
      alpha: 0.08 + random() * 0.16,
    });
  }
  const craters = [];
  for (let index = 0; index < 7; index += 1) {
    craters.push({
      x: (random() - 0.5) * 1.3,
      y: (random() - 0.5) * 1.3,
      r: 0.06 + random() * 0.13,
    });
  }
  return { spots, craters, phase: random() * Math.PI * 2 };
}

function drawGlow(ctx, site, radius, alpha) {
  const glow = ctx.createRadialGradient(site.x, site.y, radius * 0.5, site.x, site.y, radius);
  glow.addColorStop(0, site.color);
  glow.addColorStop(0.35, `${site.color}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = glow;
  ctx.fillRect(site.x - radius, site.y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, site, detail, time) {
  const { x, y, radius: r } = site;
  if (site.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(244, 205, 150, 0.36)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.5, 0, Math.PI * 0.02, Math.PI * 0.98);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(238, 188, 128, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.02, r * 0.57, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
    ctx.restore();
  }

  drawGlow(ctx, site, r * 2.5, 0.16);
  const sphere = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.1, x, y, r * 1.15);
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.16, site.color);
  sphere.addColorStop(0.72, site.accent);
  sphere.addColorStop(1, site.dark);
  circle(ctx, x, y, r);
  ctx.fillStyle = sphere;
  ctx.fill();

  ctx.save();
  circle(ctx, x, y, r);
  ctx.clip();
  if (site.bands) {
    for (let index = 0; index < site.bands; index += 1) {
      const offset = ((index + 0.5) / site.bands - 0.5) * r * 1.65;
      const height = r * (0.06 + ((index * 37) % 11) * 0.006);
      ctx.globalAlpha = 0.1 + (index % 3) * 0.04;
      ctx.fillStyle = index % 2 === 0 ? site.accent : site.color;
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(time * 0.06 + index) * 2, y + offset, r * 1.25, height, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  for (const spot of detail.spots) {
    ctx.globalAlpha = spot.alpha;
    ctx.fillStyle = site.dark;
    circle(ctx, x + spot.x * r, y + spot.y * r, spot.r * r);
    ctx.fill();
  }
  if (site.kind === 'moon') {
    for (const crater of detail.craters) {
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#3b2f1e';
      circle(ctx, x + crater.x * r, y + crater.y * r, crater.r * r);
      ctx.fill();
      ctx.globalAlpha = 0.14;
      ctx.strokeStyle = '#f2e0b8';
      ctx.lineWidth = 1;
      circle(ctx, x + crater.x * r, y + crater.y * r, crater.r * r * 1.12);
      ctx.stroke();
    }
  }
  if (site.kind === 'planet' && site.id === 'thalassa') {
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#d7f1ff';
    ctx.lineWidth = 2;
    for (let index = 0; index < 4; index += 1) {
      ctx.beginPath();
      const offset = -r * 0.45 + index * r * 0.3;
      ctx.ellipse(x + Math.sin(time * 0.2 + index) * 3, y + offset, r * (0.55 + index * 0.08), r * 0.1, 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (site.kind === 'planet' && site.id === 'ember') {
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#ffd18a';
    ctx.lineWidth = 1.4;
    for (let index = 0; index < 3; index += 1) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7, y + r * (0.15 + index * 0.18));
      ctx.quadraticCurveTo(x - r * 0.1, y + r * (index * 0.2 - 0.2), x + r * 0.65, y + r * (0.1 + index * 0.14));
      ctx.stroke();
    }
  }
  const shade = ctx.createRadialGradient(x + r * 0.45, y + r * 0.5, r * 0.15, x, y, r * 1.2);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0.12)');
  shade.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = site.color;
  ctx.lineWidth = 1.4;
  circle(ctx, x, y, r + 0.5);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (site.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(252, 218, 166, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.5, 0, Math.PI * 1.02, Math.PI * 1.98);
    ctx.stroke();
    ctx.restore();
  }

  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#ffffff';
  circle(ctx, x - r * 0.34, y - r * 0.38, r * 0.09);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawStation(ctx, site, time) {
  const { x, y, radius: r } = site;
  drawGlow(ctx, site, r * 3.1, 0.2);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(166, 215, 245, 0.8)';
  ctx.lineWidth = 2;
  ctx.fillStyle = 'rgba(24, 54, 78, 0.92)';
  ctx.fillRect(-r * 0.9, -r * 0.34, r * 1.8, r * 0.68);
  ctx.fillRect(-r * 0.34, -r * 0.9, r * 0.68, r * 1.8);
  ctx.fillStyle = 'rgba(60, 140, 188, 0.6)';
  ctx.fillRect(-r * 1.75, -r * 0.42, r * 0.7, r * 0.84);
  ctx.fillRect(r * 1.05, -r * 0.42, r * 0.7, r * 0.84);
  ctx.strokeStyle = 'rgba(95, 180, 225, 0.55)';
  ctx.lineWidth = 1;
  for (let bar = -1; bar <= 1; bar += 1) {
    ctx.beginPath();
    ctx.moveTo(-r * 1.65, bar * r * 0.24);
    ctx.lineTo(-r * 1.05, bar * r * 0.24);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 1.05, bar * r * 0.24);
    ctx.lineTo(r * 1.65, bar * r * 0.24);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(12, 28, 42, 0.95)';
  circle(ctx, 0, 0, r * 0.52);
  ctx.fill();
  ctx.strokeStyle = '#a8dcff';
  ctx.lineWidth = 2;
  circle(ctx, 0, 0, r * 0.52);
  ctx.stroke();
  ctx.fillStyle = '#7fe6ff';
  circle(ctx, 0, 0, r * 0.17);
  ctx.fill();
  const blink = (Math.sin(time * 3.2) + 1) / 2;
  ctx.globalAlpha = 0.35 + blink * 0.55;
  ctx.fillStyle = '#ffdf9a';
  circle(ctx, 0, -r * 0.95, 2.3);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawDerelict(ctx, site, time) {
  const { x, y, radius: r } = site;
  drawGlow(ctx, site, r * 2.4, 0.12);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 0.1) * 0.08 + 0.3);
  ctx.fillStyle = 'rgba(38, 48, 62, 0.96)';
  ctx.strokeStyle = 'rgba(146, 168, 196, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-r * 1.2, -r * 0.25);
  ctx.lineTo(-r * 0.4, -r * 0.75);
  ctx.lineTo(r * 0.6, -r * 0.4);
  ctx.lineTo(r * 1.25, r * 0.05);
  ctx.lineTo(r * 0.3, r * 0.25);
  ctx.lineTo(r * 0.55, r * 0.8);
  ctx.lineTo(-r * 0.4, r * 0.5);
  ctx.lineTo(-r * 0.95, r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(76, 92, 112, 0.8)';
  ctx.fillRect(-r * 0.55, -r * 0.22, r * 0.75, r * 0.36);
  ctx.fillRect(r * 0.1, r * 0.1, r * 0.4, r * 0.22);
  const flicker = Math.sin(time * 7.1) > 0.3 ? 0.9 : 0.18;
  ctx.globalAlpha = flicker;
  ctx.fillStyle = '#ff7b7b';
  circle(ctx, r * 0.62, -r * 0.08, 1.8);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawPulsar(ctx, site, time) {
  const { x, y, radius: r } = site;
  const pulse = 0.62 + 0.38 * Math.sin(time * 3.4);
  drawGlow(ctx, site, r * 4.2, 0.22 + pulse * 0.14);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.24);
  for (let beam = 0; beam < 2; beam += 1) {
    ctx.rotate(Math.PI);
    const beamGradient = ctx.createLinearGradient(0, 0, r * 5, 0);
    beamGradient.addColorStop(0, `rgba(198, 216, 255, ${0.8 * pulse})`);
    beamGradient.addColorStop(0.35, `rgba(150, 172, 255, ${0.34 * pulse})`);
    beamGradient.addColorStop(1, 'rgba(120, 140, 255, 0)');
    ctx.fillStyle = beamGradient;
    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 0.1);
    ctx.lineTo(r * 5.2, -r * 0.5);
    ctx.lineTo(r * 5.2, r * 0.5);
    ctx.lineTo(r * 0.2, r * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#eef4ff';
  circle(ctx, 0, 0, r);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  circle(ctx, 0, 0, r * 0.45);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = 'rgba(196, 212, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 5]);
  circle(ctx, x, y, r + 12);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function drawGate(ctx, site, state, time) {
  const { x, y, radius: r } = site;
  const open = state.shards >= (site.needsShards ?? 3);
  const winning = state.won;
  drawGlow(ctx, site, r * (winning ? 4.4 : 3.1), winning ? 0.34 : 0.18);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.26 + Math.sin(time * 0.18) * 0.03);
  ctx.strokeStyle = open ? 'rgba(247, 201, 107, 0.95)' : 'rgba(157, 140, 255, 0.72)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.12, r * 0.82, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = open ? 'rgba(255, 235, 176, 0.68)' : 'rgba(120, 104, 210, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.84, r * 0.59, 0, 0, Math.PI * 2);
  ctx.stroke();
  const spin = time * (winning ? 0.9 : 0.35);
  ctx.strokeStyle = open ? 'rgba(255, 240, 190, 0.9)' : 'rgba(177, 164, 255, 0.7)';
  ctx.lineWidth = 2;
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.0, r * 0.73, 0, spin + index * 2.1, spin + index * 2.1 + 0.7);
    ctx.stroke();
  }
  for (let index = 0; index < 3; index += 1) {
    const angle = spin + index * ((Math.PI * 2) / 3) + 0.4;
    const sx = Math.cos(angle) * r * 1.0;
    const sy = Math.sin(angle) * r * 0.73;
    ctx.fillStyle = index < state.shards ? '#f7d488' : 'rgba(90, 82, 140, 0.8)';
    circle(ctx, sx, sy, 3.6);
    ctx.fill();
  }
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.75);
  if (winning) {
    core.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
    core.addColorStop(0.4, 'rgba(255, 226, 150, 0.7)');
    core.addColorStop(1, 'rgba(255, 190, 90, 0)');
  } else {
    core.addColorStop(0, open ? 'rgba(255, 236, 178, 0.55)' : 'rgba(121, 106, 216, 0.22)');
    core.addColorStop(1, 'rgba(70, 58, 150, 0)');
  }
  ctx.fillStyle = core;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  if (winning) {
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 4);
    ctx.strokeStyle = '#fff3c9';
    ctx.lineWidth = 1.2;
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2 + time * 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * r * 0.3, Math.sin(angle) * r * 0.3);
      ctx.lineTo(Math.cos(angle) * r * 2.2, Math.sin(angle) * r * 2.2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawAsteroids(ctx, state) {
  for (const rock of state.asteroids) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rotation);
    ctx.beginPath();
    const points = rock.shape.length;
    for (let index = 0; index < points; index += 1) {
      const angle = (index / points) * Math.PI * 2;
      const radius = rock.radius * rock.shape[index];
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const fill = ctx.createLinearGradient(-rock.radius, -rock.radius, rock.radius, rock.radius);
    fill.addColorStop(0, '#4a5266');
    fill.addColorStop(0.5, '#2a3040');
    fill.addColorStop(1, '#141824');
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(146, 164, 190, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(10, 13, 20, 0.55)';
    circle(ctx, -rock.radius * 0.16, -rock.radius * 0.2, rock.radius * 0.24);
    ctx.fill();
    ctx.restore();
  }
}

function drawTrail(ctx, ship) {
  for (let index = 0; index < ship.trail.length; index += 1) {
    const dot = ship.trail[index];
    const alpha = Math.max(0, dot.life) * 0.3;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = index % 3 === 0 ? '#9beaff' : '#4ec6e6';
    circle(ctx, dot.x, dot.y, 1.2 + dot.life * 2.3);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, ship, time) {
  drawTrail(ctx, ship);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.24, 1.24);
  if (ship.thrusting) {
    const flicker = 0.72 + 0.28 * Math.sin(time * 42 + ship.x * 0.1);
    const flame = ctx.createLinearGradient(-9, 0, -9 - 24 * flicker, 0);
    flame.addColorStop(0, 'rgba(255, 246, 210, 0.95)');
    flame.addColorStop(0.32, 'rgba(255, 174, 80, 0.85)');
    flame.addColorStop(0.7, 'rgba(90, 210, 255, 0.5)');
    flame.addColorStop(1, 'rgba(60, 150, 255, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-8, -4.2);
    ctx.lineTo(-9 - 25 * flicker, 0);
    ctx.lineTo(-8, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#63e2f4';
    circle(ctx, -14, 0, 6 + flicker * 3);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const hull = ctx.createLinearGradient(-12, -12, 16, 12);
  hull.addColorStop(0, '#f2f8ff');
  hull.addColorStop(0.45, '#bfd4ea');
  hull.addColorStop(1, '#7d9ab8');
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(3, -4.5);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-4.5, -3);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-4.5, 3);
  ctx.lineTo(-8, 11);
  ctx.lineTo(3, 4.5);
  ctx.closePath();
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = 'rgba(112, 212, 240, 0.9)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = '#1d3448';
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(1, -2.5);
  ctx.lineTo(1, 2.5);
  ctx.closePath();
  ctx.fill();
  const cockpit = ctx.createRadialGradient(5, 0, 0, 5, 0, 3.8);
  cockpit.addColorStop(0, '#b9f8ff');
  cockpit.addColorStop(1, '#2f8fb0');
  ctx.fillStyle = cockpit;
  ctx.beginPath();
  ctx.ellipse(5, 0, 3.4, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();
  const blink = Math.sin(time * 5.4) > 0;
  ctx.fillStyle = blink ? '#ff6f7d' : 'rgba(120, 40, 50, 0.5)';
  circle(ctx, -6, -9, 1.3);
  ctx.fill();
  ctx.fillStyle = blink ? 'rgba(120, 40, 50, 0.5)' : '#74e6a8';
  circle(ctx, -6, 9, 1.3);
  ctx.fill();
  if (ship.invulnerable > 0) {
    const pulse = 0.45 + 0.35 * Math.sin(time * 18);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#7fe6ff';
    ctx.lineWidth = 1.6;
    circle(ctx, 0, 0, 21);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawSelection(ctx, state, time) {
  const site = state.sites.find((entry) => entry.id === state.selectedId && entry.visible);
  if (!site) return;
  const ship = state.ship;
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = '#63e2f4';
  ctx.setLineDash([4, 7]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(site.x, site.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const radius = site.radius + 13;
  ctx.strokeStyle = 'rgba(99, 226, 244, 0.75)';
  ctx.lineWidth = 1.3;
  for (let index = 0; index < 4; index += 1) {
    const angle = (index / 4) * Math.PI * 2 + Math.PI / 4 + time * 0.12;
    ctx.beginPath();
    ctx.arc(site.x, site.y, radius, angle - 0.16, angle + 0.16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawScanEffects(ctx, state, time) {
  const ship = state.ship;
  for (const site of state.sites) {
    if (!site.visible || site.kind === 'station') continue;
    const ring = siteScanRadius(site);
    const isTarget = state.scanTargetId === site.id;
    if (isTarget && !site.scanned) {
      ctx.save();
      ctx.globalAlpha = 0.2 + 0.1 * Math.sin(time * 3);
      ctx.strokeStyle = '#63e2f4';
      ctx.setLineDash([5, 9]);
      ctx.lineDashOffset = -time * 18;
      ctx.lineWidth = 1;
      circle(ctx, site.x, site.y, ring);
      ctx.stroke();
      ctx.restore();
    }
    if (site.progress > 0 && !site.scanned) {
      ctx.save();
      ctx.strokeStyle = 'rgba(99, 226, 244, 0.22)';
      ctx.lineWidth = 8;
      ctx.globalAlpha = 0.45;
      circle(ctx, site.x, site.y, ring + 6);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#8ef0ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(site.x, site.y, ring + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * site.progress);
      ctx.stroke();
      ctx.setLineDash([3, 8]);
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = '#63e2f4';
      ctx.lineWidth = 1.2;
      circle(ctx, site.x, site.y, ring * (1 + 0.08 * Math.sin(time * 5)));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(7, 13, 26, 0.8)';
      const label = `SCANNING ${Math.round(site.progress * 100)}%`;
      ctx.font = `600 11px ${MONO}`;
      const width = ctx.measureText(label).width + 16;
      const bx = site.x - width / 2;
      const by = site.y - ring - 26;
      ctx.fillRect(bx, by, width, 19);
      ctx.strokeStyle = 'rgba(99, 226, 244, 0.45)';
      ctx.strokeRect(bx + 0.5, by + 0.5, width - 1, 18);
      ctx.fillStyle = '#bff6ff';
      ctx.textAlign = 'center';
      ctx.fillText(label, site.x, by + 13.5);
      ctx.restore();
    }
  }

  if (state.scanningId) {
    const site = state.sites.find((entry) => entry.id === state.scanningId);
    if (site) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#7fe6ff';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([2, 6]);
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(site.x, site.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
}

function drawLabels(ctx, state, time) {
  ctx.textAlign = 'center';
  for (const site of state.sites) {
    if (!site.visible) continue;
    const selected = state.selectedId === site.id;
    const hovered = state.hoverId === site.id;
    const y = site.y + site.radius + 18;
    ctx.font = `${selected || hovered ? 600 : 500} 10px ${MONO}`;
    if (selected) ctx.fillStyle = '#c9f7ff';
    else if (hovered) ctx.fillStyle = '#a9d8ea';
    else ctx.fillStyle = site.scanned ? 'rgba(126, 214, 168, 0.78)' : 'rgba(168, 190, 216, 0.66)';
    const name = site.name.toUpperCase();
    drawSpaced(ctx, name, site.x, y, 0.8);
    if (site.scanned && site.kind !== 'station') {
      ctx.fillStyle = '#74e6a8';
      circle(ctx, site.x - ctx.measureText(name).width / 2 - 8, y - 3.5, 2.4);
      ctx.fill();
    }
    if (site.needsShards && state.shards < site.needsShards) {
      ctx.font = `9px ${MONO}`;
      ctx.fillStyle = 'rgba(255, 173, 92, 0.75)';
      ctx.fillText(`SEALED ${state.shards}/${site.needsShards}`, site.x, y + 13);
    }
    if (hovered && !selected) {
      ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 4);
      ctx.strokeStyle = '#8fe9ff';
      ctx.lineWidth = 1;
      circle(ctx, site.x, site.y, site.radius + 8);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

export function createSpace(seed) {
  const sky = createSky(seed);
  const details = new Map();

  return {
    drawBackground(ctx) {
      ctx.drawImage(sky, 0, 0);
    },
    drawWorld(ctx, state, time) {
      for (const site of state.sites) {
        if (!details.has(site.id)) details.set(site.id, surfaceDetails(site));
      }
      drawAsteroids(ctx, state);
      for (const site of state.sites) {
        if (!site.visible) continue;
        const detail = details.get(site.id);
        if (site.kind === 'station') drawStation(ctx, site, time);
        else if (site.kind === 'derelict') drawDerelict(ctx, site, time);
        else if (site.kind === 'pulsar') drawPulsar(ctx, site, time);
        else if (site.kind === 'gate') drawGate(ctx, site, state, time);
        else drawPlanet(ctx, site, detail, time);
      }
      drawSelection(ctx, state, time);
      drawScanEffects(ctx, state, time);
      drawShip(ctx, state.ship, time);
      drawLabels(ctx, state, time);
    },
    drawVignette(ctx, alpha = 0.35) {
      ctx.fillStyle = `rgba(2, 4, 10, ${alpha})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    },
  };
}

export { clamp, drawSpaced, COLORS };
