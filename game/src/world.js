// Gobble Dash — the simulation. A side-scrolling farmyard: the turkey runs right,
// the farmer chases from behind, and the oven, fences, hay bales and the farmer's
// carving knives stand between the turkey and the woods 1200 m away.
// Everything runs in fixed 1/60 s steps; the same seed always grows the same farmyard.
import { FIELD, STEP, GOAL_M, PX_PER_M, PLAYER, FARMER, LIVES, OBSTACLE, PICKUP } from './config.js';
import { createRandom } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_STUMBLE = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_PICKUP = 16;

const KIND_FENCE = 'fence';
const KIND_BALE = 'bale';
const KIND_OVEN = 'oven';

function obstacleDims(kind) {
  if (kind === KIND_FENCE) return { w: OBSTACLE.fence.w, h: OBSTACLE.fence.h };
  if (kind === KIND_BALE) return { w: OBSTACLE.bale.w, h: OBSTACLE.bale.h };
  return { w: OBSTACLE.oven.w, h: OBSTACLE.oven.h };
}

export function createWorld(seed) {
  const state = {
    seed,
    time: 0,
    distance: 0,
    speed: 0,
    slowTimer: 0,
    score: 0,
    lives: LIVES,
    corn: 0,
    pumpkins: 0,
    dodged: 0,
    over: false,
    escaped: false,
    cause: '',
    turkey: { y: 0, vy: 0, onGround: true, duck: false, invuln: 0, runPhase: 0, trip: 0 },
    farmer: { gap: FARMER.startGap, throwTimer: 3, runPhase: 0, throwing: 0 },
    obstacles: [],
    knives: [],
    pickups: [],
    chickens: [],
    particles: [],
    nextSpawn: 900,
    leafTimer: 0,
    dustTimer: 0,
  };
  let rng = createRandom(seed);

  function spawnLeaf() {
    state.particles.push({
      kind: 'leaf', x: rng.range(0, FIELD.width), y: -12,
      vx: rng.range(-26, -8), vy: rng.range(28, 62),
      rot: rng.range(0, 6.28), vr: rng.range(-2.4, 2.4),
      size: rng.range(7, 13), color: rng.pick(['#e86a17', '#d9a441', '#c23b2e', '#e8a33c']),
      life: rng.range(9, 14),
    });
  }

  function spawnDust(x, y, n) {
    for (let i = 0; i < n; i += 1) {
      state.particles.push({
        kind: 'dust', x: x + rng.range(-8, 8), y: y + rng.range(-4, 2),
        vx: rng.range(-40, -8), vy: rng.range(-26, -4),
        rot: 0, vr: 0, size: rng.range(4, 9), color: '#cbb98f', life: rng.range(0.4, 0.8),
      });
    }
  }

  function spawnFeathers(x, y) {
    for (let i = 0; i < 14; i += 1) {
      state.particles.push({
        kind: 'feather', x, y: y - 20,
        vx: rng.range(-90, 90), vy: rng.range(-190, -40),
        rot: rng.range(0, 6.28), vr: rng.range(-6, 6),
        size: rng.range(5, 10), color: rng.pick(['#7a4a21', '#b85c1e', '#e8a33c']),
        life: rng.range(0.7, 1.4),
      });
    }
  }

  function spawnSparkle(x, y) {
    for (let i = 0; i < 8; i += 1) {
      state.particles.push({
        kind: 'spark', x, y,
        vx: rng.range(-50, 50), vy: rng.range(-90, -20),
        rot: 0, vr: 0, size: rng.range(3, 6), color: '#ffd23e', life: rng.range(0.3, 0.6),
      });
    }
  }

  function spawnSmoke(x) {
    state.particles.push({
      kind: 'smoke', x: x + rng.range(-10, 10), y: FIELD.groundY - 108,
      vx: rng.range(-8, 8), vy: rng.range(-46, -30),
      rot: 0, vr: 0, size: rng.range(10, 16), color: 'rgba(200,190,180,0.5)', life: rng.range(1.2, 2),
    });
  }

  function screenX(worldX) {
    return PLAYER.x + (worldX - state.distance);
  }

  function spawnCluster(at) {
    const roll = rng.next();
    const m = state.distance / PX_PER_M;
    const mk = (kind, dx) => {
      const d = obstacleDims(kind);
      state.obstacles.push({ kind, x: at + dx, w: d.w, h: d.h, passed: false, hit: false });
    };
    if (roll < 0.24) {
      mk(KIND_FENCE, 0);
      state.pickups.push({ kind: 'corn', x: at + 10, y: FIELD.groundY - 132, taken: false, bob: rng.range(0, 6) });
    } else if (roll < 0.44) {
      mk(KIND_BALE, 0);
      state.pickups.push({ kind: 'corn', x: at + 20, y: FIELD.groundY - 150, taken: false, bob: rng.range(0, 6) });
    } else if (roll < 0.62) {
      // No ovens in the first 120 m: the run opens with fences and bales only.
      if (m > 120) mk(KIND_OVEN, 0);
      else mk(KIND_BALE, 0);
      state.pickups.push({ kind: 'pumpkin', x: at + 190, y: FIELD.groundY - 16, taken: false, bob: 0 });
    } else if (roll < 0.8) {
      mk(KIND_FENCE, 0);
      mk(KIND_BALE, 150);
      state.pickups.push({ kind: 'corn', x: at + 70, y: FIELD.groundY - 30, taken: false, bob: rng.range(0, 6) });
    } else {
      mk(KIND_FENCE, 0);
      mk(KIND_FENCE, 190);
      state.pickups.push({ kind: 'corn', x: at + 95, y: FIELD.groundY - 150, taken: false, bob: rng.range(0, 6) });
      if (m > 350) state.pickups.push({ kind: 'pumpkin', x: at + 300, y: FIELD.groundY - 16, taken: false, bob: 0 });
    }
    // A lone pumpkin on the ground between clusters, sometimes.
    if (rng.next() < 0.4) {
      state.pickups.push({ kind: 'pumpkin', x: at + rng.range(320, 520), y: FIELD.groundY - 16, taken: false, bob: 0 });
    }
  }

  function spawnChicken(at) {
    state.chickens.push({ x: at, y: FIELD.groundY, phase: rng.range(0, 6.28), flee: 0, dir: 1 });
  }

  function throwKnife(high) {
    const fx = state.distance - state.farmer.gap;
    const turkeyY = FIELD.groundY - state.turkey.y - 30;
    if (high) {
      // Flat throw at head height: standing it hits, ducking it clears.
      state.knives.push({
        x: fx, y: FIELD.groundY - 40, vx: state.speed + 380, vy: 0, spin: 9,
        stuck: false, fade: 0, high: true,
      });
    } else {
      state.knives.push({
        x: fx, y: turkeyY - 40, vx: state.speed + 330, vy: -330, spin: 11,
        stuck: false, fade: 0, high: false,
      });
    }
    state.farmer.throwing = 0.4;
  }

  function hurt(fromOven) {
    const t = state.turkey;
    if (t.invuln > 0 || state.over) return 0;
    state.lives -= 1;
    t.invuln = PLAYER.invulnerable;
    state.farmer.gap = Math.max(30, state.farmer.gap - 45);
    spawnFeathers(PLAYER.x, FIELD.groundY - t.y);
    if (state.lives <= 0) {
      state.over = true;
      state.cause = fromOven ? 'oven' : 'knife';
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function reset() {
    rng = createRandom(state.seed);
    state.time = 0;
    state.distance = 0;
    state.speed = 0;
    state.slowTimer = 0;
    state.score = 0;
    state.lives = LIVES;
    state.corn = 0;
    state.pumpkins = 0;
    state.dodged = 0;
    state.over = false;
    state.escaped = false;
    state.cause = '';
    state.turkey = { y: 0, vy: 0, onGround: true, duck: false, invuln: 0, runPhase: 0, trip: 0 };
    state.farmer = { gap: FARMER.startGap, throwTimer: 8, runPhase: 0, throwing: 0 };
    state.obstacles = [];
    state.knives = [];
    state.pickups = [];
    state.chickens = [];
    state.particles = [];
    state.nextSpawn = 900;
    state.leafTimer = 0;
    state.dustTimer = 0;
    for (let i = 0; i < 5; i += 1) spawnChicken(rng.range(500, 2600));
    for (let i = 0; i < 12; i += 1) {
      state.particles.push({
        kind: 'leaf', x: rng.range(0, FIELD.width), y: rng.range(0, FIELD.height),
        vx: rng.range(-26, -8), vy: rng.range(28, 62), rot: rng.range(0, 6.28),
        vr: rng.range(-2.4, 2.4), size: rng.range(7, 13),
        color: rng.pick(['#e86a17', '#d9a441', '#c23b2e', '#e8a33c']), life: 99,
      });
    }
  }

  function step(dt, input, attract) {
    if (state.over || state.escaped) return 0;
    let events = 0;
    state.time += dt;
    const t = state.turkey;
    const f = state.farmer;
    const meters = state.distance / PX_PER_M;

    // --- speed ---
    const target = attract ? 130 : Math.min(PLAYER.baseSpeed + meters * 0.12, PLAYER.maxSpeed);
    let want = target;
    if (!attract) {
      if (input.dir > 0) want = Math.min(target + PLAYER.sprintBonus, PLAYER.maxSpeed);
      if (input.dir < 0) want = target * 0.55;
      if (t.duck) want *= 0.85;
    }
    if (state.slowTimer > 0) {
      want *= 0.5;
      state.slowTimer -= dt;
    }
    state.speed += (want - state.speed) * Math.min(1, dt * 4);
    state.distance += state.speed * dt;
    t.runPhase += dt * state.speed * 0.045;
    f.runPhase += dt * state.speed * 0.05;
    if (f.throwing > 0) f.throwing -= dt;

    // --- turkey vertical ---
    t.duck = !attract && input.duck && t.onGround;
    if (!attract && input.jump && t.onGround) {
      t.vy = -PLAYER.jumpV;
      t.onGround = false;
    }
    if (!t.onGround) {
      t.vy += PLAYER.gravity * dt;
      t.y -= t.vy * dt;
      if (t.y <= 0) {
        t.y = 0;
        t.vy = 0;
        t.onGround = true;
        spawnDust(PLAYER.x - 10, FIELD.groundY, 3);
      }
    }
    if (t.invuln > 0) t.invuln -= dt;
    if (t.trip > 0) t.trip -= dt;

    // --- farmer gap: relentless creep, sprint pulls away, stumbles close it ---
    if (!attract) {
      f.gap += ((state.speed - PLAYER.baseSpeed) * 0.12 - FARMER.creep) * dt;
      if (f.gap > FARMER.maxGap) f.gap = FARMER.maxGap;
      if (f.gap <= 0) {
        state.over = true;
        state.cause = 'caught';
        return EVENT_OVER;
      }
      // --- farmer throws knives ---
      f.throwTimer -= dt;
      if (f.throwTimer <= 0 && f.gap < 400) {
        throwKnife(rng.next() < 0.45);
        const m2 = state.distance / PX_PER_M;
        f.throwTimer = Math.max(2.8, FARMER.throwEvery - m2 * 0.0012);
      }
    }

    // --- spawn ahead ---
    if (!attract) {
      while (state.nextSpawn < state.distance + 1500) {
        spawnCluster(state.nextSpawn);
        state.nextSpawn += rng.range(560, 980);
        if (rng.next() < 0.55) spawnChicken(state.nextSpawn + rng.range(0, 400));
      }
    } else if (state.nextSpawn < state.distance + 1500) {
      state.nextSpawn += 800;
      if (rng.next() < 0.7) spawnChicken(state.nextSpawn);
    }

    // --- obstacles: collision / clear ---
    const tx0 = PLAYER.x - PLAYER.width / 2 + 8;
    const tx1 = PLAYER.x + PLAYER.width / 2 - 8;
    const tHeight = t.duck ? PLAYER.height * 0.45 : PLAYER.height;
    const ty0 = FIELD.groundY - t.y - tHeight;
    const ty1 = FIELD.groundY - t.y;
    for (const o of state.obstacles) {
      const sx = screenX(o.x);
      if (sx < -260 || sx > FIELD.width + 260) continue;
      const ox0 = sx;
      const ox1 = sx + o.w;
      const oy0 = FIELD.groundY - o.h;
      const oy1 = FIELD.groundY;
      const overlap = tx1 > ox0 + 6 && tx0 < ox1 - 6 && ty1 > oy0 + 8 && ty0 < oy1;
      if (!o.passed && sx + o.w < PLAYER.x - PLAYER.width / 2) {
        o.passed = true;
        state.dodged += 1;
        state.score += 5;
      }
      if (overlap && !o.hit) {
        if (o.kind === KIND_OVEN) {
          o.hit = true;
          events |= hurt(true);
        } else if (t.y < o.h - 14) {
          // Ran into it low: stumble, farmer closes in.
          o.hit = true;
          state.slowTimer = 0.6;
          t.trip = 0.5;
          f.gap = Math.max(30, f.gap - FARMER.stumbleClose);
          events |= EVENT_STUMBLE;
          spawnDust(PLAYER.x, FIELD.groundY, 6);
        }
      }
    }

    // --- knives ---
    for (const k of state.knives) {
      if (!k.stuck) {
        k.x += k.vx * dt;
        k.vy += (k.high ? 0 : 1500) * dt;
        k.y += k.vy * dt;
        if (k.y >= FIELD.groundY - 6) {
          k.y = FIELD.groundY - 6;
          k.stuck = true;
          k.fade = 1.4;
        }
      } else {
        k.fade -= dt;
      }
      const sx = screenX(k.x);
      if (!k.stuck && t.invuln <= 0) {
        const kx0 = sx - 16;
        const kx1 = sx + 16;
        const ky0 = k.y - 12;
        const ky1 = k.y + 12;
        if (tx1 > kx0 && tx0 < kx1 && ty1 > ky0 && ty0 < ky1) {
          k.stuck = true;
          k.fade = 0.4;
          events |= hurt(false);
        }
      }
    }

    // --- pickups ---
    for (const p of state.pickups) {
      if (p.taken) continue;
      const sx = screenX(p.x);
      const px0 = sx - 16;
      const px1 = sx + 16;
      const py = p.y + Math.sin(state.time * 3 + p.bob) * 3;
      const py0 = py - 16;
      const py1 = py + 16;
      if (tx1 > px0 && tx0 < px1 && ty1 > py0 && ty0 < py1) {
        p.taken = true;
        if (p.kind === 'corn') {
          state.corn += 1;
          state.score += PICKUP.corn;
          f.gap = Math.min(FARMER.maxGap, f.gap + 6);
        } else {
          state.pumpkins += 1;
          state.score += PICKUP.pumpkin;
          f.gap = Math.min(FARMER.maxGap, f.gap + 12);
        }
        spawnSparkle(sx, py);
        events |= EVENT_PICKUP;
      }
    }

    // --- chickens: peck, flee when the turkey nears ---
    for (const c of state.chickens) {
      c.phase += dt * (c.flee > 0 ? 14 : 3);
      if (c.flee > 0) {
        c.flee -= dt;
        c.x += c.dir * 190 * dt;
      } else {
        const sx = screenX(c.x);
        if (Math.abs(sx - PLAYER.x) < 130 && !attract) {
          c.flee = 0.9;
          c.dir = sx < PLAYER.x ? -1 : 1;
        }
      }
    }

    // --- ambient particles ---
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      spawnLeaf();
      state.leafTimer = rng.range(0.25, 0.7);
    }
    state.dustTimer -= dt;
    if (state.dustTimer <= 0 && t.onGround && state.speed > 200) {
      spawnDust(PLAYER.x - 26, FIELD.groundY, 1);
      state.dustTimer = 0.14;
    }
    for (const o of state.obstacles) {
      if (o.kind === KIND_OVEN && rng.next() < dt * 6) spawnSmoke(screenX(o.x) + o.w / 2);
    }
    for (const p of state.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'leaf') p.x += Math.sin(state.time * 2 + p.rot) * 14 * dt;
      if (p.kind === 'feather') p.vy += 260 * dt;
      if (p.kind === 'smoke') p.size += 12 * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0 && p.y < FIELD.height + 30 && p.x > -40);

    // --- cleanup behind ---
    const cut = state.distance - 500;
    state.obstacles = state.obstacles.filter((o) => o.x > cut);
    state.knives = state.knives.filter((k) => k.x > cut && k.fade > 0);
    state.pickups = state.pickups.filter((p) => !p.taken && p.x > cut);
    state.chickens = state.chickens.filter((c) => c.x > cut);

    // --- score + escape ---
    const newMeters = Math.floor(state.distance / PX_PER_M);
    state.score = Math.max(state.score, newMeters + state.corn * PICKUP.corn + state.pumpkins * PICKUP.pumpkin + state.dodged * 5);
    if (!attract && state.distance / PX_PER_M >= GOAL_M) {
      state.escaped = true;
      return events | EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, step, reset, screenX };
}
