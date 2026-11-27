// Gobble Dash — Thanksgiving Escape. Every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Metres of farmyard to cross before the woods (escape). 1 metre = 50 scrolled pixels. */
export const GOAL_M = 1200;
export const PX_PER_M = 50;

export const PLAYER = {
  x: 300,
  width: 62,
  height: 58,
  jumpV: 900,
  gravity: 2500,
  baseSpeed: 300,
  sprintBonus: 70,
  maxSpeed: 560,
  invulnerable: 1.5,
};

export const FARMER = {
  width: 66,
  height: 92,
  startGap: 280,
  maxGap: 340,
  creep: 7,
  gain: 12,
  stumbleClose: 95,
  throwEvery: 4.2,
};

export const LIVES = 3;

export const OBSTACLE = {
  fence: { w: 26, h: 64 },
  bale: { w: 74, h: 66 },
  oven: { w: 130, h: 96 },
};

export const PICKUP = { corn: 10, pumpkin: 25 };

export const PALETTE = {
  skyTop: '#2e1a4e',
  skyMid: '#b8452e',
  skyLow: '#f2a541',
  sun: '#ffd97a',
  hillFar: '#5a3a5e',
  hillNear: '#3f2a4a',
  treeDark: '#2c1e33',
  barn: '#a83226',
  barnTrim: '#f5ead6',
  silo: '#c8bcc0',
  cornGreen: '#4d7a2e',
  cornDry: '#d9a441',
  ground: '#6b4a26',
  path: '#8a5f33',
  grass: '#5d8a35',
  grassDry: '#c9a13b',
  turkeyBody: '#7a4a21',
  turkeyDark: '#5c3517',
  turkeyTail: ['#b85c1e', '#d97b29', '#e8a33c', '#a34d1c', '#c96a2a'],
  turkeyHead: '#d9a08a',
  wattle: '#e5534b',
  beak: '#f2c94c',
  farmerShirt: '#c23b2e',
  farmerOveralls: '#2e4d8a',
  farmerHat: '#e8c85a',
  farmerSkin: '#e8b48a',
  ovenBrick: '#8a3b28',
  ovenFire: ['#ffd23e', '#ff8a2a', '#ff4d1a'],
  knife: '#dfe6ee',
  knifeHandle: '#4a2c14',
  cornCob: '#f2c94c',
  pumpkin: '#e86a17',
  panel: 'rgba(20,12,28,0.72)',
  text: '#fff3d6',
  muted: '#d9c9a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
