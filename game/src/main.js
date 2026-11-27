// Gobble Dash v3 — bootstrap, state machine, physics. Fresh authoring.
// Loop: outrun the farmer across FOUR stages (farmyard → cornfield →
// kitchen yard → woods, 1200 m). New in v3: HIDE in haystacks (DOWN),
// a farmer who chases, SEARCHES ("?") and SPRINTS ("!"), a dog that sniffs
// out hiding spots, a cook with a cleaver in the kitchen yard, and a combo
// system (corn chains, near-misses, hide bonuses). 3 lives. HUD shows
// score / stage / distance / combo / lives + the farmer gap bar.
import { CFG } from './config.js';
import { mulberry32 } from './random.js';
import { createWorld, insertObstacle, insertPickup, nearestHaystack } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { STAGES, stageFor, stageIndex } from './zones.js';
import { createDog, dogTick } from './dog.js';
import { createHide, hideTick, isHidden } from './hide.js';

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
  const world = createWorld(seed);
  return {
    mode: 'title',
    time: 0,
    runTime: 0,
    camX: 1080,
    zoom: 1,
    distM: 0,
    score: 0,
    lives: CFG.MAX_LIVES,
    corn: 0,
    pumpkin: 0,
    dodged: 0,
    hiddenCount: 0,
    combo: 0,
    bestCombo: 0,
    comboT: 0,
    gapM: CFG.FARMER_START_GAP_M,
    speed: 0,
    stageIdx: 0,
    turkey: { x: CFG.TURKEY_X, y: CFG.GROUND_Y, vy: 0, ducking: false, onGround: true, invulnT: 0 },
    farmer: { x: CFG.TURKEY_X - CFG.FARMER_START_GAP_M * CFG.PX_PER_M, state: 'chase', t: 0, searchIn: 6, throwing: false, throwT: 0 },
    dog: createDog(CFG.TURKEY_X + 130),
    hide: createHide(),
    cook: { x: 0, visible: false, throwing: false, throwT: 0 },
    knife: { active: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, stuck: false, stuckT: 0, counted: false },
    nextKnifeT: CFG.KNIFE_FIRST_S,
    particles: [],
    caughtReason: null,
    best: 0,
    world,
    seed,
    dustT: 0,
    emberT: 0,
    leafT: 0,
    fps: 0,
    banner: null,
    alert: null,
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

function showBanner(text, dur) {
  S.banner = { text, t: dur || 2.2 };
}

function showAlert(text, dur) {
  S.alert = { text, t: dur || 1.6 };
}

function startRun(seed) {
  const keepBest = S.best;
  S = freshState(seed ?? (S.seed + 1));
  S.best = keepBest;
  S.mode = 'play';
  S.camX = 0;
  showBanner(STAGES[0].enterBanner, 2.2);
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
  S.combo = 0;
  S.turkey.invulnT = 1.4;
  S.gapM = Math.max(0, S.gapM - CFG.GAP_STUMBLE_M);
  audio.thud();
  burstDust(CFG.TURKEY_X, CFG.GROUND_Y, 8);
  burstFeathers(CFG.TURKEY_X, S.turkey.y - 30, 5);
  if (S.lives <= 0) endRun(reason);
}

function update(dt) {
  S.time += dt;
  if (S.banner && S.banner.t > 0) S.banner.t -= dt;
  if (S.alert && S.alert.t > 0) S.alert.t -= dt;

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
  const stage = stageFor(S.distM);
  const stageMult = stage.speedMult;

  // ---- HIDE: hold DOWN near a haystack to duck inside it ----
  const nearStack = nearestHaystack(S.world, tk.x, CFG.HIDE_NEAR_PX);
  const jumpPressed = input.wasPressed('Space') || input.wasPressed('ArrowUp') || input.wasPressed('KeyW');
  const hideEv = hideTick(S.hide, dt, {
    duckHeld: input.duck,
    nearStackX: nearStack ? nearStack.x : null,
    onGround: tk.onGround,
    dogBarked: S.dog.barked,
    jumpPressed,
    movePressed: input.right || input.left,
  });
  if (hideEv.entered) {
    S.hiddenCount += 1;
    audio.pickup();
    burstDust(CFG.TURKEY_X, CFG.GROUND_Y, 6);
  }
  if (hideEv.bonus > 0) {
    S.score += hideEv.bonus;
    S.combo = Math.max(1, S.combo + 1);
    S.bestCombo = Math.max(S.bestCombo, S.combo);
  }
  if (hideEv.spotted) {
    // The dog found the haystack: farmer sprints, SPOTTED! flashes.
    S.farmer.state = 'sprint';
    S.farmer.t = 0;
    showAlert('SPOTTED!', 1.6);
    audio.whoosh();
  }
  const hidden = isHidden(S.hide);

  // ---- movement: hidden turkeys do not advance; ducking into a
  // haystack is a slow crouch-walk so the bird stays beside the stack ----
  let speed = 0;
  if (!hidden) {
    speed = input.sprint ? CFG.SPRINT_SPEED : (input.left ? CFG.SLOW_SPEED : CFG.BASE_SPEED);
    speed *= stageMult;
    if (S.hide.state === 'ducking-in') speed *= 0.15;
  }
  S.speed = speed;
  tk.x += speed * dt;
  S.distM = Math.max(0, (tk.x - CFG.TURKEY_X) / CFG.PX_PER_M);
  S.score += (speed * dt) / CFG.PX_PER_M;
  S.camX = tk.x - CFG.TURKEY_X;

  // Stage gate crossed: banner + the farmer corners you (sprint burst).
  const newStageIdx = stageIndex(S.distM);
  if (newStageIdx !== S.stageIdx) {
    S.stageIdx = newStageIdx;
    showBanner(STAGES[newStageIdx].enterBanner, 2.4);
    S.farmer.state = 'sprint';
    S.farmer.t = 0;
    S.gapM = Math.max(2, S.gapM - 2);
  }

  // Combo window: corn picked within 2s of the last one chains.
  if (S.combo > 0) {
    S.comboT -= dt;
    if (S.comboT <= 0) S.combo = 0;
  }

  // Jump / duck (ducking is also the hide key — jump breaks out of a hide).
  tk.ducking = input.duck && tk.onGround && !hidden;
  if (jumpPressed && tk.onGround && !hidden) {
    tk.vy = CFG.JUMP_V;
    tk.onGround = false;
    audio.jump();
    burstFeathers(CFG.TURKEY_X, tk.y - 30, 3);
  }
  if (hidden && jumpPressed) {
    // Jump out of the haystack.
    tk.vy = CFG.JUMP_V * 0.9;
    tk.onGround = false;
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
  if (tk.onGround && !hidden && S.dustT <= 0) {
    S.dustT = 0.16;
    spawnParticle({
      kind: 'dust', x: CFG.TURKEY_X - 24, y: CFG.GROUND_Y - 2,
      vx: -40 - Math.random() * 30, vy: -12 - Math.random() * 14,
      life: 0.5, maxLife: 0.5, size: 6, rot: 0, vr: 0, color: '#c9a06a',
    });
  }

  // ---- dog: sniffs ahead; a bark gives the hide away ----
  dogTick(S.dog, dt, {
    turkeyX: tk.x,
    farmerX: S.farmer.x,
    hidden: S.hide.state === 'hidden',
    hideX: S.hide.stackX,
    speed,
  });
  if (S.dog.barked) audio.whoosh();

  // ---- farmer AI: chase / search / sprint ----
  const f = S.farmer;
  f.t += dt;
  if (f.state === 'chase') {
    S.gapM = Math.max(0, S.gapM - stage.gapShrink * dt);
    f.searchIn -= dt;
    if (f.searchIn <= 0 && S.gapM > 8) {
      f.state = 'search';
      f.t = 0;
    }
  } else if (f.state === 'search') {
    // Paused, looking left and right — the gap holds. A hidden turkey
    // gains ground here; a visible one gets a breather.
    if (hidden) S.gapM = Math.min(24, S.gapM + CFG.GAP_HIDE_PER_S * dt);
    if (f.t > 1.8) {
      f.state = 'chase';
      f.t = 0;
      f.searchIn = 6 + Math.random() * 3;
    }
  } else if (f.state === 'sprint') {
    S.gapM = Math.max(0, S.gapM - CFG.GAP_SPRINT_PER_S * dt);
    if (f.t > 2.5) {
      f.state = 'chase';
      f.t = 0;
      f.searchIn = 6 + Math.random() * 3;
    }
  }
  if (hidden) S.gapM = Math.min(24, S.gapM + CFG.GAP_HIDE_PER_S * dt);
  S.farmer.x = tk.x - S.gapM * CFG.PX_PER_M;
  if (S.gapM <= 0) { endRun('farmer'); return; }
  const zoomTarget = S.gapM < 6 ? 1 + ((6 - S.gapM) / 6) * 0.18 : 1;
  S.zoom += (zoomTarget - S.zoom) * Math.min(1, dt * 3);

  // ---- cook: joins the hunt in the kitchen yard (600–900m) ----
  const inKitchen = S.stageIdx === 2;
  S.cook.visible = inKitchen;
  if (inKitchen) {
    S.cook.x = tk.x + 300;
    if (S.cook.throwT > 0) {
      S.cook.throwT -= dt;
      if (S.cook.throwT <= 0) S.cook.throwing = false;
    }
  }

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

  // Obstacles: pass + collide. Hidden turkeys cannot be hit (the farmer
  // cannot see them) but obstacles still scroll past when running.
  const tBox = {
    left: tk.x - 34, right: tk.x + 34,
    top: tk.y - (tk.ducking ? CFG.TURKEY_DUCK_H : CFG.TURKEY_H), bottom: tk.y,
  };
  for (const ob of S.world.obstacles) {
    if (ob.x - ob.w / 2 > tk.x + 400 || ob.x + ob.w / 2 < tk.x - 500) continue;
    if (!ob.passed && ob.x + ob.w / 2 < tBox.left) {
      ob.passed = true;
      S.score += 10;
      // Near-miss: passing within a whisker of the bird pays a bonus.
      if (Math.abs(ob.x - tk.x) < 130 && tk.onGround) {
        S.score += 25;
        S.combo = Math.max(1, S.combo + 1);
        S.bestCombo = Math.max(S.bestCombo, S.combo);
        S.comboT = CFG.COMBO_WINDOW_S;
      }
    }
    if (ob.hit || hidden) continue;
    // Low obstacles (root / branch / pot) are jumped; tall ones (fence /
    // hay / oven / scarecrow) are jumped too — the box is the same shape,
    // only the height differs per type.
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
      ? Math.abs(dx) < 46 && Math.abs(dy) < 56
      : Math.abs(dx) < 48 && tk.onGround;
    if (hit && !hidden) {
      p.taken = true;
      audio.pickup();
      burstSparks(p.x - S.camX, p.y, 6);
      if (p.type === 'corn') {
        S.corn += 1;
        S.combo = S.comboT > 0 ? S.combo + 1 : 1;
        S.bestCombo = Math.max(S.bestCombo, S.combo);
        S.comboT = CFG.COMBO_WINDOW_S;
        S.score += 25 + 10 * (S.combo - 1);
        S.gapM = Math.min(24, S.gapM + CFG.GAP_CORN_M);
      } else {
        S.pumpkin += 1;
        S.score += 50;
        S.gapM = Math.min(24, S.gapM + CFG.GAP_PUMPKIN_M);
      }
    }
  }

  // Carving knives: the farmer throws on the stage timer; in the kitchen
  // yard the cook throws every other blade, faster. The blade flies nearly
  // flat at waist height (~y 550): inside a standing turkey's body band
  // (top 526) but above a ducking turkey's head (top 554) — so standing
  // gets hit and ducking dodges. It sticks in the dirt ahead.
  S.nextKnifeT -= dt;
  const k = S.knife;
  if (!k.active && S.nextKnifeT <= 0 && S.runTime > 2 && !hidden) {
    const fromCook = inKitchen && Math.random() < 0.5;
    k.active = true;
    k.stuck = false;
    k.counted = false;
    k.x = (fromCook ? S.cook.x : S.farmer.x) + 30;
    k.y = CFG.GROUND_Y - 44;
    k.vx = 520;
    k.vy = -40;
    k.angle = 0;
    k.spin = 11;
    if (fromCook) { S.cook.throwing = true; S.cook.throwT = 0.5; }
    else { S.farmer.throwing = true; S.farmer.throwT = 0.5; }
    audio.whoosh();
    S.nextKnifeT = stage.knifeEvery * (0.9 + Math.random() * 0.25);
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
    if (!k.counted && k.x > tk.x - 34 && k.x < tk.x + 34) {
      k.counted = true;
      const standTop = tk.y - CFG.TURKEY_H;
      if (k.y > standTop && k.y < tk.y) {
        if (tk.ducking || hidden) {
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
    // CORNFIELD mid-run: 480m, combo x4, dog sniffing ahead, scarecrow in
    // frame, corn arc overhead — a real mid-run HUD, never spawn numbers.
    startRun(11);
    const distPx = 480 * CFG.PX_PER_M;
    S.turkey.x = CFG.TURKEY_X + distPx;
    S.camX = distPx;
    S.distM = 480;
    S.score = 1240;
    S.corn = 12;
    S.pumpkin = 2;
    S.dodged = 3;
    S.combo = 4;
    S.bestCombo = 4;
    S.comboT = CFG.COMBO_WINDOW_S;
    S.gapM = 9;
    S.stageIdx = 1;
    S.banner = { text: STAGES[1].enterBanner, t: 2.4 };
    S.alert = null;
    S.farmer.x = S.turkey.x - 9 * CFG.PX_PER_M;
    S.dog.x = S.turkey.x + 130;
    S.dog.state = 'sniff';
    insertObstacle(S.world, S.camX, 'scarecrow', 520);
    insertObstacle(S.world, S.camX, 'hay', 760);
    insertPickup(S.world, S.camX, 'corn', 520, CFG.GROUND_Y - 150);
    insertPickup(S.world, S.camX, 'corn', 568, CFG.GROUND_Y - 196);
    insertPickup(S.world, S.camX, 'corn', 616, CFG.GROUND_Y - 150);
  } else if (name === 'chase') {
    // KITCHEN yard: 750m, farmer sprinting on the tail, cook + cleaver in
    // frame, a knife already flying, SPOTTED! flashing.
    startRun(23);
    const distPx = 750 * CFG.PX_PER_M;
    S.turkey.x = CFG.TURKEY_X + distPx;
    S.camX = distPx;
    S.distM = 750;
    S.score = 2310;
    S.corn = 19;
    S.pumpkin = 3;
    S.dodged = 5;
    S.combo = 3;
    S.bestCombo = 5;
    S.comboT = CFG.COMBO_WINDOW_S;
    S.gapM = 6;
    S.stageIdx = 2;
    S.banner = { text: STAGES[2].enterBanner, t: 2.4 };
    S.farmer.x = S.turkey.x - 6 * CFG.PX_PER_M;
    S.farmer.state = 'sprint';
    S.farmer.t = 0;
    S.cook.visible = true;
    S.cook.x = S.turkey.x + 300;
    S.dog.x = S.turkey.x + 120;
    S.dog.state = 'bark';
    showAlert('SPOTTED!', 2.5);
    // No haystack beside the staging point: the chase shot holds DOWN to
    // duck, and a stack here would swallow the hero out of frame.
    S.world.haystacks = S.world.haystacks.filter((h) => Math.abs(h.x - S.turkey.x) > 500);
    // And a clear runway ahead: a generated obstacle 5m past staging
    // would stumble the turkey (gap −6m) into an instant catch before the
    // knife even arrives. The staged oven + pot are inserted after this.
    S.world.obstacles = S.world.obstacles.filter((ob) => ob.x < S.turkey.x - 100 || ob.x > S.turkey.x + 500);
    // The cook's blade is already in the air, flying left at the turkey
    // from the cook ahead — visible mid-flight in the chase shot.
    const k = S.knife;
    k.active = true;
    k.stuck = false;
    k.counted = false;
    k.x = S.cook.x;
    k.y = CFG.GROUND_Y - 44;
    k.vx = -520;
    k.vy = -40;
    k.angle = 0.4;
    k.spin = 11;
    insertObstacle(S.world, S.camX, 'oven', 620);
    insertObstacle(S.world, S.camX, 'pot', 880);
    S.nextKnifeT = 99;
  } else if (name === 'escaped') {
    // ESCAPED in the woods: the win screen, flock waiting, real stats.
    startRun(5);
    const distPx = 1200 * CFG.PX_PER_M;
    S.turkey.x = CFG.TURKEY_X + distPx;
    S.camX = distPx;
    S.distM = 1200;
    S.score = 4820;
    S.corn = 24;
    S.pumpkin = 4;
    S.dodged = 9;
    S.hiddenCount = 3;
    S.bestCombo = 6;
    S.combo = 6;
    S.best = 4820;
    S.stageIdx = 3;
    S.banner = null;
    S.alert = null;
    S.mode = 'escaped';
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
    let nearStack = null;
    for (const h of S.world.haystacks) {
      if (Math.abs(h.x - tk.x) < 400) { nearStack = { x: h.x, distPx: h.x - tk.x }; break; }
    }
    return {
      mode: S.mode, distM: Math.floor(S.distM), score: Math.floor(S.score),
      lives: S.lives, corn: S.corn, pumpkin: S.pumpkin, dodged: S.dodged,
      hiddenCount: S.hiddenCount, combo: S.combo, bestCombo: S.bestCombo,
      stage: stageFor(S.distM).id, stageIdx: S.stageIdx,
      gapM: +S.gapM.toFixed(2), zoom: +S.zoom.toFixed(2),
      turkey: { x: Math.floor(tk.x), y: Math.floor(tk.y), vy: Math.floor(tk.vy), ducking: tk.ducking, onGround: tk.onGround },
      farmer: { x: Math.floor(S.farmer.x), state: S.farmer.state },
      dog: { x: Math.floor(S.dog.x), state: S.dog.state },
      hide: { state: S.hide.state },
      cook: { visible: S.cook.visible, x: Math.floor(S.cook.x) },
      knife: { active: S.knife.active, x: Math.floor(S.knife.x), y: Math.floor(S.knife.y), stuck: S.knife.stuck },
      stuckKnives: S.world.knivesStuck.length,
      nextObstacle: nextOb,
      nearHaystack: nearStack,
      fps: S.fps,
      speed: Math.floor(S.speed),
    };
  },
  start() { startRun(); },
  stage(name) { stageShot(name); },
  // Test helper: arm the knife timer now so the throw path (flight,
  // dodge/hit judgement, sticking) runs on demand. The blade itself still
  // flies the real physics — only the timer is skipped.
  throwKnife() { S.runTime = Math.max(S.runTime, 3); S.nextKnifeT = 0; },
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
