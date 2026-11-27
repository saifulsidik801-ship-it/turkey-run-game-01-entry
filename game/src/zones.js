// Gobble Dash v3 — stage definitions. One job: what each stretch of the
// 1200 m run looks like, how fast it plays, and what hunts you there.
// The run is four places, not one flat farm: farmyard, cornfield, kitchen
// yard, woods. Distance bands are the stage boundaries; the renderer and
// the world generator both read these tables, so a stage change is a data
// change, never a special case in the loop.
export const STAGES = [
  {
    id: 'farm',
    name: 'FARMYARD',
    short: 'Farm',
    startM: 0,
    endM: 300,
    sky: ['#2c1a3e', '#7a3a4a', '#e08a3c', '#f7c95c'],
    ground: ['#7a5230', '#5a3a20', '#33200f'],
    ridgeFar: '#5a3348',
    ridgeNear: '#40233a',
    speedMult: 1.0,
    knifeEvery: 6.5,
    gapShrink: 0.55,
    hazards: ['fence', 'hay'],
    clearBanner: 'FARMYARD CLEARED — INTO THE CORN!',
    enterBanner: 'THE FARMYARD — RUN!',
  },
  {
    id: 'corn',
    name: 'CORN FIELD',
    short: 'Corn',
    startM: 300,
    endM: 600,
    sky: ['#1e2a1a', '#4a5a26', '#b98a2e', '#f2c531'],
    ground: ['#8a6a2a', '#6b4e1e', '#3a2a10'],
    ridgeFar: '#3a4a1e',
    ridgeNear: '#2c3a16',
    speedMult: 1.08,
    knifeEvery: 5.2,
    gapShrink: 0.65,
    hazards: ['scarecrow', 'pumpkinball', 'hay'],
    clearBanner: 'CORN FIELD CLEARED — THE KITCHEN!',
    enterBanner: 'THE CORN FIELD — WEAVE!',
  },
  {
    id: 'kitchen',
    name: 'KITCHEN YARD',
    short: 'Kitchen',
    startM: 600,
    endM: 900,
    sky: ['#241428', '#5a2340', '#a83c2c', '#ff9a3c'],
    ground: ['#6b3a24', '#4e2818', '#2a140c'],
    ridgeFar: '#3a1e2c',
    ridgeNear: '#2a1420',
    speedMult: 1.16,
    knifeEvery: 3.8,
    gapShrink: 0.75,
    hazards: ['oven', 'pot', 'fence'],
    clearBanner: 'KITCHEN YARD CLEARED — THE WOODS!',
    enterBanner: 'THE KITCHEN YARD — THE COOK IS OUT!',
  },
  {
    id: 'woods',
    name: 'THE WOODS',
    short: 'Woods',
    startM: 900,
    endM: 1200,
    sky: ['#0e1a24', '#1e3a2a', '#2e5a34', '#7a8a3c'],
    ground: ['#3a2e1e', '#2a2114', '#14100a'],
    ridgeFar: '#12241a',
    ridgeNear: '#0c1a12',
    speedMult: 1.25,
    knifeEvery: 5.0,
    gapShrink: 0.85,
    hazards: ['branch', 'root', 'hay'],
    clearBanner: 'DINNER CANCELLED!',
    enterBanner: 'THE WOODS — ALMOST HOME!',
  },
];

export function stageIndex(distM) {
  if (distM < 300) return 0;
  if (distM < 600) return 1;
  if (distM < 900) return 2;
  return 3;
}

export function stageFor(distM) {
  return STAGES[stageIndex(distM)];
}

// Distance (m) of the next stage gate ahead of distM, or null past the last.
export function nextGateM(distM) {
  for (const s of STAGES) {
    if (distM < s.startM) return s.startM;
    if (distM < s.endM) return s.endM;
  }
  return null;
}
