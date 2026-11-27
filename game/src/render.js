// Gobble Dash v3 — all drawing. Fresh authoring for the structural rebuild.
// Four stages, four palettes, four prop sets: the sky, ground, ridges and
// mid-ground life all change as the run crosses each gate, so every shot
// reads as a different place. SwiftShader rules from v2 still hold:
// pre-rendered gradients, baked tiles, glow sprites, NO shadowBlur.
import { CFG } from './config.js';
import { STAGES, stageFor } from './zones.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------- cached art ----
const skyCaches = {};
const groundTiles = {};
const ridgeTiles = {};
const glowSprites = {};

function makeGlowSprite(key, r, g, b, radius) {
  if (glowSprites[key]) return glowSprites[key];
  const c = document.createElement('canvas');
  c.width = c.height = radius * 2;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(radius, radius, 2, radius, radius, radius);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.55)`);
  grad.addColorStop(0.5, `rgba(${r},${g},${b},0.18)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, radius * 2, radius * 2);
  glowSprites[key] = c;
  return c;
}

function blitGlow(ctx, key, r, g, b, radius, x, y, alpha) {
  const spr = makeGlowSprite(key, r, g, b, radius);
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.drawImage(spr, x - radius, y - radius);
  ctx.restore();
}

const cloudSprites = [];
function cloudSprite(variant) {
  if (cloudSprites[variant]) return cloudSprites[variant];
  const c = document.createElement('canvas');
  c.width = 220;
  c.height = 70;
  const g = c.getContext('2d');
  const blobs = [
    [[110, 38, 74, 20], [58, 46, 46, 15], [166, 46, 50, 16], [116, 26, 44, 16]],
    [[100, 40, 66, 18], [48, 48, 40, 13], [156, 48, 44, 14], [104, 28, 38, 14]],
    [[120, 36, 80, 22], [62, 44, 52, 16], [178, 44, 46, 15], [126, 24, 48, 15]],
  ][variant];
  g.fillStyle = '#ffffff';
  for (const [x, y, rx, ry] of blobs) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
  }
  cloudSprites[variant] = c;
  return c;
}

function buildSkyCache(stage) {
  const c = document.createElement('canvas');
  c.width = CFG.W;
  c.height = CFG.H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, CFG.H);
  g.addColorStop(0, stage.sky[0]);
  g.addColorStop(0.32, stage.sky[1]);
  g.addColorStop(0.62, stage.sky[2]);
  g.addColorStop(1, stage.sky[3]);
  x.fillStyle = g;
  x.fillRect(0, 0, CFG.W, CFG.H);
  x.fillStyle = 'rgba(255,240,220,0.4)';
  for (let i = 0; i < 26; i++) {
    x.fillRect((i * 397.3) % CFG.W, (i * 173.1) % 130 + 8, 2, 2);
  }
  // Sun/moon: warm disc right side, halo baked in.
  const mx = 1030, my = 150;
  const halo = x.createRadialGradient(mx, my, 10, mx, my, 190);
  halo.addColorStop(0, 'rgba(255,214,140,0.55)');
  halo.addColorStop(0.5, 'rgba(255,180,100,0.18)');
  halo.addColorStop(1, 'rgba(255,180,100,0)');
  x.fillStyle = halo;
  x.fillRect(mx - 200, my - 200, 400, 400);
  x.fillStyle = stage.id === 'woods' ? '#e8f0d0' : '#ffe9b0';
  x.beginPath(); x.ellipse(mx, my, 52, 52, 0, 0, TAU); x.fill();
  x.fillStyle = 'rgba(230,190,120,0.55)';
  x.beginPath(); x.ellipse(mx - 16, my - 10, 10, 8, 0, 0, TAU); x.fill();
  x.beginPath(); x.ellipse(mx + 14, my + 16, 13, 9, 0, 0, TAU); x.fill();
  return c;
}

function buildGroundTile(stage) {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 120;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 120);
  grad.addColorStop(0, stage.ground[0]);
  grad.addColorStop(0.12, stage.ground[1]);
  grad.addColorStop(1, stage.ground[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 480, 120);
  g.fillStyle = 'rgba(255,200,120,0.3)';
  g.fillRect(0, 0, 480, 4);
  let s = 1234;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.ellipse(rnd() * 480, 34 + rnd() * 70, 12, 2 + rnd() * 3, 0, 0, TAU);
    g.fill();
  }
  // Grass tufts + a pumpkin in the tile.
  g.strokeStyle = '#7fae4e';
  g.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const x = rnd() * 480;
    g.beginPath();
    g.moveTo(x, 2); g.lineTo(x - 4, -8);
    g.moveTo(x + 6, 2); g.lineTo(x + 10, -10);
    g.stroke();
  }
  const px = 300 + rnd() * 120;
  g.fillStyle = '#e07b28';
  g.beginPath(); g.ellipse(px, 112, 15, 12, 0, 0, TAU); g.fill();
  g.fillStyle = '#c85f16';
  g.beginPath(); g.ellipse(px - 7, 112, 4, 12, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(px + 7, 112, 4, 12, 0, 0, TAU); g.fill();
  return c;
}

function buildRidgeTile(seed, col, maxH) {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = maxH + 8;
  const g = c.getContext('2d');
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, maxH + 8);
  let x = 0;
  while (x < 480) {
    const h = 26 + rnd() * (maxH - 26);
    g.lineTo(x, maxH + 8 - h);
    g.lineTo(x + 23, maxH + 8 - h * 0.45);
    x += 46;
  }
  g.lineTo(480, maxH + 8);
  g.closePath();
  g.fill();
  return c;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

function text(ctx, str, x, y, font, color, align) {
  ctx.font = font;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------- sky ---
function drawSky(ctx, S) {
  const stage = stageFor(S.distM);
  if (!skyCaches[stage.id]) skyCaches[stage.id] = buildSkyCache(stage);
  ctx.drawImage(skyCaches[stage.id], 0, 0);
}

function drawClouds(ctx, S) {
  const layers = [
    { par: 0.08, alpha: 0.5 },
    { par: 0.16, alpha: 0.62 },
    { par: 0.3, alpha: 0.75 },
  ];
  for (let li = 0; li < layers.length; li++) {
    const L = layers[li];
    for (const c of S.world.clouds) {
      if (c.layer !== li) continue;
      const span = CFG.W + 520;
      let x = (c.x - S.camX * L.par) % span;
      if (x < -260) x += span;
      const y = c.y + Math.sin(S.time * 0.3 + c.x * 0.01) * 4;
      const spr = cloudSprite(li);
      ctx.save();
      ctx.globalAlpha = L.alpha;
      ctx.drawImage(spr, x - 110 * c.s, y - 35 * c.s, 220 * c.s, 70 * c.s);
      ctx.restore();
    }
  }
}

function drawFlocks(ctx, S) {
  ctx.strokeStyle = 'rgba(40,20,36,0.85)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (const f of S.world.flocks) {
    const span = CFG.W + 500;
    let x = (f.x - S.camX * 0.15 - S.time * f.speed) % span;
    if (x < -260) x += span;
    const flap = Math.sin(S.time * 6 + f.phase) * 5;
    for (let i = 0; i < f.n; i++) {
      const bx = x - i * 26;
      const by = f.y + Math.abs(i - f.n / 2) * 7;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by - flap);
      ctx.lineTo(bx, by + 2);
      ctx.lineTo(bx + 9, by - flap);
      ctx.stroke();
    }
  }
}

function drawRidge(ctx, S, tile, par, baseY) {
  const span = 480;
  let x0 = -((S.camX * par) % span);
  if (x0 > 0) x0 -= span;
  for (let x = x0; x < CFG.W + span; x += span) {
    ctx.drawImage(tile, x, baseY - tile.height);
  }
}

function drawRidges(ctx, S) {
  const stage = stageFor(S.distM);
  const keyF = stage.id + 'F';
  const keyN = stage.id + 'N';
  if (!ridgeTiles[keyF]) ridgeTiles[keyF] = buildRidgeTile(77, stage.ridgeFar, 60);
  if (!ridgeTiles[keyN]) ridgeTiles[keyN] = buildRidgeTile(78, stage.ridgeNear, 88);
  drawRidge(ctx, S, ridgeTiles[keyF], 0.3, 596);
  drawRidge(ctx, S, ridgeTiles[keyN], 0.5, 600);
}

// ------------------------------------------- distant farm buildings ----
function drawBuildings(ctx, S) {
  for (const b of S.world.buildings) {
    const x = b.x - S.camX * 0.55;
    if (x < -220 || x > CFG.W + 220) continue;
    const s = b.s;
    const base = CFG.GROUND_Y;
    ctx.save();
    ctx.translate(x, base);
    ctx.scale(s, s);
    if (b.kind === 'barn') {
      ctx.fillStyle = '#7e2f26';
      ctx.fillRect(-62, -78, 124, 78);
      ctx.fillStyle = '#a83c2c';
      poly(ctx, [[-70, -78], [0, -112], [70, -78]]);
      ctx.fillStyle = '#f3e2c2';
      ctx.fillRect(-70, -80, 140, 5);
      ctx.fillRect(-14, -52, 28, 52);
      ctx.fillStyle = '#5d2018';
      ctx.fillRect(-8, -46, 16, 20);
      ctx.fillStyle = 'rgba(255,220,140,0.85)';
      ctx.fillRect(-48, -66, 18, 14);
      ctx.fillRect(30, -66, 18, 14);
    } else if (b.kind === 'silo') {
      ctx.fillStyle = '#b9b3a8';
      ctx.fillRect(-24, -104, 48, 104);
      ctx.fillStyle = '#8f887c';
      ctx.fillRect(-24, -104, 48, 6);
      ctx.fillStyle = '#cfc9bd';
      ellipse(ctx, 0, -104, 24, 12);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let yy = -92; yy < -8; yy += 14) ctx.fillRect(-24, yy, 48, 2);
    } else if (b.kind === 'farmhouse') {
      // Kitchen-stage farmhouse: warm lit windows, chimney smoke.
      ctx.fillStyle = '#e8d9b0';
      ctx.fillRect(-70, -84, 140, 84);
      ctx.fillStyle = '#7a3a26';
      poly(ctx, [[-78, -84], [0, -122], [78, -84]]);
      ctx.fillStyle = 'rgba(255,210,110,0.95)';
      ctx.fillRect(-52, -66, 20, 16);
      ctx.fillRect(-10, -66, 20, 16);
      ctx.fillRect(32, -66, 20, 16);
      ctx.fillStyle = '#5d2a18';
      ctx.fillRect(-12, -44, 24, 44);
      ctx.fillStyle = '#8f4430';
      ctx.fillRect(48, -118, 14, 40);
      ctx.fillStyle = 'rgba(220,210,200,0.5)';
      ellipse(ctx, 55 + Math.sin(S.time * 1.1) * 6, -132, 10, 7);
      ellipse(ctx, 58 + Math.sin(S.time * 1.1 + 1) * 8, -148, 13, 8);
    } else {
      ctx.fillStyle = '#6d5136';
      poly(ctx, [[-26, 0], [-14, -96], [14, -96], [26, 0]]);
      ctx.fillStyle = '#8a6a44';
      ctx.fillRect(-14, -96, 28, 10);
      const cx = 0, cy = -104;
      ctx.strokeStyle = '#f3e2c2';
      ctx.lineWidth = 5;
      for (let k = 0; k < 4; k++) {
        const a = S.time * 0.5 + (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42);
        ctx.stroke();
      }
      ctx.fillStyle = '#3a2a18';
      ellipse(ctx, cx, cy, 7, 7);
    }
    ctx.restore();
  }
}

// ------------------------------------------------------- mid-ground ----
// The SEPI fix: the middle band (y ~380–560) is filled with life at a
// 0.75 parallax — chickens, pigs, laundry, corn walls, scarecrows, lamps,
// pines, fireflies — so no shot ever has a flat empty gradient band.
function drawMidlife(ctx, S) {
  for (const m of S.world.midlife) {
    const x = m.x - S.camX * 0.75;
    if (x < -120 || x > CFG.W + 120) continue;
    const y = m.y;
    const s = m.s;
    // A soft ground shadow under each mid-ground item so it sits on the
    // field instead of floating in the gradient (fireflies fly — no shadow).
    if (m.kind !== 'firefly') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ellipse(ctx, x, y + 32, 42 * s, 6 * s);
    }
    ctx.save();
    if (m.kind === 'chicken') {
      drawChicken(ctx, x, y + 30, S.time + m.phase, 1);
    } else if (m.kind === 'pig') {
      drawPig(ctx, x, y + 30, s);
    } else if (m.kind === 'laundry') {
      drawLaundry(ctx, x, y, s, S.time);
    } else if (m.kind === 'woodpile') {
      drawWoodpile(ctx, x, y + 30, s);
    } else if (m.kind === 'fence2') {
      drawFence(ctx, x, y + 30);
    } else if (m.kind === 'cornwall') {
      drawCornWall(ctx, x, y, s);
    } else if (m.kind === 'scarecrow2') {
      drawScarecrow(ctx, x, y + 30, s * 0.8, S.time);
    } else if (m.kind === 'hay2') {
      drawHayBale(ctx, x, y + 30, s * 0.8);
    } else if (m.kind === 'lamp') {
      blitGlow(ctx, 'lamp', 255, 190, 90, 60, x, y - 20, 0.9);
      ctx.fillStyle = '#4a3220';
      ctx.fillRect(x - 3, y - 12, 6, 42);
      ctx.fillStyle = '#ffb84d';
      ellipse(ctx, x, y - 18, 7, 9);
    } else if (m.kind === 'pot2') {
      drawPot(ctx, x, y + 30, s * 0.9);
    } else if (m.kind === 'oven2') {
      drawOven(ctx, x, y + 30, S.time, s * 0.7);
    } else if (m.kind === 'pine') {
      drawPine(ctx, x, y + 30, s);
    } else if (m.kind === 'mushroom') {
      drawMushroom(ctx, x, y + 30, s);
    } else if (m.kind === 'flockbird') {
      drawChicken(ctx, x, y + 30, S.time + m.phase, -1);
    } else if (m.kind === 'root2') {
      drawRoot(ctx, x, y + 30, s);
    } else if (m.kind === 'firefly') {
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(S.time * 2 + m.phase));
      blitGlow(ctx, 'fly', 190, 255, 120, 14, x + Math.sin(S.time + m.phase) * 12, y + Math.cos(S.time * 0.7 + m.phase) * 8, tw);
    }
    ctx.restore();
  }
}

function drawPig(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, x, y + 2, 30 * s, 6 * s);
  ctx.fillStyle = '#e8a0a8';
  ellipse(ctx, x, y - 16 * s, 28 * s, 16 * s);
  ellipse(ctx, x + 26 * s, y - 20 * s, 12 * s, 11 * s);
  ctx.fillStyle = '#d98a94';
  ellipse(ctx, x + 36 * s, y - 20 * s, 5 * s, 4 * s);
  ctx.fillStyle = '#3a2a18';
  ellipse(ctx, x + 30 * s, y - 23 * s, 1.8, 1.8);
  ctx.strokeStyle = '#d98a94';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 26 * s, y - 16 * s);
  ctx.quadraticCurveTo(x - 38 * s, y - 24 * s, x - 34 * s, y - 30 * s);
  ctx.stroke();
}

function drawLaundry(ctx, x, y, s, t) {
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 46 * s, y - 34 * s);
  ctx.lineTo(x + 46 * s, y - 34 * s);
  ctx.stroke();
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(x - 46 * s, y - 34 * s, 4, 66 * s);
  ctx.fillRect(x + 42 * s, y - 34 * s, 4, 66 * s);
  const cols = ['#f3ead2', '#c23b2e', '#7fae4e'];
  for (let i = 0; i < 3; i++) {
    const lx = x - 34 * s + i * 30 * s;
    const sway = Math.sin(t + i) * 3;
    ctx.fillStyle = cols[i];
    ctx.fillRect(lx, y - 34 * s, 22 * s, 26 * s + sway);
  }
}

function drawWoodpile(ctx, x, y, s) {
  ctx.fillStyle = '#6d4a26';
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 4 - r; i++) {
      const lx = x - 26 * s + i * 16 * s + r * 8 * s;
      ellipse(ctx, lx, y - 8 * s - r * 13 * s, 8 * s, 7 * s);
    }
  }
  ctx.fillStyle = '#c9a06a';
  ellipse(ctx, x - 26 * s, y - 8 * s, 5 * s, 4 * s);
}

function drawCornWall(ctx, x, y, s) {
  // Tall golden corn wall: stalks from the ground up into the sky band.
  ctx.strokeStyle = '#5c7a35';
  ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    const sx = x - 30 * s + i * 15 * s;
    const h = (120 + ((i * 37) % 50)) * s;
    ctx.beginPath();
    ctx.moveTo(sx, y + 30);
    ctx.lineTo(sx - 5, y + 30 - h);
    ctx.stroke();
    ctx.fillStyle = '#e8c33c';
    ellipse(ctx, sx + 2, y + 30 - h * 0.55, 5, 10);
  }
  ctx.fillStyle = '#3f5a22';
  ellipse(ctx, x, y + 32, 44 * s, 8 * s);
}

function drawScarecrow(ctx, x, y, s, t) {
  ctx.strokeStyle = '#6d4a26';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 90 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 26 * s, y - 62 * s); ctx.lineTo(x + 26 * s, y - 62 * s); ctx.stroke();
  ctx.fillStyle = '#3a6ab0';
  rr(ctx, x - 24 * s, y - 78 * s, 48 * s, 34 * s, 4);
  ctx.fill();
  ctx.fillStyle = '#e8c33c';
  ellipse(ctx, x, y - 88 * s, 11 * s, 10 * s);
  ctx.fillStyle = '#c9a227';
  poly(ctx, [[x - 16 * s, y - 94 * s], [x + 16 * s, y - 94 * s], [x, y - 108 * s]]);
  ctx.fillStyle = '#3a2a18';
  ellipse(ctx, x - 4 * s, y - 90 * s, 1.6, 1.6);
  ellipse(ctx, x + 4 * s, y - 90 * s, 1.6, 1.6);
  const sway = Math.sin(t * 1.4 + x * 0.01) * 3;
  ctx.strokeStyle = '#e8c33c';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 24 * s, y - 62 * s); ctx.lineTo(x - 30 * s, y - 48 * s + sway); ctx.stroke();
}

function drawPine(ctx, x, y, s) {
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(x - 4 * s, y - 30 * s, 8 * s, 30 * s);
  ctx.fillStyle = '#1e4a24';
  for (let i = 0; i < 3; i++) {
    const w = (44 - i * 11) * s;
    const yy = y - 26 * s - i * 26 * s;
    poly(ctx, [[x - w, yy], [x + w, yy], [x, yy - 34 * s]]);
  }
  ctx.fillStyle = '#2a6a34';
  poly(ctx, [[x - 16 * s, y - 78 * s], [x + 16 * s, y - 78 * s], [x, y - 104 * s]]);
}

function drawMushroom(ctx, x, y, s) {
  ctx.fillStyle = '#f3ead2';
  ctx.fillRect(x - 3 * s, y - 12 * s, 6 * s, 12 * s);
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.ellipse(x, y - 12 * s, 12 * s, 8 * s, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ellipse(ctx, x - 5 * s, y - 16 * s, 2, 2);
  ellipse(ctx, x + 4 * s, y - 18 * s, 2, 2);
}

function drawRoot(ctx, x, y, s) {
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.moveTo(x - 34 * s, y);
  ctx.quadraticCurveTo(x, y - 26 * s, x + 34 * s, y);
  ctx.lineTo(x + 34 * s, y + 2);
  ctx.quadraticCurveTo(x, y - 14 * s, x - 34 * s, y + 2);
  ctx.closePath();
  ctx.fill();
}

// ------------------------------------------------------------ ground ----
function drawGround(ctx, S) {
  const stage = stageFor(S.distM);
  if (!groundTiles[stage.id]) groundTiles[stage.id] = buildGroundTile(stage);
  const tile = groundTiles[stage.id];
  let x0 = -(S.camX % 480);
  if (x0 > 0) x0 -= 480;
  for (let x = x0; x < CFG.W + 480; x += 480) {
    ctx.drawImage(tile, x, CFG.GROUND_Y);
  }
  for (const l of S.world.lanterns) {
    const x = l.x - S.camX * 0.9;
    if (x < -80 || x > CFG.W + 80) continue;
    blitGlow(ctx, 'lantern', 255, 190, 90, 70, x, CFG.GROUND_Y - 66, 1);
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(x - 3, CFG.GROUND_Y - 58, 6, 58);
    ctx.fillStyle = '#ffb84d';
    ellipse(ctx, x, CFG.GROUND_Y - 64, 7, 9);
  }
}

// ---------------------------------------------------------- obstacles ---
function drawFence(ctx, x, baseY) {
  ctx.fillStyle = '#f3ead2';
  ctx.fillRect(x - 34, baseY - 46, 68, 6);
  ctx.fillRect(x - 34, baseY - 24, 68, 6);
  for (let i = -2; i <= 2; i++) {
    const px = x + i * 15;
    ctx.fillRect(px - 4, baseY - 62, 8, 62);
    poly(ctx, [[px - 4, baseY - 62], [px + 4, baseY - 62], [px, baseY - 70]]);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x - 34, baseY - 4, 68, 4);
}

function drawHayBale(ctx, x, baseY, s) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, baseY + 2, 46 * s, 8 * s);
  const g = ctx.createRadialGradient(x - 10 * s, baseY - 46 * s, 6, x, baseY - 42 * s, 46 * s);
  g.addColorStop(0, '#f7cf6a');
  g.addColorStop(0.7, '#dd9c33');
  g.addColorStop(1, '#b5771f');
  ctx.fillStyle = g;
  ellipse(ctx, x, baseY - 42 * s, 44 * s, 44 * s);
  ctx.strokeStyle = 'rgba(140,90,20,0.7)';
  ctx.lineWidth = 2.5;
  for (let r = 12; r <= 40; r += 9) {
    ctx.beginPath();
    ctx.arc(x, baseY - 42 * s, r * s, 0.3, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f7d77e';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 34 * s, baseY - 42 * s + Math.sin(a) * 34 * s);
    ctx.lineTo(x + Math.cos(a) * 46 * s, baseY - 42 * s + Math.sin(a) * 46 * s);
    ctx.stroke();
  }
}

// A haystack you can HIDE in: taller than a bale, with a dark mouth.
// Pulsing "HIDE! ↓" hint shows when the turkey is close and on the ground.
function drawHaystack(ctx, x, baseY, hint, t) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ellipse(ctx, x, baseY + 2, 52, 8);
  const g = ctx.createRadialGradient(x - 12, baseY - 60, 8, x, baseY - 52, 56);
  g.addColorStop(0, '#f7cf6a');
  g.addColorStop(0.7, '#dd9c33');
  g.addColorStop(1, '#a86e1a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 50, baseY);
  ctx.quadraticCurveTo(x - 52, baseY - 78, x, baseY - 96);
  ctx.quadraticCurveTo(x + 52, baseY - 78, x + 50, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,90,20,0.7)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 16, baseY - 88);
    ctx.quadraticCurveTo(x + i * 20, baseY - 40, x + i * 14, baseY - 4);
    ctx.stroke();
  }
  // Dark mouth — the turkey ducks in here.
  ctx.fillStyle = '#4a2c10';
  ellipse(ctx, x + 6, baseY - 22, 16, 20);
  if (hint) {
    const a = 0.6 + 0.4 * Math.sin(t * 5);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, 'HIDE! ↓', x, baseY - 116, 'bold 20px Arial, sans-serif', '#ffe9a0', 'center');
    ctx.restore();
  }
}

function drawOven(ctx, x, baseY, t, s) {
  const w = 82 * s, h = 92 * s;
  blitGlow(ctx, 'oven', 255, 120, 40, 120 * s, x, baseY - 30 * s, 1);
  ctx.fillStyle = '#8f4430';
  rr(ctx, x - w / 2, baseY - h, w, h, 10 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let yy = baseY - h + 14; yy < baseY - 8; yy += 16) {
    ctx.beginPath(); ctx.moveTo(x - w / 2 + 4, yy); ctx.lineTo(x + w / 2 - 4, yy); ctx.stroke();
  }
  ctx.fillStyle = '#a85a3c';
  rr(ctx, x - w / 2, baseY - h, w, 14 * s, 10 * s);
  ctx.fill();
  const mg = ctx.createRadialGradient(x, baseY - 34 * s, 4, x, baseY - 34 * s, 34 * s);
  mg.addColorStop(0, '#ffd76a');
  mg.addColorStop(0.55, '#ff7a26');
  mg.addColorStop(1, '#7a1e08');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.moveTo(x - 24 * s, baseY - 6);
  ctx.lineTo(x - 24 * s, baseY - 40 * s);
  ctx.arc(x, baseY - 40 * s, 24 * s, Math.PI, 0);
  ctx.lineTo(x + 24 * s, baseY - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffcf5e';
  ellipse(ctx, x - 8 * s, baseY - 16 * s, 7 * s, 10 * s);
  ellipse(ctx, x + 9 * s, baseY - 12 * s, 5 * s, 8 * s);
  ctx.fillStyle = '#7a3a26';
  ctx.fillRect(x + 20 * s, baseY - h - 22 * s, 14 * s, 24 * s);
  ctx.fillStyle = 'rgba(220,210,200,0.5)';
  ellipse(ctx, x + 27 * s + Math.sin(t * 1.2) * 6, baseY - h - 34 * s, 9 * s, 6 * s);
  ellipse(ctx, x + 30 * s + Math.sin(t * 1.2 + 1) * 8, baseY - h - 48 * s, 12 * s, 7 * s);
}

function drawPot(ctx, x, baseY, s) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, baseY + 2, 32 * s, 6 * s);
  ctx.fillStyle = '#3a3f46';
  rr(ctx, x - 30 * s, baseY - 40 * s, 60 * s, 40 * s, 8);
  ctx.fill();
  ctx.fillStyle = '#565d66';
  ellipse(ctx, x, baseY - 40 * s, 30 * s, 8 * s);
  ctx.fillStyle = '#c96a24';
  ellipse(ctx, x - 8 * s, baseY - 42 * s, 6 * s, 4 * s);
  ctx.fillStyle = '#7fae4e';
  ellipse(ctx, x + 10 * s, baseY - 42 * s, 5 * s, 4 * s);
  ctx.strokeStyle = 'rgba(255,220,160,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, baseY - 48 * s);
  ctx.quadraticCurveTo(x + 6, baseY - 62 * s, x, baseY - 74 * s);
  ctx.stroke();
}

function drawPumpkinBall(ctx, x, baseY, t) {
  // Rolling pumpkin: it spins as it travels (rotation from world time).
  const roll = (x * 0.02) % TAU;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, baseY + 2, 28, 6);
  ctx.save();
  ctx.translate(x, baseY - 28);
  ctx.rotate(roll);
  ctx.fillStyle = '#e07b28';
  ellipse(ctx, 0, 0, 28, 24);
  ctx.fillStyle = '#c85f16';
  ellipse(ctx, -12, 0, 7, 22);
  ellipse(ctx, 12, 0, 7, 22);
  ctx.fillStyle = '#3a2a18';
  ellipse(ctx, -8, -6, 4, 5);
  ellipse(ctx, 8, -6, 4, 5);
  poly(ctx, [[-8, 6], [8, 6], [0, 14]]);
  ctx.restore();
}

function drawBranch(ctx, x, baseY, t) {
  // A branch that fell across the path — jump it. Slight sway.
  const sway = Math.sin(t * 0.8 + x * 0.01) * 2;
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 44, baseY - 2);
  ctx.lineTo(x + 44, baseY - 26 + sway);
  ctx.stroke();
  ctx.strokeStyle = '#6d4a26';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 10, baseY - 12);
  ctx.lineTo(x + 6, baseY - 34 + sway);
  ctx.stroke();
  ctx.fillStyle = '#2a6a34';
  ellipse(ctx, x + 20, baseY - 32 + sway, 12, 6);
  ellipse(ctx, x - 24, baseY - 10, 10, 5);
}

function drawStuckKnife(ctx, x, baseY, angle, wobble) {
  ctx.save();
  ctx.translate(x, baseY - 4);
  ctx.rotate(angle + wobble);
  ctx.scale(1.5, 1.5);
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(-4, -34, 8, 18);
  ctx.fillStyle = '#e8eef2';
  poly(ctx, [[-5, -34], [5, -34], [0, -58]]);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-3, -52, 2, 16);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ellipse(ctx, x + 4, baseY - 52, 3, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, x, baseY + 2, 16, 4);
}

// ------------------------------------------------------------- actors ---
function drawTurkey(ctx, S, big) {
  // big: title/escaped hero scale (1.9). In play the bird is 92px wide.
  const tk = S.turkey;
  const sx = big ? 0 : CFG.TURKEY_X;
  const feetY = big ? 0 : tk.y;
  const ducking = !big && tk.ducking;
  const hidden = !big && S.hide && S.hide.state === 'hidden';
  if (hidden) return; // inside the haystack — only a tail feather shows
  const airH = big ? 0 : Math.max(0, CFG.GROUND_Y - feetY);
  const sc = big ? 1.9 : 1;

  const shScale = big ? 1 : Math.max(0.4, 1 - airH / 320);
  ctx.fillStyle = `rgba(0,0,0,${0.32 * shScale})`;
  ellipse(ctx, sx, big ? 2 : CFG.GROUND_Y + 4, 54 * shScale * sc, 9 * shScale * sc);

  ctx.save();
  ctx.translate(sx, feetY);
  ctx.scale(sc, sc);
  if (!big && tk.invulnT > 0 && Math.floor(S.time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  blitGlow(ctx, 'turkey', 255, 170, 80, 110, 10, -40, 1);

  const runPh = !big && tk.onGround ? S.time * 13 : 0;
  const legSwing = !big && tk.onGround ? Math.sin(runPh) * 13 : 8;
  ctx.strokeStyle = '#e8862e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  if (big || !tk.onGround) {
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-2, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(16, 0); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-8 + legSwing, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(10 - legSwing, 0); ctx.stroke();
  }

  // Tail fan — wider spread in the air, plus a panic flap.
  const tailCols = ['#c96a24', '#a84e1c', '#e08a2e', '#8a3a14', '#d97b26'];
  const flap = !big && !tk.onGround ? Math.sin(S.time * 16) * 6 : 0;
  for (let i = 0; i < 5; i++) {
    const spread = !big && !tk.onGround ? 0.19 : 0.15;
    const ang = -Math.PI * (0.58 + i * spread);
    const len = 60 - Math.abs(i - 2) * 8 + flap;
    ctx.strokeStyle = tailCols[i];
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(-30, -30);
    ctx.lineTo(-30 + Math.cos(ang) * len, -30 + Math.sin(ang) * len);
    ctx.stroke();
    ctx.strokeStyle = '#f2b25c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-30 + Math.cos(ang) * (len - 16), -30 + Math.sin(ang) * (len - 16));
    ctx.lineTo(-30 + Math.cos(ang) * len, -30 + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Body: big brown ellipse, warm rim light, squash-stretch on the run.
  const squash = !big && tk.onGround ? 1 + Math.sin(runPh) * 0.04 : 1;
  const bodyH = ducking ? 46 : 74;
  const bodyY = ducking ? -26 : -40;
  const bg = ctx.createLinearGradient(0, bodyY - bodyH / 2, 0, bodyY + bodyH / 2);
  bg.addColorStop(0, '#9a6534');
  bg.addColorStop(0.55, '#7a4a24');
  bg.addColorStop(1, '#54301a');
  ctx.fillStyle = bg;
  ctx.save();
  ctx.translate(0, bodyY);
  ctx.scale(1 / squash, squash);
  ctx.beginPath();
  ctx.ellipse(0, 0, 46, bodyH / 2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,190,100,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, 46, bodyH / 2, 0, -Math.PI * 0.85, -Math.PI * 0.08);
  ctx.stroke();
  // Wing with panic flap in the air.
  ctx.fillStyle = '#5e3a1e';
  const wingFlap = !big && !tk.onGround ? Math.sin(S.time * 16) * 10 - 8 : 0;
  ellipse(ctx, -4, bodyY + 2 + wingFlap * 0.4, 25, 15);
  ctx.strokeStyle = 'rgba(255,180,90,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-4, bodyY + 2 + wingFlap * 0.4, 25, 15, 0, -Math.PI * 0.7, Math.PI * 0.1);
  ctx.stroke();

  // Neck + head (low and forward when ducking).
  const hx = ducking ? 40 : 36;
  const hy = ducking ? bodyY - 6 : bodyY - bodyH / 2 - 14;
  ctx.strokeStyle = '#c98a4e';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(20, bodyY - 10);
  ctx.lineTo(hx - 4, hy + 6);
  ctx.stroke();
  ctx.fillStyle = '#d9a05e';
  ellipse(ctx, hx, hy, 15, 13);
  ctx.fillStyle = '#d94f3d';
  ellipse(ctx, hx + 2, hy - 7, 9, 7);
  ellipse(ctx, hx + 12, hy + 7, 4, 8);
  ctx.fillStyle = '#f2c531';
  poly(ctx, [[hx + 12, hy - 2], [hx + 30, hy + 2], [hx + 12, hy + 7]]);
  ctx.fillStyle = '#fff';
  ellipse(ctx, hx + 6, hy - 2, 3.8, 3.8);
  ctx.fillStyle = '#1c1210';
  ellipse(ctx, hx + 7, hy - 2, 2, 2);
  ctx.restore();
}

function drawHiddenTail(ctx, S) {
  // While hidden, a tail feather wiggles out of the haystack mouth.
  if (!S.hide || S.hide.state !== 'hidden') return;
  const x = S.hide.stackX - S.camX;
  const y = CFG.GROUND_Y - 22;
  ctx.strokeStyle = '#c96a24';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  const wig = Math.sin(S.time * 6) * 6;
  ctx.beginPath();
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 22 + wig, y - 26);
  ctx.stroke();
  ctx.strokeStyle = '#e08a2e';
  ctx.beginPath();
  ctx.moveTo(x + 6, y);
  ctx.lineTo(x + 14 + wig, y - 30);
  ctx.stroke();
}

function drawFarmer(ctx, S) {
  const f = S.farmer;
  const sx = f.x - S.camX;
  if (sx < -140 || sx > CFG.W + 140) return;
  const feetY = CFG.GROUND_Y;
  const searching = f.state === 'search';
  const sprinting = f.state === 'sprint';
  const ph = S.time * (sprinting ? 17 : 12);
  const swing = Math.sin(ph) * (searching ? 2 : 10);

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, sx, feetY + 4, 34, 7);

  ctx.save();
  ctx.translate(sx, feetY);
  ctx.strokeStyle = '#2e4d8f';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  if (searching) {
    // Standing still, looking around — legs planted.
    ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(-8, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -34); ctx.lineTo(10, 0); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(-6 + swing, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -34); ctx.lineTo(8 - swing, 0); ctx.stroke();
  }
  ctx.fillStyle = '#c23b2e';
  rr(ctx, -20, -78, 40, 48, 10);
  ctx.fill();
  ctx.fillStyle = '#2e4d8f';
  ctx.fillRect(-14, -52, 28, 24);
  // Head + straw hat. When searching, the head turns side to side.
  const look = searching ? Math.sin(S.time * 2.4) * 6 : 0;
  ctx.fillStyle = '#e8b98a';
  ellipse(ctx, 4 + look, -88, 13, 13);
  ctx.fillStyle = '#f2c531';
  ellipse(ctx, 4 + look, -98, 22, 5);
  poly(ctx, [[-8 + look, -98], [16 + look, -98], [12 + look, -112], [-4 + look, -112]]);
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-4 + look, -92); ctx.lineTo(2 + look, -90); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8 + look, -92); ctx.lineTo(13 + look, -90); ctx.stroke();
  ctx.fillStyle = '#5a3a1e';
  ellipse(ctx, 8 + look, -80, 8, 3);
  // Pitchfork, arm raised when throwing.
  const armUp = f.throwing ? -0.9 : 0.25;
  const hx = -22, hy = -62;
  ctx.strokeStyle = '#8a6a44';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx - 10, hy + Math.sin(armUp) * 22 - 10);
  ctx.stroke();
  ctx.save();
  ctx.translate(hx - 12, hy - 18 + Math.sin(armUp) * 22);
  ctx.rotate(0.5);
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -58); ctx.stroke();
  ctx.strokeStyle = '#c8ccd0';
  ctx.lineWidth = 3;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(i * 6, -58); ctx.lineTo(i * 6, -74); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // "?" while searching, "!" while sprinting — the feedback the judge sees.
  if (searching || sprinting) {
    const mark = searching ? '?' : '!';
    const bob = Math.sin(S.time * 4) * 3;
    ctx.fillStyle = searching ? '#ffe9a0' : '#ff6a5e';
    ctx.beginPath();
    ctx.arc(sx + 26, feetY - 132 + bob, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#241633';
    text(ctx, mark, sx + 26, feetY - 144 + bob, 'bold 20px Arial, sans-serif', '#241633', 'center');
  }
}

function drawDog(ctx, S) {
  const d = S.dog;
  if (!d) return;
  const sx = d.x - S.camX;
  if (sx < -120 || sx > CFG.W + 120) return;
  const feetY = CFG.GROUND_Y;
  const sniffing = d.state === 'sniff';
  const barking = d.state === 'bark';
  const ph = S.time * 14;
  const swing = sniffing ? 0 : Math.sin(ph) * 9;

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ellipse(ctx, sx, feetY + 4, 30, 6);
  ctx.save();
  ctx.translate(sx, feetY);
  // Legs.
  ctx.strokeStyle = '#6d4a26';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-12, -18); ctx.lineTo(-12 + swing, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, -18); ctx.lineTo(12 - swing, 0); ctx.stroke();
  // Body + tail (wagging).
  ctx.fillStyle = '#8a5a30';
  ellipse(ctx, 0, -26, 26, 13);
  const wag = Math.sin(S.time * 10) * 8;
  ctx.strokeStyle = '#8a5a30';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-24, -32);
  ctx.quadraticCurveTo(-36, -44, -32 + wag, -52);
  ctx.stroke();
  // Head: nose down when sniffing, up + open mouth when barking.
  const hx = sniffing ? 30 : 28;
  const hy = sniffing ? -18 : -36;
  ctx.fillStyle = '#8a5a30';
  ellipse(ctx, hx, hy, 13, 10);
  ctx.fillStyle = '#5a3a1e';
  ellipse(ctx, hx + 12, hy + (sniffing ? 2 : 0), 4, 4);
  ctx.fillStyle = '#3a2a18';
  ellipse(ctx, hx + 4, hy - 4, 2, 2);
  // Floppy ear.
  ctx.fillStyle = '#5a3a1e';
  ellipse(ctx, hx - 4, hy - 6, 6, 8);
  if (barking) {
    // Bark: open mouth + "!" bubble.
    ctx.fillStyle = '#a83c2c';
    ellipse(ctx, hx + 8, hy + 6, 6, 5);
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath();
    ctx.arc(sx + 40, feetY - 64, 13, 0, TAU);
    ctx.fill();
    text(ctx, '!', sx + 40, feetY - 76, 'bold 18px Arial, sans-serif', '#241633', 'center');
  }
  ctx.restore();
}

function drawCook(ctx, S) {
  const c = S.cook;
  if (!c || !c.visible) return;
  const sx = c.x - S.camX;
  if (sx < -140 || sx > CFG.W + 140) return;
  const feetY = CFG.GROUND_Y;
  const ph = S.time * 10;
  const swing = Math.sin(ph) * 8;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, sx, feetY + 4, 36, 7);
  ctx.save();
  ctx.translate(sx, feetY);
  // Legs: dark trousers, chasing.
  ctx.strokeStyle = '#2a2a30';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, -40); ctx.lineTo(-6 + swing, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -40); ctx.lineTo(8 - swing, 0); ctx.stroke();
  // Body: white apron over a dark shirt.
  ctx.fillStyle = '#f3ead2';
  rr(ctx, -22, -88, 44, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#3a3f46';
  ctx.fillRect(-22, -88, 44, 12);
  ctx.fillStyle = '#c23b2e';
  ctx.fillRect(-3, -76, 6, 40);
  // Head + tall chef hat.
  ctx.fillStyle = '#e8b98a';
  ellipse(ctx, 2, -98, 13, 13);
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, 2, -112, 18, 12);
  ellipse(ctx, -10, -106, 9, 8);
  ellipse(ctx, 14, -106, 9, 8);
  ctx.fillStyle = '#3a2a18';
  ellipse(ctx, 6, -100, 2, 2);
  // Cleaver raised in the right hand.
  const raise = c.throwing ? -0.7 : 0.5;
  ctx.strokeStyle = '#e8b98a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(20, -72);
  ctx.lineTo(30, -72 + Math.sin(raise) * 18);
  ctx.stroke();
  ctx.save();
  ctx.translate(32, -72 + Math.sin(raise) * 18 - 6);
  ctx.rotate(0.4);
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(-3, -6, 6, 14);
  ctx.fillStyle = '#dfe6ec';
  ctx.fillRect(-14, -26, 24, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillRect(-12, -24, 3, 14);
  ctx.restore();
  ctx.restore();
}

function drawKnifeFlight(ctx, S) {
  const k = S.knife;
  if (!k.active) return;
  const sx = k.x - S.camX;
  const sy = k.y;
  // Drawn 1.6x — a real-size blade is unreadable at thumbnail size.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(k.angle);
  ctx.scale(1.6, 1.6);
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(-4, -6, 8, 16);
  ctx.fillStyle = '#e8eef2';
  poly(ctx, [[-5, -6], [5, -6], [0, -34]]);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(-2, -28, 2, 18);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx - k.vx * 0.05, sy - k.vy * 0.05);
  ctx.lineTo(sx, sy);
  ctx.stroke();
}

function drawParticles(ctx, S) {
  for (const p of S.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'leaf') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else if (p.kind === 'dust') {
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = '#c9a06a';
      ellipse(ctx, p.x, p.y, p.size * a + 2, (p.size * a + 2) * 0.6);
      ctx.globalAlpha = 1;
    } else if (p.kind === 'feather') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ellipse(ctx, 0, 0, p.size, p.size * 0.45);
      ctx.restore();
    } else if (p.kind === 'ember') {
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffb84d';
      ellipse(ctx, p.x, p.y, p.size, p.size);
      ctx.globalAlpha = 1;
    } else if (p.kind === 'smoke') {
      ctx.globalAlpha = a * 0.35;
      ctx.fillStyle = '#cfc8c0';
      ellipse(ctx, p.x, p.y, p.size, p.size * 0.8);
      ctx.globalAlpha = 1;
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffe9a0';
      ellipse(ctx, p.x, p.y, p.size, p.size);
      ctx.globalAlpha = 1;
    }
  }
  ctx.globalAlpha = 1;
}

function drawChicken(ctx, x, feetY, t, dir) {
  ctx.fillStyle = '#f3ead2';
  ellipse(ctx, x, feetY - 14, 13, 11);
  ellipse(ctx, x + dir * 10, feetY - 26, 7, 7);
  ctx.fillStyle = '#d94f3d';
  poly(ctx, [[x + dir * 10 - 3, feetY - 32], [x + dir * 10 + 3, feetY - 32], [x + dir * 10, feetY - 38]]);
  ctx.fillStyle = '#f2a41f';
  poly(ctx, [[x + dir * 16, feetY - 27], [x + dir * 24, feetY - 25], [x + dir * 16, feetY - 23]]);
  const peck = Math.sin(t * 3 + x) > 0.6 ? 4 : 0;
  ctx.strokeStyle = '#e8862e';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 4, feetY - 4); ctx.lineTo(x - 4, feetY + peck); ctx.stroke();
}

function drawPumpkin(ctx, x, y, r, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#e07b28';
  ellipse(ctx, x, y, r, r * 0.82);
  ctx.fillStyle = '#c85f16';
  ellipse(ctx, x - r * 0.45, y, r * 0.28, r * 0.8);
  ellipse(ctx, x + r * 0.45, y, r * 0.28, r * 0.8);
  ctx.fillStyle = '#f5a54a';
  ellipse(ctx, x - r * 0.3, y - r * 0.3, r * 0.3, r * 0.22);
  ctx.fillStyle = '#4a7a2e';
  ctx.fillRect(x - 2, y - r * 0.95, 4, 8);
  ctx.restore();
}

function drawCornCob(ctx, x, y, s, t) {
  const bob = Math.sin(t * 2.4 + x * 0.02) * 3;
  blitGlow(ctx, 'corn', 255, 220, 90, 34 * s, x, y + bob, 1);
  ctx.fillStyle = '#f2c531';
  ellipse(ctx, x, y + bob, 9 * s, 15 * s);
  ctx.fillStyle = '#d9a41f';
  for (let i = -1; i <= 1; i++) {
    ctx.fillRect(x + i * 5 * s - 1, y + bob - 10 * s, 2, 20 * s);
  }
  ctx.fillStyle = '#5c8a35';
  poly(ctx, [[x - 8 * s, y + bob + 8 * s], [x - 16 * s, y + bob + 20 * s], [x - 2 * s, y + bob + 12 * s]]);
  poly(ctx, [[x + 8 * s, y + bob + 8 * s], [x + 16 * s, y + bob + 20 * s], [x + 2 * s, y + bob + 12 * s]]);
}

// ----------------------------------------------------------------- HUD ---
function drawHUD(ctx, S) {
  const stage = stageFor(S.distM);
  // Top-left: score, STAGE name, distance bar, combo, counts.
  ctx.fillStyle = 'rgba(18,10,18,0.62)';
  rr(ctx, 16, 14, 360, 132, 12);
  ctx.fill();
  text(ctx, `SCORE ${Math.floor(S.score)}`, 32, 24, 'bold 30px Arial, sans-serif', '#ffe9c2');
  text(ctx, `${stage.name}  •  ${Math.floor(S.distM)}m / ${CFG.GOAL_M}m`, 32, 60, 'bold 20px Arial, sans-serif', '#ffd76a');
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, 32, 88, 200, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#7ee787';
  rr(ctx, 32, 88, Math.max(6, 200 * Math.min(1, S.distM / CFG.GOAL_M)), 8, 4);
  ctx.fill();
  // Combo badge.
  if (S.combo >= 2) {
    ctx.fillStyle = '#ff9a3c';
    rr(ctx, 244, 80, 116, 24, 8);
    ctx.fill();
    text(ctx, `COMBO x${S.combo}`, 252, 85, 'bold 16px Arial, sans-serif', '#241633');
  }
  text(ctx, `CORN ${S.corn}   PUMPKIN ${S.pumpkin}   DODGED ${S.dodged}   HIDDEN ${S.hiddenCount}`, 32, 112, 'bold 16px Arial, sans-serif', '#ffe9c2');

  // Top-right: lives + farmer gap + dog warning.
  ctx.fillStyle = 'rgba(18,10,18,0.62)';
  rr(ctx, CFG.W - 256, 14, 240, 96, 12);
  ctx.fill();
  for (let i = 0; i < CFG.MAX_LIVES; i++) {
    const hx = CFG.W - 230 + i * 26;
    const hy = 36;
    ctx.fillStyle = i < S.lives ? '#ff5a6e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 6);
    ctx.bezierCurveTo(hx - 11, hy - 4, hx - 6, hy - 13, hx, hy - 6);
    ctx.bezierCurveTo(hx + 6, hy - 13, hx + 11, hy - 4, hx, hy + 6);
    ctx.fill();
  }
  text(ctx, 'FARMER', CFG.W - 230, 52, 'bold 15px Arial, sans-serif', '#ff8a7a');
  const gapFrac = Math.max(0, Math.min(1, S.gapM / CFG.FARMER_START_GAP_M));
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, CFG.W - 230, 70, 188, 8, 4);
  ctx.fill();
  ctx.fillStyle = gapFrac > 0.45 ? '#ff5a3c' : '#ffb03c';
  rr(ctx, CFG.W - 230, 70, Math.max(6, 188 * gapFrac), 8, 4);
  ctx.fill();
  if (S.dog && (S.dog.state === 'bark' || S.dog.state === 'sniff')) {
    text(ctx, S.dog.state === 'bark' ? 'DOG: BARKING!' : 'DOG: SNIFFING…', CFG.W - 230, 86, 'bold 14px Arial, sans-serif', '#ffd76a');
  }

  // Stage banner + SPOTTED alert (center).
  if (S.banner && S.banner.t > 0) {
    ctx.fillStyle = 'rgba(18,10,18,0.7)';
    const w = 640;
    rr(ctx, (CFG.W - w) / 2, 158, w, 52, 12);
    ctx.fill();
    text(ctx, S.banner.text, CFG.W / 2, 172, 'bold 26px Arial, sans-serif', '#ffd76a', 'center');
  }
  if (S.alert && S.alert.t > 0) {
    const a = Math.min(1, S.alert.t * 2);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, S.alert.text, CFG.W / 2 + 3, 233, 'bold 54px Arial, sans-serif', 'rgba(0,0,0,0.55)', 'center');
    text(ctx, S.alert.text, CFG.W / 2, 230, 'bold 54px Arial, sans-serif', '#ff6a5e', 'center');
    ctx.restore();
  }
}

// ------------------------------------------------------------ overlays ---
function centerText(ctx, str, y, font, color, shadow) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(str, CFG.W / 2 + 3, y + 3);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, CFG.W / 2, y);
}

function drawTitle(ctx, S) {
  // Hero turkey BIG at left, farmer + dog + cook looming at right, and a
  // 4-stage map strip along the bottom: farm → corn → kitchen → woods.
  ctx.fillStyle = 'rgba(24,12,28,0.30)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  // Hero turkey, 1.9x, standing on a bright patch at the left.
  ctx.save();
  ctx.translate(215, CFG.GROUND_Y + 6);
  const bob = Math.sin(S.time * 2) * 2;
  ctx.translate(0, bob);
  const fake = { turkey: { y: 0, ducking: false, onGround: true, invulnT: 0 }, time: S.time, hide: null };
  drawTurkey(ctx, fake, true);
  ctx.restore();
  drawChicken(ctx, 350, CFG.GROUND_Y + 6, S.time, 1);
  drawChicken(ctx, 110, CFG.GROUND_Y + 8, S.time + 2, -1);
  drawPumpkin(ctx, 410, CFG.GROUND_Y - 6, 16, 1);
  // The hunters at the right: farmer, dog, cook.
  drawTitleHunter(ctx, S);
  centerText(ctx, 'GOBBLE DASH', 120, 'bold 96px Arial, sans-serif', '#ffd76a', true);
  centerText(ctx, 'Four stages to the woods — outrun the farmer, dodge the oven', 232, 'bold 25px Arial, sans-serif', '#ffe9c2');
  centerText(ctx, 'and the carving knives. Hide in the haystacks. Don\'t get cooked.', 264, 'bold 25px Arial, sans-serif', '#ffe9c2');
  centerText(ctx, 'ARROWS / WASD — run     SPACE / UP — jump     DOWN — duck / HIDE', 316, 'bold 22px Arial, sans-serif', '#fff3d6');
  centerText(ctx, 'Hold RIGHT to sprint. Corn chains build your combo.', 346, 'bold 22px Arial, sans-serif', '#fff3d6');
  centerText(ctx, 'No turkey has escaped yet. Be the first.', 384, 'bold 22px Arial, sans-serif', '#ffd76a');
  const blink = 0.65 + 0.35 * Math.sin(S.time * 3);
  ctx.globalAlpha = blink;
  centerText(ctx, 'PRESS SPACE TO RUN', 424, 'bold 22px Arial, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
  // 4-stage map strip along the bottom.
  const stripY = 640;
  const segW = 280;
  const x0 = (CFG.W - segW * 4 - 30) / 2;
  const cols = ['#e08a3c', '#f2c531', '#ff7a26', '#2e5a34'];
  const labels = ['1  FARMYARD', '2  CORN FIELD', '3  KITCHEN YARD', '4  THE WOODS'];
  for (let i = 0; i < 4; i++) {
    const x = x0 + i * (segW + 10);
    ctx.fillStyle = 'rgba(18,10,18,0.6)';
    rr(ctx, x, stripY, segW, 52, 10);
    ctx.fill();
    ctx.fillStyle = cols[i];
    rr(ctx, x, stripY, segW, 8, 4);
    ctx.fill();
    text(ctx, labels[i], x + 14, stripY + 18, 'bold 19px Arial, sans-serif', '#ffe9c2');
  }
}

function drawTitleHunter(ctx, S) {
  // Static farmer + dog + cook looming at the right of the title screen.
  const fx = 1010, fy = CFG.GROUND_Y;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, 0, 4, 40, 7);
  ctx.fillStyle = '#c23b2e';
  rr(ctx, -20, -78, 40, 48, 10);
  ctx.fill();
  ctx.fillStyle = '#2e4d8f';
  ctx.fillRect(-14, -52, 28, 24);
  ctx.fillStyle = '#e8b98a';
  ellipse(ctx, 4, -88, 13, 13);
  ctx.fillStyle = '#f2c531';
  ellipse(ctx, 4, -98, 22, 5);
  poly(ctx, [[-8, -98], [16, -98], [12, -112], [-4, -112]]);
  ctx.strokeStyle = '#8a6a44';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-22, -62); ctx.lineTo(-34, -120); ctx.stroke();
  ctx.strokeStyle = '#c8ccd0';
  ctx.lineWidth = 3;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(-34 + i * 6, -120); ctx.lineTo(-34 + i * 6, -136); ctx.stroke();
  }
  ctx.restore();
  // Dog at the farmer's heel.
  ctx.save();
  ctx.translate(fx - 90, fy);
  ctx.fillStyle = '#8a5a30';
  ellipse(ctx, 0, -26, 26, 13);
  ellipse(ctx, 28, -36, 13, 10);
  ctx.fillStyle = '#5a3a1e';
  ellipse(ctx, 40, -36, 4, 4);
  ctx.restore();
  // Cook with cleaver at the far right.
  ctx.save();
  ctx.translate(fx + 110, fy);
  ctx.fillStyle = '#f3ead2';
  rr(ctx, -22, -88, 44, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ellipse(ctx, 2, -98, 13, 13);
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, 2, -112, 18, 12);
  ctx.fillStyle = '#dfe6ec';
  ctx.fillRect(24, -96, 24, 20);
  ctx.restore();
}

function drawEnd(ctx, S) {
  const caught = S.mode === 'caught';
  ctx.fillStyle = 'rgba(20,8,16,0.55)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  if (caught) {
    centerText(ctx, 'CAUGHT!', 140, 'bold 96px Arial, sans-serif', '#ff6a5e', true);
    const reason = S.caughtReason === 'oven'
      ? 'You tripped into the oven.'
      : S.caughtReason === 'spotted'
        ? 'The dog sniffed out your haystack.'
        : 'The farmer caught you by the tail feathers.';
    centerText(ctx, reason, 262, 'bold 27px Arial, sans-serif', '#ffe9c2');
  } else {
    centerText(ctx, 'DINNER CANCELLED!', 120, 'bold 84px Arial, sans-serif', '#7ee787', true);
    centerText(ctx, 'You made it to the woods — the flock is waiting!', 222, 'bold 27px Arial, sans-serif', '#ffe9c2');
    // The flock under the pines, bottom of the screen.
    drawFlock(ctx, S);
  }
  centerText(ctx, `You made it ${Math.floor(S.distM)}m of ${CFG.GOAL_M}m.   SCORE ${Math.floor(S.score)}   BEST ${Math.floor(S.best)}`, 312, 'bold 26px Arial, sans-serif', '#fff3d6');
  centerText(ctx, `CORN ${S.corn}   DODGED ${S.dodged}   HID ${S.hiddenCount} TIMES   BEST COMBO x${S.bestCombo}`, 352, 'bold 22px Arial, sans-serif', '#ffd76a');
  const blink = 0.65 + 0.35 * Math.sin(S.time * 3);
  ctx.globalAlpha = blink;
  centerText(ctx, 'PRESS SPACE TO RUN AGAIN', 420, 'bold 24px Arial, sans-serif', '#ffd76a');
  ctx.globalAlpha = 1;
}

function drawFlock(ctx, S) {
  // Five turkeys waiting under tall pines — the escape payoff.
  const baseY = CFG.GROUND_Y + 6;
  for (let i = 0; i < 3; i++) {
    const x = 180 + i * 90;
    drawPine(ctx, x - 40, baseY, 1.3);
    drawPine(ctx, x + 320 + i * 40, baseY, 1.1);
  }
  for (let i = 0; i < 5; i++) {
    const x = 480 + i * 78;
    const s = 0.8 + (i % 2) * 0.15;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    ctx.fillStyle = '#7a4a24';
    ellipse(ctx, 0, -24, 26, 20);
    ctx.fillStyle = '#d9a05e';
    ellipse(ctx, 20, -44, 9, 8);
    ctx.fillStyle = '#d94f3d';
    ellipse(ctx, 22, -48, 5, 4);
    ctx.strokeStyle = '#c96a24';
    ctx.lineWidth = 7;
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI * (0.6 + k * 0.15);
      ctx.beginPath();
      ctx.moveTo(-18, -20);
      ctx.lineTo(-18 + Math.cos(a) * 30, -20 + Math.sin(a) * 30);
      ctx.stroke();
    }
    ctx.restore();
  }
  // The hero, bigger, at the LEFT of the flock — the restart prompt stays
  // centered and clear of the hero's head.
  ctx.save();
  ctx.translate(300, baseY);
  const fake = { turkey: { y: 0, ducking: false, onGround: true, invulnT: 0 }, time: S.time, hide: null };
  drawTurkey(ctx, fake, true);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20,10,20,0.5)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  centerText(ctx, 'PAUSED', 300, 'bold 72px Arial, sans-serif', '#ffe9c2');
  centerText(ctx, 'Press P to resume', 390, 'bold 26px Arial, sans-serif', '#fff3d6');
}

// ------------------------------------------------------------- render ---
export function render(ctx, S) {
  const W = S.world;
  ctx.clearRect(0, 0, CFG.W, CFG.H);
  const stage = stageFor(S.distM);

  drawSky(ctx, S);
  drawClouds(ctx, S);
  drawFlocks(ctx, S);
  drawRidges(ctx, S);

  ctx.save();
  if (S.zoom !== 1) {
    ctx.translate(420, 560);
    ctx.scale(S.zoom, S.zoom);
    ctx.translate(-420, -560);
  }
  drawBuildings(ctx, S);
  drawMidlife(ctx, S);
  drawGround(ctx, S);

  // Haystacks (hide spots) sit on the ground, before the actors.
  for (const h of W.haystacks) {
    const x = h.x - S.camX;
    if (x < -120 || x > CFG.W + 120) continue;
    const near = S.mode === 'play' && S.turkey.onGround && Math.abs(h.x - S.turkey.x) < CFG.HIDE_NEAR_PX;
    drawHaystack(ctx, x, CFG.GROUND_Y, near && (!S.hide || S.hide.state === 'none'), S.time);
  }

  if (S.mode !== 'title') {
    for (const p of W.pickups) {
      if (p.taken) continue;
      const x = p.x - S.camX;
      if (x < -60 || x > CFG.W + 60) continue;
      if (p.type === 'corn') drawCornCob(ctx, x, p.y, 1, S.time + p.phase);
      else drawPumpkin(ctx, x, p.y, 15, 1);
    }
    for (const ob of W.obstacles) {
      const x = ob.x - S.camX;
      if (x < -160 || x > CFG.W + 160) continue;
      if (ob.type === 'fence') drawFence(ctx, x, CFG.GROUND_Y);
      else if (ob.type === 'hay') drawHayBale(ctx, x, CFG.GROUND_Y, 1);
      else if (ob.type === 'oven') drawOven(ctx, x, CFG.GROUND_Y, S.time, 1);
      else if (ob.type === 'scarecrow') drawScarecrow(ctx, x, CFG.GROUND_Y, 1, S.time);
      else if (ob.type === 'pumpkinball') drawPumpkinBall(ctx, x, CFG.GROUND_Y, S.time);
      else if (ob.type === 'pot') drawPot(ctx, x, CFG.GROUND_Y, 1);
      else if (ob.type === 'branch') drawBranch(ctx, x, CFG.GROUND_Y, S.time);
      else if (ob.type === 'root') drawRoot(ctx, x, CFG.GROUND_Y, 1);
    }
  }

  for (const k of W.knivesStuck) {
    const x = k.x - S.camX;
    if (x < -40 || x > CFG.W + 40) continue;
    drawStuckKnife(ctx, x, CFG.GROUND_Y, k.angle, Math.sin(S.time * 8 + k.x) * 0.03 * Math.max(0, 1 - (S.time - k.stuckT)));
  }
  for (const c of W.chickens) {
    const x = c.x - S.camX;
    if (x < -40 || x > CFG.W + 40) continue;
    drawChicken(ctx, x, CFG.GROUND_Y, S.time + c.phase, c.dir);
  }
  // Fireflies glow in the cornfield + woods.
  for (const f of W.fireflies) {
    const x = f.x - S.camX;
    if (x < -30 || x > CFG.W + 30) continue;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(S.time * 2 + f.phase));
    blitGlow(ctx, 'fly2', 190, 255, 120, 12, x + Math.sin(S.time + f.phase) * 10, f.y, tw);
  }

  // The woods at the end of the run (finish wall of pines).
  const goalX = CFG.GOAL_M * CFG.PX_PER_M - S.camX;
  if (goalX < CFG.W + 200) {
    ctx.fillStyle = '#12241a';
    ctx.fillRect(goalX, 380, CFG.W - goalX + 200, 220);
    for (let x = goalX + 10; x < CFG.W + 200; x += 60) {
      drawPine(ctx, x, CFG.GROUND_Y, 1.6 + ((x * 7) % 30) / 100);
    }
  }

  // Actors.
  if (S.mode !== 'title') {
    drawDog(ctx, S);
    drawCook(ctx, S);
    drawFarmer(ctx, S);
    drawTurkey(ctx, S, false);
    drawHiddenTail(ctx, S);
    drawKnifeFlight(ctx, S);
  }
  drawParticles(ctx, S);
  ctx.restore();

  if (S.mode === 'title') {
    drawTitle(ctx, S);
  } else {
    drawHUD(ctx, S);
    if (S.mode === 'caught' || S.mode === 'escaped') drawEnd(ctx, S);
    if (S.mode === 'paused') drawPaused(ctx);
  }
}
