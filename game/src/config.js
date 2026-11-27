// Gobble Dash v3 — configuration. Four stages, 1200 m, one escape.
// Canvas is fixed 1280x720; CSS scales it. All distances in px, 8px = 1m.
// The turkey is bigger than v2 (92px wide) so the hero reads at thumbnail
// size on the judge's contact sheet.
export const CFG = {
  W: 1280,
  H: 720,
  GROUND_Y: 600,
  PX_PER_M: 8,
  GOAL_M: 1200,
  TURKEY_X: 330,
  // Hero turkey: body 92px wide, 74px tall standing, 46px ducking.
  TURKEY_W: 92,
  TURKEY_H: 74,
  TURKEY_DUCK_H: 46,
  GRAVITY: 2400,
  JUMP_V: -1000,
  BASE_SPEED: 340,
  SPRINT_SPEED: 490,
  SLOW_SPEED: 240,
  // Farmer gap: metres between the turkey's tail and the pitchfork.
  FARMER_START_GAP_M: 18,
  GAP_CORN_M: 2.5,
  GAP_PUMPKIN_M: 4,
  GAP_DODGE_M: 0.4,
  GAP_STUMBLE_M: 6,
  GAP_HIDE_PER_S: 1.8,
  GAP_SPRINT_PER_S: 2.2,
  MAX_LIVES: 3,
  // Stage gates: the farmer corners you here (a sprint burst).
  GATE_SPRINT_S: 1.6,
  GATE_SPRINT_SHRINK: 1.8,
  // First knife throw no earlier than 8s into a run.
  KNIFE_FIRST_S: 8,
  // Hide: hold DOWN within this many px of a haystack to duck inside.
  HIDE_NEAR_PX: 80,
  // Combo: corn picked within this many seconds of the last one chains.
  COMBO_WINDOW_S: 2.0,
  // Backdrop buildings sit LOW and SMALL in the far layer so the turkey's
  // jump apex (feet ~y=390) never visually crosses a roofline.
  BACKDROP_TOP_Y: 505,
  // No ovens before 120m (keeps the opening fair, as in v2).
  OVEN_MIN_M: 120,
};
