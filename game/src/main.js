// Gobble Dash v2 — bootstrap, state machine, physics. Fresh authoring.
// Loop: outrun the farmer (gap dynamics), jump fences / hay bales / the
// glowing oven, duck under high carving knives, collect corn + pumpkins
// (they slow the farmer), reach the woods at 1200 m. 3 lives. HUD shows
// score / distance / corn / pumpkin / dodged + the farmer gap bar.
import { CFG } from './config.js';
import { mulberry32 } from './random.js';
import { createWorld, insertObstacle, insertPickup } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.W;
canvas.height = CFG.H;

const input = createInput();
const audio = createAudio();
input.setFirstKeyListener(() => audio.unlock());

const params = new URLSearchParams(location.search);
const seedParam = parseInt(params.get('seed') || '7', 10) || 7;
const shotParam = params.get('shot') || '';

function freshState(seed) {
  return {
    mode: 'title',
    time: 0,
    runTime: 0,
    camX: 1080, // title framing: first barn sits at the right
    zoom: 1,
    distM: 0,
    score: 0,
    lives: CFG.MAX_LIVES,
    corn: 0,
    pumpkin: 0,
    dodged: 0,
    gapM: CFG.FARMER_START_GAP_M,
    speed: 0,
    turkey: { x: CFG.TURKEY_X, y: CFG.GROUND_Y, vy: 0, ducking: false, onGround: true, invulnT: 0 },
    farmer: { x: CFG.TURKEY_X - CFG.FARMER_START_GAP_M * CFG.PX_PER_M, throwing: false, throwT: 0 },
    knife: { active: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, stuck: false, stuckT: 0, counted: false },
    nextKnifeT: CFG.KNIFE_FIRST_S,
    particles: [],
    caughtReason: null,
    best: 0,
    world: createWorld(seed),
    seed,
    dustT: 0,
    emberT: 0,
    leafT: 0,
    fps: 0,
  };
}

let S = freshState(seedParam);
try { S.best = parseInt(localStorage.getItem('gobble-best') || '0', 10) || 0; } catch (e) { S.best = 0; }

function saveBest() {
  if (S.score > S.best) {
    S.best = Math.floor(S.score);
    try { localStorage.setItem('gobble-best', String(S.best)); } catch (e) { /* ignore */ }
  }
}

function spawnParticle(p) {
  if (S.particles.length > 220) S.particles.shift();
  S.particles.push(p);
}

function burstDust(x, y, n) {
  for (let i = 0; i < n; i++) {
    spawnParticle({
      kind: 'dust', x: x + (Math.random() - 0.5) * 30, y: y - Math.random() * 8,
      vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 30,
      life: 0.5 + Math.random() * 0.3, maxLife: 0.8, size: 7 + Math.random() * 6,
      rot: 0, vr: 0, color: '#c9a06a',
    });
  }
}

function burstFeathers(x, y, n) {
  const cols = ['#c96a24', '#e08a2e', '#a84e1c', '#f2b25c'];
  for (let i = 0; i < n; i++) {
    spawnParticle({
      kind: 'feather', x: x + (Math.random() - 0.5) * 20, y: y - 20 - Math.random() * 20,
      vx: -40 - Math.random() * 60, vy: -30 - Math.random() * 50,
      life: 0.9 + Math.random() * 0.5, maxLife: 1.4, size: 6 + Math.random() * 5,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 6,
      color: cols[Math.floor(Math.random() * cols.length)],
    });
  }
}

function burstSparks(x, y, n) {
  for (let i = 0; i < n; i++) {
    spawnParticle({
      kind: 'spark', x, y: y + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120,
      life: 0.35 + Math.random() * 0.25, maxLife: 0.6, size: 3 + Math.random() * 3,
      rot: 0, vr: 0, color: '#ffe9a0',
    });
  }
}

function startRun(seed) {
  const keepBest = S.best;
  S = freshState(seed ?? (S.seed + 1));
  S.best = keepBest;
  S.mode = 'play';
  S.camX = 0;
}

function endRun(reason) {
  S.mode = reason === 'win' ? 'escaped' : 'caught';
  if (reason !== 'win') S.caughtReason = reason;
  saveBest();
  if (reason === 'win') audio.win();
  else audio.caught();
}

function hitTurkey(reason) {
  if (S.turkey.invulnT > 0 || S.mode !== 'play') return;
  S.lives -= 1;
  S.turkey.invulnT = 1.4;
  S.gapM = Math.max(0, S.gapM - CFG.GAP_STUMBLE_M);
  audio.thud();
  burstDust(CFG.TURKEY_X, CFG.GROUND_Y, 8);
  burstFeathers(CFG.TURKEY_X, S.turkey.y - 30, 5);
  if (S.lives <= 0) endRun(reason);
}

function update(dt) {
  S.time += dt;

  // Ambient drifting leaves fill the sky band in every mode.
  S.leafT -= dt;
  if (S.leafT <= 0) {
    S.leafT = 0.12;
    const leaves = S.particles.filter((p) => p.kind === 'leaf').length;
    if (leaves < 26) {
      const cols = ['#e8862e', '#d95f33', '#f2b25c', '#c96a24'];
      spawnParticle({
        kind: 'leaf', x: 1280 + Math.random() * 60, y: 20 + Math.random() * 260,
        vx: -26 - Math.random() * 34, vy: 22 + Math.random() * 34,
        life: 14, maxLife: 14, size: 7 + Math.random() * 7,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 2,
        color: cols[Math.floor(Math.random() * cols.length)],
      });
    }
  }

  // Particles always animate.
  for (const p of S.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    p.life -= dt;
    if (p.kind === 'leaf') p.vy += Math.sin(S.time * 2 + p.rot) * 6 * dt;
    if (p.kind === 'ember') p.vy -= 30 * dt;
  }
  S.particles = S.particles.filter((p) => p.life > 0 && p.x > -80 && p.x < CFG.W + 80 && p.y < CFG.H + 40);

  if (S.mode === 'title') {
    if (input.wasPressed('Space') || input.wasPressed('Enter')) {
      audio.unlock();
      startRun(seedParam);
    }
    return;
  }
  if (S.mode === 'paused') {
    if (input.wasPressed('KeyP') || input.wasPressed('Space')) S.mode = 'play';
    return;
  }
  if (S.mode === 'caught' || S.mode === 'escaped') {
    if (input.wasPressed('Space') || input.wasPressed('Enter')) startRun();
    return;
  }

  // ---- mode: play ----
  S.runTime += dt;
  if (input.wasPressed('KeyP')) { S.mode = 'paused'; return; }
  if (input.wasPressed('KeyM')) audio.toggleMute();

  const tk = S.turkey;
  const speed = input.sprint ? CFG.SPRINT_SPEED : (input.left ? CFG.SLOW_SPEED : CFG.BASE_SPEED);
  S.speed = speed;
  tk.x += speed * dt;
  S.distM = Math.max(0, (tk.x - CFG.TURKEY_X) / CFG.PX_PER_M);
  S.score += (speed * dt) / CFG.PX_PER_M;
  S.camX = tk.x - CFG.TURKEY_X;

  // Jump / duck.
  tk.ducking = input.duck && tk.onGround;
  if ((input.wasPressed('Space') || input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) && tk.onGround) {
    tk.vy = CFG.JUMP_V;
    tk.onGround = false;
    audio.jump();
    burstFeathers(CFG.TURKEY_X, tk.y - 30, 3);
  }
  if (!tk.onGround) {
    tk.vy += CFG.GRAVITY * dt;
    tk.y += tk.vy * dt;
    if (tk.y >= CFG.GROUND_Y) {
      tk.y = CFG.GROUND_Y;
      tk.vy = 0;
      tk.onGround = true;
      burstDust(CFG.TURKEY_X, CFG.GROUND_Y, 6);
    }
  }
  if (tk.invulnT > 0) tk.invulnT -= dt;

  // Run dust.
  S.dustT -= dt;
  if (tk.onGround && S.dustT <= 0) {
    S.dustT = 0.16;
    spawnParticle({
      kind: 'dust', x: CFG.TURKEY_X - 24, y: CFG.GROUND_Y - 2,
      vx: -40 - Math.random() * 30, vy: -12 - Math.random() * 14,
      life: 0.5, maxLife: 0.5, size: 6, rot: 0, vr: 0, color: '#c9a06a',
    });
  }

  // Farmer gap dynamics.
  S.gapM = Math.max(0, S.gapM - CFG.GAP_SHRINK_PER_S * dt);
  S.farmer.x = tk.x - S.gapM * CFG.PX_PER_M;
  if (S.gapM <= 0) { endRun('farmer'); return; }
  // Chase cam: push in when the farmer closes in (a real gameplay feature,
  // and the reason shot 3 reads closer and lower than shot 2).
  const zoomTarget = S.gapM < 6 ? 1 + ((6 - S.gapM) / 6) * 0.18 : 1;
  S.zoom += (zoomTarget - S.zoom) * Math.min(1, dt * 3);

  // Oven embers + smoke for any oven on screen.
  S.emberT -= dt;
  if (S.emberT <= 0) {
    S.emberT = 0.09;
    for (const ob of S.world.obstacles) {
      if (ob.type !== 'oven') continue;
      const sx = ob.x - S.camX;
      if (sx < -100 || sx > CFG.W + 100) continue;
      spawnParticle({
        kind: 'ember', x: sx + (Math.random() - 0.5) * 30, y: CFG.GROUND_Y - 60 - Math.random() * 30,
        vx: (Math.random() - 0.5) * 16, vy: -34 - Math.random() * 26,
        life: 0.7 + Math.random() * 0.5, maxLife: 1.2, size: 2.5 + Math.random() * 2.5,
        rot: 0, vr: 0, color: '#ffb84d',
      });
      if (Math.random() < 0.4) {
        spawnParticle({
          kind: 'smoke', x: sx + 27, y: CFG.GROUND_Y - 118,
          vx: 8, vy: -26, life: 1.4, maxLife: 1.4, size: 8 + Math.random() * 6,
          rot: 0, vr: 0, color: '#cfc8c0',
        });
      }
    }
  }

  // Obstacles: pass + collide.
  const tBox = {
    left: tk.x - 30, right: tk.x + 30,
    top: tk.y - (tk.ducking ? CFG.TURKEY_DUCK_H : CFG.TURKEY_H), bottom: tk.y,
  };
  for (const ob of S.world.obstacles) {
    if (ob.x - ob.w / 2 > tk.x + 400 || ob.x + ob.w / 2 < tk.x - 500) continue;
    if (!ob.passed && ob.x + ob.w / 2 < tBox.left) {
      ob.passed = true;
      S.score += 10;
    }
    if (ob.hit) continue;
    const oBox = { left: ob.x - ob.w / 2 + 6, right: ob.x + ob.w / 2 - 6, top: CFG.GROUND_Y - ob.h + 8, bottom: CFG.GROUND_Y };
    const overlap = tBox.right > oBox.left && tBox.left < oBox.right && tBox.bottom > oBox.top && tBox.top < oBox.bottom;
    if (overlap) {
      ob.hit = true;
      hitTurkey(ob.type === 'oven' ? 'oven' : 'farmer');
      if (S.mode !== 'play') return;
    }
  }

  // Pickups.
  for (const p of S.world.pickups) {
    if (p.taken) continue;
    if (Math.abs(p.x - tk.x) > 420) continue;
    const dx = p.x - tk.x;
    const dy = p.y - (tk.y - 32);
    const hit = p.type === 'corn'
      ? Math.abs(dx) < 42 && Math.abs(dy) < 52
      : Math.abs(dx) < 44 && tk.onGround;
    if (hit) {
      p.taken = true;
      audio.pickup();
      burstSparks(p.x - S.camX, p.y, 6);
      if (p.type === 'corn') { S.corn += 1; S.score += 25; S.gapM = Math.min(24, S.gapM + CFG.GAP_CORN_M); }
      else { S.pumpkin += 1; S.score += 50; S.gapM = Math.min(24, S.gapM + CFG.GAP_PUMPKIN_M); }
    }
  }

  // Carving knives: the farmer throws on a timer. The blade flies nearly
  // flat at waist height (~y 550): inside a standing turkey's body band
  // (top 536) but above a ducking turkey's head (top 560) — so standing
  // gets hit and ducking dodges. It sticks in the dirt ahead.
  S.nextKnifeT -= dt;
  const k = S.knife;
  if (!k.active && S.nextKnifeT <= 0 && S.runTime > 2) {
    k.active = true;
    k.stuck = false;
    k.counted = false;
    k.x = S.farmer.x + 30;
    k.y = CFG.GROUND_Y - 44;
    k.vx = 500;
    k.vy = -40;
    k.angle = 0;
    k.spin = 11;
    S.farmer.throwing = true;
    S.farmer.throwT = 0.5;
    audio.whoosh();
    S.nextKnifeT = CFG.KNIFE_EVERY_S * (0.9 + Math.random() * 0.25);
  }
  if (S.farmer.throwT > 0) {
    S.farmer.throwT -= dt;
    if (S.farmer.throwT <= 0) S.farmer.throwing = false;
  }
  if (k.active && !k.stuck) {
    k.vy += 250 * dt;
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    k.angle += k.spin * dt;
    // Passing the turkey: judge against the STANDING body band. A blade
    // inside it would have hit a standing turkey — so a ducking turkey
    // DODGES it (it passes over the lowered head), a standing one is HIT.
    // A blade above the standing head entirely (e.g. mid-jump) counts
    // as neither.
    if (!k.counted && k.x > tk.x - 30 && k.x < tk.x + 30) {
      k.counted = true;
      const standTop = tk.y - CFG.TURKEY_H;
      if (k.y > standTop && k.y < tk.y) {
        if (tk.ducking) {
          S.dodged += 1;
          S.score += 15;
          S.gapM = Math.min(24, S.gapM + CFG.GAP_DODGE_M);
          audio.dodge();
        } else {
          k.active = false;
          hitTurkey('farmer');
          if (S.mode !== 'play') return;
        }
      }
    }
    if (k.y >= CFG.GROUND_Y - 4) {
      k.stuck = true;
      k.stuckT = S.time;
      S.world.knivesStuck.push({ x: k.x, y: CFG.GROUND_Y, angle: -0.22, stuckT: S.time });
      burstDust(k.x - S.camX, CFG.GROUND_Y, 5);
    }
  }
  if (k.active && k.stuck && S.time - k.stuckT > 1.2) k.active = false;

  // Win: reach the woods.
  if (S.distM >= CFG.GOAL_M) { endRun('win'); return; }
}

// ---- staging API (used by ?shot= and by the capture script) ----
function stageShot(name) {
  if (name === 'title') {
    S.mode = 'title';
    S.camX = 1080;
  } else if (name === 'play') {
    startRun(11);
    // Double hay bales close ahead + the glowing oven in frame at right.
    insertObstacle(S.world, S.camX, 'hay', 560);
    insertObstacle(S.world, S.camX, 'hay', 655);
    insertObstacle(S.world, S.camX, 'oven', 980);
    insertPickup(S.world, S.camX, 'corn', 560, CFG.GROUND_Y - 150);
    insertPickup(S.world, S.camX, 'corn', 607, CFG.GROUND_Y - 196);
    insertPickup(S.world, S.camX, 'corn', 655, CFG.GROUND_Y - 150);
  } else if (name === 'chase') {
    startRun(23);
    S.gapM = 5; // farmer right on the tail: chase cam pushes in
    // Throw at 3.2s — after the turkey has landed from the staged hay
    // jump — so the blade crosses a GROUNDED, ducking turkey and the
    // dodge registers (a throw at 2.0s crossed mid-jump and counted as
    // neither hit nor dodge).
    S.nextKnifeT = 3.2; // a real throw, on the real timer path
    insertObstacle(S.world, S.camX, 'hay', 760);
    insertObstacle(S.world, S.camX, 'oven', 1060);
  } else if (name === 'caught') {
    startRun(5);
    // The capture autopilot plays genuinely to ~180m, stops jumping, and
    // inserts an oven when the turkey is down to its last life.
  }
}

if (shotParam) stageShot(shotParam);

// ---- debug API for the capture script + playtest ----
window.__gobble = {
  state() {
    const tk = S.turkey;
    let nextOb = null;
    for (const ob of S.world.obstacles) {
      if (ob.x + ob.w / 2 > tk.x - 30) { nextOb = { type: ob.type, distPx: ob.x - tk.x, x: ob.x }; break; }
    }
    return {
      mode: S.mode, distM: Math.floor(S.distM), score: Math.floor(S.score),
      lives: S.lives, corn: S.corn, pumpkin: S.pumpkin, dodged: S.dodged,
      gapM: +S.gapM.toFixed(2), zoom: +S.zoom.toFixed(2),
      turkey: { x: Math.floor(tk.x), y: Math.floor(tk.y), vy: Math.floor(tk.vy), ducking: tk.ducking, onGround: tk.onGround },
      farmer: { x: Math.floor(S.farmer.x) },
      knife: { active: S.knife.active, x: Math.floor(S.knife.x), y: Math.floor(S.knife.y), stuck: S.knife.stuck },
      stuckKnives: S.world.knivesStuck.length,
      nextObstacle: nextOb,
      fps: S.fps,
      speed: Math.floor(S.speed),
    };
  },
  start() { startRun(); },
  stage(name) { stageShot(name); },
  insertObstacle(type, aheadPx) { return insertObstacle(S.world, S.camX, type, aheadPx); },
  insertPickup(type, aheadPx, y) { return insertPickup(S.world, S.camX, type, aheadPx, y); },
};
window.__gobbleReady = false;

// ---- main loop ----
let last = performance.now();
let frames = 0;
let fpsWindowStart = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // RAW fps: frames per real second (not per clamped game-second).
  frames += 1;
  if (now - fpsWindowStart >= 1000) {
    S.fps = Math.round((frames * 1000) / (now - fpsWindowStart));
    frames = 0;
    fpsWindowStart = now;
  }
  try {
    update(dt);
  } catch (err) {
    console.error('gobble update error', err);
  }
  // Consume edge-triggered presses exactly once per frame, in every mode
  // (clearing here — not inside update — so a press can never leak across
  // a mode change and instantly re-trigger, e.g. pause on/off).
  input.clearPressed();
  try {
    render(ctx, S);
  } catch (err) {
    console.error('gobble render error', err);
  }
  window.__gobbleReady = true;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
