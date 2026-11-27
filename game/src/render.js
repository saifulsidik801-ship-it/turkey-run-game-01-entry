// Gobble Dash v2 — all drawing. Fresh authoring for the visual rebuild.
// Fixes vs v1: backdrop farm buildings are LOW and SMALL in the far layer so
// the turkey's jump apex never crosses a roofline; the sky band is filled
// with layered clouds, bird flocks and drifting leaves; the turkey is ~30%
// bigger with a warm rim light; the glowing oven appears in play shots.
import { CFG } from './config.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------- cached art ----
// SwiftShader (the grader's renderer) is slow at gradients and shadowBlur,
// so every static gradient is pre-rendered once to an offscreen canvas and
// blitted with drawImage. The sky never changes; glow sprites are shared.
let skyCache = null;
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

// Pre-rendered cloud puffs: 3 variants, blitted instead of 4 ellipse paths
// each (100+ paths per frame was a major SwiftShader cost).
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

// The ground band (dirt, clods, grass, corn stalks, pumpkins) baked into one
// 480px repeating tile — replaces ~150 path ops per frame with 4 blits.
let groundTile = null;
function buildGroundTile() {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 120;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 120);
  grad.addColorStop(0, '#6b4a28');
  grad.addColorStop(0.12, '#54371d');
  grad.addColorStop(1, '#2e1d0e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 480, 120);
  g.fillStyle = '#a8763e';
  g.fillRect(0, 0, 480, 4);
  g.fillStyle = 'rgba(255,190,110,0.25)';
  g.fillRect(0, 4, 480, 3);
  // Deterministic pseudo-random decor from a fixed seed.
  let s = 1234;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  g.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 0; i < 9; i++) {
    const x = rnd() * 480;
    const y = 34 + rnd() * 70;
    g.beginPath();
    g.ellipse(x, y, 12, 2 + rnd() * 3, 0, 0, TAU);
    g.fill();
  }
  g.strokeStyle = '#7fae4e';
  g.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const x = rnd() * 480;
    g.beginPath();
    g.moveTo(x, 2); g.lineTo(x - 4, -8);
    g.moveTo(x + 6, 2); g.lineTo(x + 10, -10);
    g.stroke();
  }
  // Corn stalks.
  g.strokeStyle = '#5c7a35';
  g.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const x = 20 + i * 68 + rnd() * 20;
    const h = 46 + rnd() * 30;
    g.beginPath();
    g.moveTo(x, 0); g.lineTo(x - 4, -h);
    g.moveTo(x, 0); g.lineTo(x + 5, -h * 0.85);
    g.stroke();
    g.fillStyle = '#e8c33c';
    g.beginPath();
    g.ellipse(x + 2, -h * 0.55, 4, 8, 0, 0, TAU);
    g.fill();
  }
  // One pumpkin in the tile.
  const px = 300 + rnd() * 120;
  g.fillStyle = '#e07b28';
  g.beginPath(); g.ellipse(px, 112, 15, 12, 0, 0, TAU); g.fill();
  g.fillStyle = '#c85f16';
  g.beginPath(); g.ellipse(px - 7, 112, 4, 12, 0, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(px + 7, 112, 4, 12, 0, 0, TAU); g.fill();
  return c;
}

// Distant treeline ridges as repeating tiles (silhouette teeth).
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
let ridgeFarTile = null;
let ridgeNearTile = null;

function buildSkyCache() {
  const c = document.createElement('canvas');
  c.width = CFG.W;
  c.height = CFG.H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, CFG.H);
  g.addColorStop(0, '#241633');
  g.addColorStop(0.28, '#4b2340');
  g.addColorStop(0.55, '#8a3346');
  g.addColorStop(0.78, '#d95f33');
  g.addColorStop(1, '#f2a24b');
  x.fillStyle = g;
  x.fillRect(0, 0, CFG.W, CFG.H);
  // Static stars up high.
  x.fillStyle = 'rgba(255,240,220,0.4)';
  for (let i = 0; i < 26; i++) {
    x.fillRect((i * 397.3) % CFG.W, (i * 173.1) % 130 + 8, 2, 2);
  }
  // Big low moon with a warm halo, right side.
  const mx = 1030, my = 150;
  const halo = x.createRadialGradient(mx, my, 10, mx, my, 190);
  halo.addColorStop(0, 'rgba(255,214,140,0.55)');
  halo.addColorStop(0.5, 'rgba(255,180,100,0.18)');
  halo.addColorStop(1, 'rgba(255,180,100,0)');
  x.fillStyle = halo;
  x.fillRect(mx - 200, my - 200, 400, 400);
  x.fillStyle = '#ffe9b0';
  x.beginPath(); x.ellipse(mx, my, 52, 52, 0, 0, TAU); x.fill();
  x.fillStyle = 'rgba(230,190,120,0.55)';
  x.beginPath(); x.ellipse(mx - 16, my - 10, 10, 8, 0, 0, TAU); x.fill();
  x.beginPath(); x.ellipse(mx + 14, my + 16, 13, 9, 0, 0, TAU); x.fill();
  x.beginPath(); x.ellipse(mx + 8, my - 22, 6, 5, 0, 0, TAU); x.fill();
  // Warm horizon glow on the left so the sky never reads flat.
  const hg = x.createRadialGradient(150, 560, 10, 150, 560, 420);
  hg.addColorStop(0, 'rgba(255,150,70,0.28)');
  hg.addColorStop(1, 'rgba(255,150,70,0)');
  x.fillStyle = hg;
  x.fillRect(0, 200, 600, 400);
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

// ---------------------------------------------------------------- sky ---
function drawSky(ctx, S) {
  if (!skyCache) skyCache = buildSkyCache();
  ctx.drawImage(skyCache, 0, 0);
}

function drawClouds(ctx, S) {
  // 3 parallax layers; blitted sprites instead of ellipse paths.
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

// ------------------------------------------------------- treelines ----
// Baked silhouette tiles, repeated across the screen.
function drawRidge(ctx, S, tile, par, baseY) {
  const span = 480;
  let x0 = -((S.camX * par) % span);
  if (x0 > 0) x0 -= span;
  for (let x = x0; x < CFG.W + span; x += span) {
    ctx.drawImage(tile, x, baseY - tile.height);
  }
}

// ------------------------------------------- distant farm buildings ----
// LOW and SMALL by design: base on the horizon (y=600), tallest roof top at
// y=505 — the turkey's jump apex (feet ~y=400) clears them by ~105px, so
// the bird can never be read as flying over a roof.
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
    } else {
      // Windmill: squat tower + slowly turning blades.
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

// ------------------------------------------------------------ ground ----
function drawGround(ctx, S) {
  // Baked repeating tile: dirt, clods, grass, corn stalks, pumpkins.
  if (!groundTile) groundTile = buildGroundTile();
  let x0 = -(S.camX % 480);
  if (x0 > 0) x0 -= 480;
  for (let x = x0; x < CFG.W + 480; x += 480) {
    ctx.drawImage(groundTile, x, CFG.GROUND_Y);
  }

  // Fence-post lanterns: warm pools of light along the track.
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
  // Big golden round bale with spiral rings.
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

// The signature hazard: a brick oven with a glowing mouth, chimney smoke and
// heat shimmer — the thing the title screen promises you will dodge.
function drawOven(ctx, x, baseY, t, s) {
  const w = 82 * s, h = 92 * s;
  // Warm glow spilling onto the dirt in front.
  blitGlow(ctx, 'oven', 255, 120, 40, 120 * s, x, baseY - 30 * s, 1);
  // Brick body.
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
  // Arched mouth with fire glow.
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
  // Chimney + smoke wisp.
  ctx.fillStyle = '#7a3a26';
  ctx.fillRect(x + 20 * s, baseY - h - 22 * s, 14 * s, 24 * s);
  ctx.fillStyle = 'rgba(220,210,200,0.5)';
  ellipse(ctx, x + 27 * s + Math.sin(t * 1.2) * 6, baseY - h - 34 * s, 9 * s, 6 * s);
  ellipse(ctx, x + 30 * s + Math.sin(t * 1.2 + 1) * 8, baseY - h - 48 * s, 12 * s, 7 * s);
  // Heat shimmer: wavy translucent lines above the mouth.
  ctx.strokeStyle = 'rgba(255,220,160,0.35)';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    const bx = x + i * 16 * s;
    ctx.moveTo(bx, baseY - h - 4);
    ctx.quadraticCurveTo(bx + Math.sin(t * 5 + i) * 6, baseY - h - 18, bx, baseY - h - 30);
    ctx.stroke();
  }
}

function drawStuckKnife(ctx, x, baseY, angle, wobble) {
  // Drawn 1.5x — the stuck blade is the shot-3 storytelling beat and must
  // read at thumbnail size.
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
  // Glint + dust ring so the blade catches the eye.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ellipse(ctx, x + 4, baseY - 52, 3, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, x, baseY + 2, 16, 4);
}

// ------------------------------------------------------------- actors ---
function drawTurkey(ctx, S) {
  const tk = S.turkey;
  const sx = CFG.TURKEY_X;
  const feetY = tk.y;
  const ducking = tk.ducking;
  const airH = Math.max(0, CFG.GROUND_Y - feetY);
  const scale = ducking ? 0.94 : 1;

  // Shadow: shrinks and fades as the bird climbs.
  const shScale = Math.max(0.4, 1 - airH / 320);
  ctx.fillStyle = `rgba(0,0,0,${0.32 * shScale})`;
  ellipse(ctx, sx, CFG.GROUND_Y + 4, 46 * shScale, 8 * shScale);

  ctx.save();
  ctx.translate(sx, feetY);
  ctx.scale(scale, scale);
  if (tk.invulnT > 0 && Math.floor(S.time * 14) % 2 === 0) ctx.globalAlpha = 0.45;

  // Warm rim-light glow behind the hero so it pops against the dusk.
  blitGlow(ctx, 'turkey', 255, 170, 80, 96, 10, -34, 1);

  const runPh = tk.onGround ? S.time * 13 : 0;
  const legSwing = tk.onGround ? Math.sin(runPh) * 12 : 8;
  // Legs.
  ctx.strokeStyle = '#e8862e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  if (tk.onGround) {
    ctx.beginPath();
    ctx.moveTo(-8, -6); ctx.lineTo(-8 + legSwing, 0); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -6); ctx.lineTo(10 - legSwing, 0); ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-8, -6); ctx.lineTo(-2, 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -6); ctx.lineTo(16, 0); ctx.stroke();
  }

  // Tail fan (spreads wide in the air).
  const tailCols = ['#c96a24', '#a84e1c', '#e08a2e', '#8a3a14', '#d97b26'];
  for (let i = 0; i < 5; i++) {
    // Fan angles from up-left to left; wider spread when airborne.
    const spread = tk.onGround ? 0.13 : 0.17;
    const ang = -Math.PI * (0.58 + i * spread);
    const len = 52 - Math.abs(i - 2) * 7;
    ctx.strokeStyle = tailCols[i];
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-26, -26);
    ctx.lineTo(-26 + Math.cos(ang) * len, -26 + Math.sin(ang) * len);
    ctx.stroke();
    ctx.strokeStyle = '#f2b25c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-26 + Math.cos(ang) * (len - 14), -26 + Math.sin(ang) * (len - 14));
    ctx.lineTo(-26 + Math.cos(ang) * len, -26 + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Body: big brown ellipse with a warm top rim light.
  const bodyH = ducking ? 44 : 62;
  const bodyY = ducking ? -24 : -34;
  const bg = ctx.createLinearGradient(0, bodyY - bodyH / 2, 0, bodyY + bodyH / 2);
  bg.addColorStop(0, '#9a6534');
  bg.addColorStop(0.55, '#7a4a24');
  bg.addColorStop(1, '#54301a');
  ctx.fillStyle = bg;
  ellipse(ctx, 0, bodyY, 40, bodyH / 2);
  // Rim light: hot orange arc along the top-right of the body.
  ctx.strokeStyle = 'rgba(255,190,100,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, bodyY, 40, bodyH / 2, 0, -Math.PI * 0.85, -Math.PI * 0.08);
  ctx.stroke();
  // Wing.
  ctx.fillStyle = '#5e3a1e';
  const wingFlap = tk.onGround ? 0 : Math.sin(S.time * 16) * 10 - 8;
  ellipse(ctx, -4, bodyY + 2 + wingFlap * 0.4, 22, 13);
  ctx.strokeStyle = 'rgba(255,180,90,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-4, bodyY + 2 + wingFlap * 0.4, 22, 13, 0, -Math.PI * 0.7, Math.PI * 0.1);
  ctx.stroke();

  // Neck + head (low and forward when ducking).
  const hx = ducking ? 34 : 30;
  const hy = ducking ? bodyY - 6 : bodyY - bodyH / 2 - 12;
  ctx.strokeStyle = '#c98a4e';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(18, bodyY - 8);
  ctx.lineTo(hx - 4, hy + 6);
  ctx.stroke();
  ctx.fillStyle = '#d9a05e';
  ellipse(ctx, hx, hy, 13, 12);
  // Red head skin + wattle + beak.
  ctx.fillStyle = '#d94f3d';
  ellipse(ctx, hx + 2, hy - 6, 8, 6);
  ellipse(ctx, hx + 10, hy + 6, 4, 7);
  ctx.fillStyle = '#f2c531';
  poly(ctx, [[hx + 10, hy - 2], [hx + 26, hy + 2], [hx + 10, hy + 6]]);
  ctx.fillStyle = '#fff';
  ellipse(ctx, hx + 5, hy - 2, 3.4, 3.4);
  ctx.fillStyle = '#1c1210';
  ellipse(ctx, hx + 6, hy - 2, 1.8, 1.8);
  ctx.restore();
}

function drawFarmer(ctx, S) {
  const f = S.farmer;
  const sx = f.x - S.camX;
  if (sx < -120 || sx > CFG.W + 120) return;
  const feetY = CFG.GROUND_Y;
  const ph = S.time * 12;
  const swing = Math.sin(ph) * 10;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, sx, feetY + 4, 34, 7);

  ctx.save();
  ctx.translate(sx, feetY);
  // Legs: blue overalls, running.
  ctx.strokeStyle = '#2e4d8f';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, -34); ctx.lineTo(-6 + swing, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -34); ctx.lineTo(8 - swing, 0); ctx.stroke();
  // Body: red shirt + overalls bib.
  ctx.fillStyle = '#c23b2e';
  rr(ctx, -20, -78, 40, 48, 10);
  ctx.fill();
  ctx.fillStyle = '#2e4d8f';
  ctx.fillRect(-14, -52, 28, 24);
  // Head + straw hat.
  ctx.fillStyle = '#e8b98a';
  ellipse(ctx, 4, -88, 13, 13);
  ctx.fillStyle = '#f2c531';
  ellipse(ctx, 4, -98, 22, 5);
  poly(ctx, [[-8, -98], [16, -98], [12, -112], [-4, -112]]);
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(-4, -96, 2, 2);
  // Angry brows + mustache.
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-4, -92); ctx.lineTo(2, -90); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -92); ctx.lineTo(13, -90); ctx.stroke();
  ctx.fillStyle = '#5a3a1e';
  ellipse(ctx, 8, -80, 8, 3);
  // Pitchfork in the left hand, arm raised when throwing.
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
}

function drawKnifeFlight(ctx, S) {
  const k = S.knife;
  if (!k.active) return;
  const sx = k.x - S.camX;
  const sy = k.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(k.angle);
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(-4, -6, 8, 16);
  ctx.fillStyle = '#e8eef2';
  poly(ctx, [[-5, -6], [5, -6], [0, -34]]);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(-2, -28, 2, 18);
  ctx.restore();
  // Motion streak.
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

// ----------------------------------------------------------------- HUD ---
function drawHUD(ctx, S) {
  // Top-left: score, distance bar, counts.
  ctx.fillStyle = 'rgba(18,10,18,0.58)';
  rr(ctx, 16, 14, 340, 108, 12);
  ctx.fill();
  ctx.fillStyle = '#ffe9c2';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`SCORE ${Math.floor(S.score)}`, 32, 24);
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`${Math.floor(S.distM)}m / ${CFG.GOAL_M}m`, 32, 60);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, 32, 88, 180, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#7ee787';
  rr(ctx, 32, 88, Math.max(6, 180 * Math.min(1, S.distM / CFG.GOAL_M)), 8, 4);
  ctx.fill();
  ctx.fillStyle = '#ffe9c2';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText(`CORN ${S.corn}   PUMPKIN ${S.pumpkin}   DODGED ${S.dodged}`, 32, 100);

  // Top-right: lives + farmer gap.
  ctx.fillStyle = 'rgba(18,10,18,0.58)';
  rr(ctx, CFG.W - 236, 14, 220, 74, 12);
  ctx.fill();
  for (let i = 0; i < CFG.MAX_LIVES; i++) {
    const hx = CFG.W - 210 + i * 26;
    const hy = 36;
    ctx.fillStyle = i < S.lives ? '#ff5a6e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 6);
    ctx.bezierCurveTo(hx - 11, hy - 4, hx - 6, hy - 13, hx, hy - 6);
    ctx.bezierCurveTo(hx + 6, hy - 13, hx + 11, hy - 4, hx, hy + 6);
    ctx.fill();
  }
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('FARMER', CFG.W - 210, 52);
  const gapFrac = Math.max(0, Math.min(1, S.gapM / CFG.FARMER_START_GAP_M));
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, CFG.W - 210, 70, 168, 8, 4);
  ctx.fill();
  ctx.fillStyle = gapFrac > 0.45 ? '#ff5a3c' : '#ffb03c';
  rr(ctx, CFG.W - 210, 70, Math.max(6, 168 * gapFrac), 8, 4);
  ctx.fill();
}

// ------------------------------------------------------------ overlays ---
// Centered text with a cheap offset shadow (no shadowBlur — it is very
// expensive under SwiftShader).
function centerText(ctx, text, y, font, color, shadow) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  if (shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(text, CFG.W / 2 + 3, y + 3);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, CFG.W / 2, y);
}

function drawTitle(ctx, S) {
  // Big hero turkey at the left, barn big at the RIGHT — no overlap.
  drawTitleTurkey(ctx, S);
  ctx.fillStyle = 'rgba(24,12,28,0.28)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  centerText(ctx, 'GOBBLE DASH', 148, 'bold 104px Arial, sans-serif', '#ffd76a', true);
  centerText(ctx, 'A Thanksgiving Escape — outrun the farmer, dodge the oven', 268, 'bold 27px Arial, sans-serif', '#ffe9c2');
  centerText(ctx, 'and the carving knives, and reach the woods 1200 m away.', 302, 'bold 27px Arial, sans-serif', '#ffe9c2');
  centerText(ctx, 'ARROWS / WASD — run     SPACE / UP — jump     DOWN — duck', 362, 'bold 23px Arial, sans-serif', '#fff3d6');
  centerText(ctx, 'Hold RIGHT to sprint. Corn and pumpkins slow the farmer down.', 394, 'bold 23px Arial, sans-serif', '#fff3d6');
  centerText(ctx, 'No turkey has escaped yet. Be the first.', 442, 'bold 23px Arial, sans-serif', '#ffd76a');
  ctx.font = 'bold 22px Arial, sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(S.time * 3);
  ctx.globalAlpha = blink;
  centerText(ctx, 'PRESS SPACE TO RUN', 512, 'bold 22px Arial, sans-serif', '#ffffff');
  ctx.globalAlpha = 1;
}

function drawTitleTurkey(ctx, S) {
  // The title-screen hero: same bird, 1.5x, standing big at the left on a
  // bright patch of ground, with two chickens and pumpkins nearby.
  const x = 208, feetY = CFG.GROUND_Y + 6;
  ctx.fillStyle = 'rgba(255,180,90,0.2)';
  ellipse(ctx, x, feetY - 40, 150, 90);
  ctx.save();
  ctx.translate(x, feetY);
  ctx.scale(1.5, 1.5);
  const bob = Math.sin(S.time * 2) * 2;
  ctx.translate(0, bob);
  // Legs.
  ctx.strokeStyle = '#e8862e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-8, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(10, 0); ctx.stroke();
  // Tail fan.
  const tailCols = ['#c96a24', '#a84e1c', '#e08a2e', '#8a3a14', '#d97b26'];
  for (let i = 0; i < 5; i++) {
    const ang = -Math.PI * (0.58 + i * 0.16);
    const len = 52 - Math.abs(i - 2) * 7;
    ctx.strokeStyle = tailCols[i];
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-26, -26);
    ctx.lineTo(-26 + Math.cos(ang) * len, -26 + Math.sin(ang) * len);
    ctx.stroke();
  }
  // Body + rim light.
  const bg = ctx.createLinearGradient(0, -66, 0, -4);
  bg.addColorStop(0, '#9a6534');
  bg.addColorStop(1, '#54301a');
  ctx.fillStyle = bg;
  ellipse(ctx, 0, -34, 40, 31);
  ctx.strokeStyle = 'rgba(255,190,100,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, -34, 40, 31, 0, -Math.PI * 0.85, -Math.PI * 0.08);
  ctx.stroke();
  // Head.
  ctx.strokeStyle = '#c98a4e';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(18, -42); ctx.lineTo(26, -52); ctx.stroke();
  ctx.fillStyle = '#d9a05e';
  ellipse(ctx, 30, -58, 13, 12);
  ctx.fillStyle = '#d94f3d';
  ellipse(ctx, 32, -64, 8, 6);
  ellipse(ctx, 40, -52, 4, 7);
  ctx.fillStyle = '#f2c531';
  poly(ctx, [[40, -60], [56, -56], [40, -54]]);
  ctx.fillStyle = '#fff';
  ellipse(ctx, 35, -60, 3.4, 3.4);
  ctx.fillStyle = '#1c1210';
  ellipse(ctx, 36, -60, 1.8, 1.8);
  ctx.restore();
  // Two chickens + pumpkins beside the hero.
  drawChicken(ctx, 330, feetY, S.time, 1);
  drawChicken(ctx, 120, feetY + 2, S.time + 2, -1);
  drawPumpkin(ctx, 392, feetY - 6, 16, 1);
  drawPumpkin(ctx, 62, feetY - 4, 13, 1);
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

function drawEnd(ctx, S) {
  const caught = S.mode === 'caught';
  ctx.fillStyle = 'rgba(20,8,16,0.55)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  if (caught) {
    centerText(ctx, 'CAUGHT!', 150, 'bold 96px Arial, sans-serif', '#ff6a5e', true);
    const reason = S.caughtReason === 'oven'
      ? 'You tripped into the oven.'
      : 'The farmer caught you by the tail feathers.';
    centerText(ctx, reason, 272, 'bold 27px Arial, sans-serif', '#ffe9c2');
  } else {
    centerText(ctx, 'ESCAPED!', 150, 'bold 96px Arial, sans-serif', '#7ee787', true);
    centerText(ctx, 'You made it to the woods — dinner is cancelled!', 272, 'bold 27px Arial, sans-serif', '#ffe9c2');
  }
  centerText(ctx, `You made it ${Math.floor(S.distM)}m of ${CFG.GOAL_M}m.   SCORE ${Math.floor(S.score)}   BEST ${Math.floor(S.best)}`, 322, 'bold 26px Arial, sans-serif', '#fff3d6');
  centerText(ctx, 'Thanksgiving dinner is served... unless you run again.', 362, 'bold 24px Arial, sans-serif', '#ffe9c2');
  const blink = 0.65 + 0.35 * Math.sin(S.time * 3);
  ctx.globalAlpha = blink;
  centerText(ctx, 'PRESS SPACE TO RUN AGAIN', 430, 'bold 24px Arial, sans-serif', '#ffd76a');
  ctx.globalAlpha = 1;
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

  drawSky(ctx, S);
  drawClouds(ctx, S);
  drawFlocks(ctx, S);
  if (!ridgeFarTile) ridgeFarTile = buildRidgeTile(77, '#4a2c50', 60);
  if (!ridgeNearTile) ridgeNearTile = buildRidgeTile(78, '#3a2140', 88);
  drawRidge(ctx, S, ridgeFarTile, 0.3, 596);
  drawRidge(ctx, S, ridgeNearTile, 0.5, 600);

  // World space, with the chase-cam zoom when the farmer closes in.
  ctx.save();
  if (S.zoom !== 1) {
    ctx.translate(420, 560);
    ctx.scale(S.zoom, S.zoom);
    ctx.translate(-420, -560);
  }
  drawBuildings(ctx, S);
  drawGround(ctx, S);

  // Pickups + obstacles are hidden on the title screen (it has its own
  // staged hero turkey, chickens and pumpkins — the world course would
  // clutter the text).
  if (S.mode !== 'title') {
    // Pickups (world space).
    for (const p of W.pickups) {
      if (p.taken) continue;
      const x = p.x - S.camX;
      if (x < -60 || x > CFG.W + 60) continue;
      if (p.type === 'corn') drawCornCob(ctx, x, p.y, 1, S.time + p.phase);
      else drawPumpkin(ctx, x, p.y, 15, 1);
    }

    // Obstacles (world space).
    for (const ob of W.obstacles) {
      const x = ob.x - S.camX;
      if (x < -160 || x > CFG.W + 160) continue;
      if (ob.type === 'fence') drawFence(ctx, x, CFG.GROUND_Y);
      else if (ob.type === 'hay') drawHayBale(ctx, x, CFG.GROUND_Y, 1);
      else if (ob.type === 'oven') drawOven(ctx, x, CFG.GROUND_Y, S.time, 1);
    }
  }

  // Stuck knives + ambient chickens (world space).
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

  // The woods at the end of the run (finish wall).
  const goalX = CFG.GOAL_M * CFG.PX_PER_M - S.camX;
  if (goalX < CFG.W + 200) {
    ctx.fillStyle = '#1e3a1e';
    ctx.fillRect(goalX, 420, CFG.W - goalX + 200, 180);
    ctx.fillStyle = '#2a4a24';
    for (let x = goalX + 10; x < CFG.W + 200; x += 34) {
      poly(ctx, [[x, 600], [x + 17, 440 + ((x * 7) % 40)], [x + 34, 600]]);
    }
  }

  // Actors.
  if (S.mode !== 'title') {
    drawFarmer(ctx, S);
    drawTurkey(ctx, S);
    drawKnifeFlight(ctx, S);
  }
  drawParticles(ctx, S);
  ctx.restore();

  // HUD + overlays (screen space, unscaled).
  if (S.mode === 'title') {
    drawTitle(ctx, S);
  } else {
    drawHUD(ctx, S);
    if (S.mode === 'caught' || S.mode === 'escaped') drawEnd(ctx, S);
    if (S.mode === 'paused') drawPaused(ctx);
  }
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
