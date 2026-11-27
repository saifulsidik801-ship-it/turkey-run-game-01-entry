// Gobble Dash v3 — seeded world generation. One job: grow the four stages.
// Every stretch of the 1200 m run is built from its stage's palette of
// hazards and life: the farmyard has fences and pigs, the cornfield has
// scarecrows and rolling pumpkins, the kitchen yard has ovens and pots,
// the woods have falling branches and roots. Haystacks (hide spots) and
// mid-ground life (chickens, laundry, woodpiles, corn walls, fireflies,
// the flock) are seeded too, so a run is fully deterministic per seed.
import { CFG } from './config.js';
import { mulberry32, range, pick } from './random.js';
import { stageFor } from './zones.js';

const M = CFG.PX_PER_M;
const GOAL_PX = CFG.GOAL_M * M;

const DIMS = {
  fence: { w: 26, h: 62 },
  hay: { w: 84, h: 84 },
  oven: { w: 82, h: 92 },
  scarecrow: { w: 54, h: 110 },
  pumpkinball: { w: 56, h: 56 },
  pot: { w: 60, h: 48 },
  branch: { w: 90, h: 34 },
  root: { w: 70, h: 30 },
};

const MID_KINDS = {
  farm: ['chicken', 'pig', 'laundry', 'woodpile', 'fence2', 'chicken', 'pig'],
  corn: ['cornwall', 'scarecrow2', 'cornwall', 'firefly', 'cornwall', 'hay2'],
  kitchen: ['lamp', 'pot2', 'laundry', 'oven2', 'lamp', 'chicken', 'pot2'],
  woods: ['pine', 'firefly', 'mushroom', 'flockbird', 'pine', 'firefly', 'root2'],
};

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    obstacles: [], // {type, x, w, h, passed, hit}
    pickups: [], // {type:'corn'|'pumpkin', x, y, taken, phase}
    haystacks: [], // {x} hide spots — duck in with DOWN
    midlife: [], // {kind, x, y, s, phase} mid-ground life, one per ~90px
    chickens: [], // {x, phase, dir} foreground chickens
    groundPumpkins: [], // {x, s} decorative pumpkins on the dirt
    lanterns: [], // {x} warm fence-post lanterns
    buildings: [], // {kind, x, s} far backdrop
    clouds: [], // {x, y, s, layer} — 3 parallax layers
    flocks: [], // {x, y, n, speed, phase} bird V-formations
    fireflies: [], // {x, y, phase} woods + cornfield glow dots
    knivesStuck: [], // {x, y, angle} knives buried in the dirt
  };

  // ---- obstacle course: clusters every 80–140m, from 90m to the goal ----
  // Each cluster draws from the STAGE it sits in, so the hazards change
  // as the run crosses each gate — the difficulty curve is the map.
  let d = 90 * M;
  while (d < GOAL_PX - 50 * M) {
    const stage = stageFor(d / M);
    const roll = rng();
    const dm = d / M;
    if (stage.id === 'farm') {
      if (roll < 0.4) addObstacle(world, 'fence', d);
      else if (roll < 0.75) addObstacle(world, 'hay', d);
      else { addObstacle(world, 'hay', d); addObstacle(world, 'hay', d + 95); }
    } else if (stage.id === 'corn') {
      if (roll < 0.4) addObstacle(world, 'scarecrow', d);
      else if (roll < 0.7) addObstacle(world, 'pumpkinball', d);
      else { addObstacle(world, 'scarecrow', d); addObstacle(world, 'hay', d + 120); }
    } else if (stage.id === 'kitchen') {
      if (roll < 0.45 && dm >= CFG.OVEN_MIN_M) addObstacle(world, 'oven', d);
      else if (roll < 0.75) addObstacle(world, 'pot', d);
      else { addObstacle(world, 'fence', d); addObstacle(world, 'oven', d + 130); }
    } else {
      if (roll < 0.4) addObstacle(world, 'branch', d);
      else if (roll < 0.7) addObstacle(world, 'root', d);
      else { addObstacle(world, 'branch', d); addObstacle(world, 'root', d + 110); }
    }
    addCornArc(world, d, rng);
    if (rng() < 0.6) {
      world.pickups.push({ type: 'pumpkin', x: d + range(rng, 260, 520), y: CFG.GROUND_Y - 16, taken: false, phase: rng() * 6 });
    }
    d += range(rng, 80, 140) * M;
  }

  // ---- haystacks: one hide spot per ~110m from 150m on ----
  for (let x = 150 * M; x < GOAL_PX - 40 * M; x += range(rng, 90, 125) * M) {
    world.haystacks.push({ x });
  }

  // ---- mid-ground life: dense, one item every ~70–110px, per stage ----
  // This is the SEPI fix: the middle band is never empty. Each item knows
  // its stage so the cornfield reads as corn walls and the woods as pines.
  for (let x = 10 * M; x < GOAL_PX; x += range(rng, 70, 110)) {
    const stage = stageFor(x / M);
    const kind = pick(rng, MID_KINDS[stage.id]);
    world.midlife.push({
      kind,
      x,
      y: range(rng, 380, 560),
      s: range(rng, 0.8, 1.25),
      phase: rng() * 6,
    });
  }

  // ---- foreground chickens + ground pumpkins + lanterns ----
  for (let x = 60 * M; x < GOAL_PX; x += range(rng, 140, 210) * M) {
    world.chickens.push({ x, phase: rng() * 6, dir: rng() < 0.5 ? -1 : 1 });
  }
  for (let x = 30 * M; x < GOAL_PX; x += range(rng, 240, 420)) {
    world.groundPumpkins.push({ x, s: range(rng, 0.7, 1.15) });
  }
  for (let x = 200 * M; x < GOAL_PX; x += 350 * M) {
    world.lanterns.push({ x });
  }

  // ---- fireflies in the cornfield + woods (dusk glow) ----
  for (let x = 300 * M; x < GOAL_PX; x += range(rng, 120, 220)) {
    world.fireflies.push({ x, y: range(rng, 300, 520), phase: rng() * 6 });
  }

  // ---- distant farm buildings (LOW and SMALL — never crossed by a jump) ----
  const kinds = ['barn', 'silo', 'windmill', 'barn', 'silo', 'farmhouse', 'barn'];
  let bx = 260 * M;
  for (const kind of kinds) {
    world.buildings.push({ kind, x: bx, s: range(rng, 0.85, 1.1) });
    bx += range(rng, 150, 220) * M;
  }

  // ---- sky: 3 cloud layers, bird flocks ----
  for (let layer = 0; layer < 3; layer++) {
    const n = 7 + layer * 2;
    for (let i = 0; i < n; i++) {
      world.clouds.push({
        x: rng() * (GOAL_PX + 2400),
        y: 40 + layer * 62 + rng() * 46,
        s: range(rng, 0.7, 1.5) * (1 + layer * 0.25),
        layer,
      });
    }
  }
  for (let i = 0; i < 4; i++) {
    world.flocks.push({
      x: rng() * GOAL_PX,
      y: range(rng, 70, 210),
      n: 5 + Math.floor(rng() * 3),
      speed: range(rng, 12, 26),
      phase: rng() * 6,
    });
  }
  return world;
}

function addObstacle(world, type, x) {
  const dims = DIMS[type];
  world.obstacles.push({ type, x, w: dims.w, h: dims.h, passed: false, hit: false });
}

// A little arc of 3 corn cobs floating over an obstacle — jump to collect.
function addCornArc(world, x, rng) {
  const baseY = CFG.GROUND_Y;
  world.pickups.push({ type: 'corn', x: x - 46, y: baseY - 150, taken: false, phase: rng() * 6 });
  world.pickups.push({ type: 'corn', x: x + 10, y: baseY - 196, taken: false, phase: rng() * 6 });
  world.pickups.push({ type: 'corn', x: x + 66, y: baseY - 150, taken: false, phase: rng() * 6 });
}

// Staging helper: insert a real obstacle a given distance ahead of the turkey.
// Used by the shot capture to guarantee the exact moment in frame.
export function insertObstacle(world, camX, type, aheadPx) {
  const dims = DIMS[type] || DIMS.hay;
  const ob = { type, x: camX + aheadPx, w: dims.w, h: dims.h, passed: false, hit: false, staged: true };
  world.obstacles.push(ob);
  world.obstacles.sort((a, b) => a.x - b.x);
  return ob;
}

export function insertPickup(world, camX, type, aheadPx, y) {
  const p = { type, x: camX + aheadPx, y: y ?? CFG.GROUND_Y - 150, taken: false, phase: 0 };
  world.pickups.push(p);
  return p;
}

// Nearest haystack within HIDE_NEAR_PX of world x, or null.
export function nearestHaystack(world, x, maxPx) {
  let best = null;
  let bestD = maxPx;
  for (const h of world.haystacks) {
    const d = Math.abs(h.x - x);
    if (d < bestD) { bestD = d; best = h; }
  }
  return best;
}
