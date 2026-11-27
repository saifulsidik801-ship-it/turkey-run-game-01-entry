// The screenshot scenes behind ?shot=title|play|chase|end. Each one plays the real rules
// forward from a fresh world for a fixed time, steered by a simple autopilot (jump the
// fence, bale or oven in time, duck the flat knives, sprint when the farmer closes
// in), so every frame is what a real game looks like and the same seed always gives
// the same frame. The end scene's pilot looks only a moment ahead, so it is caught
// out — as a hurried player is.
import { STEP, PLAYER } from './config.js';
import { EVENT_OVER, EVENT_ESCAPED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_ESCAPED } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 20;
const CHASE_SECONDS = 30;
const END_LIMIT_SECONDS = 600;
const HORIZON_PLAY = 0.6;
const HORIZON_END = 0.22;
const SAMPLE = 1 / 30;

/** The nearest obstacle or knife the turkey must deal with, in screen pixels. */
function nearestThreat(world) {
  const s = world.state;
  let best = null;
  for (const o of s.obstacles) {
    const sx = world.screenX(o.x);
    if (sx > PLAYER.x - 30 && sx < PLAYER.x + 340) {
      if (!best || sx < best.sx) best = { kind: 'obstacle', sx, w: o.w, h: o.h, oven: o.kind === 'oven' };
    }
  }
  for (const k of s.knives) {
    if (k.stuck) continue;
    const sx = world.screenX(k.x);
    if (sx > PLAYER.x - 20 && sx < PLAYER.x + 300) {
      if (!best || sx < best.sx) best = { kind: 'knife', sx, y: k.y, high: k.high };
    }
  }
  return best;
}

function autopilot(world, horizon) {
  const s = world.state;
  const t = s.turkey;
  const threat = nearestThreat(world);
  let jump = false;
  let duck = false;
  let dir = 0;
  if (threat) {
    const gapPx = threat.sx - PLAYER.x;
    const timeToReach = Math.max(0, gapPx) / Math.max(120, s.speed);
    if (threat.kind === 'obstacle') {
      // Wide ovens need an earlier jump: the turkey must still be airborne
      // when the far edge passes under it. The end scene's pilot uses a
      // short horizon, so it jumps late and gets caught.
      const need = horizon * (threat.oven ? 1.45 : 1);
      if (t.onGround && timeToReach < need) jump = true;
    } else if (threat.high) {
      if (t.onGround && timeToReach < 0.6) duck = true;
    }
    // Arcing knives are left alone: they stick in the dirt where they land,
    // and jumping is what would carry the turkey into one.
  }
  if (s.farmer.gap < 190 && !threat) dir = 1;
  return { dir, jump, duck };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Names: title, play, chase, end (any other name is title).
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'chase' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { dir: 0, jump: false, duck: false }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'chase') {
    for (let i = 0; i < CHASE_SECONDS / STEP; i += 1) {
      const ev = world.step(STEP, autopilot(world, HORIZON_PLAY), false);
      if (ev & (EVENT_OVER | EVENT_ESCAPED)) break;
    }
    // Frame the farmer right on the turkey's tail for the shot.
    world.state.farmer.gap = 66;
    for (let i = 0; i < 90; i += 1) {
      const ev = world.step(STEP, autopilot(world, HORIZON_PLAY), false);
      if (ev & (EVENT_OVER | EVENT_ESCAPED)) break;
    }
    const over = world.state.over;
    const escaped = world.state.escaped;
    return { screen: over ? SCREEN_OVER : escaped ? SCREEN_ESCAPED : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    world.state.farmer.gap = 130;
    const limit = END_LIMIT_SECONDS / STEP;
    for (let i = 0; i < limit; i += 1) {
      const ev = world.step(STEP, autopilot(world, HORIZON_END), false);
      if (ev & (EVENT_OVER | EVENT_ESCAPED)) break;
    }
    const over = world.state.over;
    const escaped = world.state.escaped;
    return { screen: over ? SCREEN_OVER : escaped ? SCREEN_ESCAPED : SCREEN_PLAY, best: world.state.score };
  }
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    const ev = world.step(STEP, autopilot(world, HORIZON_PLAY), false);
    if (ev & (EVENT_OVER | EVENT_ESCAPED)) break;
  }
  const over = world.state.over;
  const escaped = world.state.escaped;
  return { screen: over ? SCREEN_OVER : escaped ? SCREEN_ESCAPED : SCREEN_PLAY, best: world.state.score };
}
