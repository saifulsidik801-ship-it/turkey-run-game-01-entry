// Gobble Dash v2 — seeded world generation. Fresh authoring.
// The world is a side-scrolling farmyard: obstacles to jump, corn and pumpkins
// to collect, and dense ambient decor (chickens, corn rows, lanterns, clouds,
// birds, treelines, distant farm buildings). Everything is derived from one
// seed so a run is fully deterministic.
import { CFG } from './config.js';
import { mulberry32, range, pick } from './random.js';

const M = CFG.PX_PER_M;
const GOAL_PX = CFG.GOAL_M * M;

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    obstacles: [], // {type, x, w, h, passed, hit}
    pickups: [], // {type:'corn'|'pumpkin', x, y, taken, phase}
    chickens: [], // {x, phase, dir}
    cornRows: [], // {x, h} background corn stalks
    groundPumpkins: [], // {x, s} decorative pumpkins on the dirt
    lanterns: [], // {x} warm fence-post lanterns
    buildings: [], // {kind:'barn'|'silo'|'windmill', x, s} far backdrop
    clouds: [], // {x, y, s, layer} — 3 parallax layers
    flocks: [], // {x, y, n, speed, phase} bird V-formations
    ridgeFar: [], // far treeline heights
    ridgeNear: [], // near treeline heights
    knivesStuck: [], // {x, y, angle} knives buried in the dirt
  };

  // ---- obstacle course: clusters every 90–150m, from 100m to the goal ----
  let d = 100 * M;
  while (d < GOAL_PX - 60 * M) {
    const roll = rng();
    const dm = d / M;
    if (roll < 0.3) {
      addObstacle(world, 'fence', d);
      addCornArc(world, d, rng);
    } else if (roll < 0.55) {
      addObstacle(world, 'hay', d);
      addCornArc(world, d, rng);
    } else if (roll < 0.7) {
      // Double hay bales — the big jump moment.
      addObstacle(world, 'hay', d);
      addObstacle(world, 'hay', d + 95);
      addCornArc(world, d + 48, rng);
    } else if (roll < 0.85) {
      addObstacle(world, 'fence', d);
      addObstacle(world, 'hay', d + 110);
    } else {
      // The signature hazard: the glowing brick oven (never before 120m).
      if (dm >= CFG.OVEN_MIN_M) addObstacle(world, 'oven', d);
      else addObstacle(world, 'hay', d);
      addCornArc(world, d, rng);
    }
    // A ground pumpkin between clusters, often.
    if (rng() < 0.6) {
      world.pickups.push({ type: 'pumpkin', x: d + range(rng, 260, 520), y: CFG.GROUND_Y - 16, taken: false, phase: rng() * 6 });
    }
    d += range(rng, 90, 150) * M;
  }

  // ---- ambient chickens, every ~180m ----
  for (let x = 60 * M; x < GOAL_PX; x += range(rng, 150, 220) * M) {
    world.chickens.push({ x, phase: rng() * 6, dir: rng() < 0.5 ? -1 : 1 });
  }

  // ---- background corn rows + ground pumpkins (dense mid-ground) ----
  for (let x = 20 * M; x < GOAL_PX; x += range(rng, 55, 95)) {
    world.cornRows.push({ x, h: range(rng, 46, 78) });
  }
  for (let x = 30 * M; x < GOAL_PX; x += range(rng, 240, 420)) {
    world.groundPumpkins.push({ x, s: range(rng, 0.7, 1.15) });
  }
  for (let x = 200 * M; x < GOAL_PX; x += 350 * M) {
    world.lanterns.push({ x });
  }

  // ---- distant farm buildings (LOW and SMALL — never crossed by a jump) ----
  const kinds = ['barn', 'silo', 'windmill', 'barn', 'silo', 'windmill', 'barn'];
  let bx = 260 * M;
  for (const kind of kinds) {
    world.buildings.push({ kind, x: bx, s: range(rng, 0.85, 1.1) });
    bx += range(rng, 150, 220) * M;
  }

  // ---- sky: 3 cloud layers, bird flocks, two treeline ridges ----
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
  for (let i = 0; i < 90; i++) {
    world.ridgeFar.push(range(rng, 26, 60));
    world.ridgeNear.push(range(rng, 40, 88));
  }
  return world;
}

function addObstacle(world, type, x) {
  const dims = {
    fence: { w: 26, h: 62 },
    hay: { w: 84, h: 84 },
    oven: { w: 82, h: 92 },
  }[type];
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
  const dims = {
    fence: { w: 26, h: 62 },
    hay: { w: 84, h: 84 },
    oven: { w: 82, h: 92 },
  }[type];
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
