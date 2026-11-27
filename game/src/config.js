// Gobble Dash v2 — configuration. Fresh authoring for the visual rebuild.
// Canvas is fixed 1280x720; CSS scales it. All distances in px, 8px = 1m.
export const CFG = {
  W: 1280,
  H: 720,
  GROUND_Y: 600,
  PX_PER_M: 8,
  GOAL_M: 1200,
  TURKEY_X: 330,
  // Turkey is ~30% bigger than v1: body 78px wide, 64px tall on the ground.
  TURKEY_W: 78,
  TURKEY_H: 64,
  TURKEY_DUCK_H: 40,
  GRAVITY: 2400,
  JUMP_V: -980,
  BASE_SPEED: 340,
  SPRINT_SPEED: 480,
  SLOW_SPEED: 240,
  FARMER_START_GAP_M: 18,
  GAP_SHRINK_PER_S: 0.55,
  GAP_CORN_M: 2.5,
  GAP_PUMPKIN_M: 4,
  GAP_DODGE_M: 0.4,
  GAP_STUMBLE_M: 6,
  MAX_LIVES: 3,
  // Backdrop farm buildings sit LOW and SMALL in the far layer so the
  // turkey's jump apex (feet ~y=400) never visually crosses a roofline.
  // Tallest backdrop roof top is y=505; apex clears it by ~105px.
  BACKDROP_TOP_Y: 505,
  // No ovens before 120m (keeps the opening fair, as in v1).
  OVEN_MIN_M: 120,
  // First knife throw no earlier than 8s into a run.
  KNIFE_FIRST_S: 8,
  KNIFE_EVERY_S: 6.5,
};
