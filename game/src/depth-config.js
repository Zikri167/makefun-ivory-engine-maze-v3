// Depth ladder and palette for The Ivory Engine.
// Every depth is harder for a stated reason: a bigger maze, a faster bell,
// more guard bees, more seed packets to gather, and wetter sprinkler beds.

export const PALETTE = {
  ivory: '#f7f0da',
  parchment: '#fbf6e7',
  stoneA: '#f1e7cb',
  stoneB: '#e9dcba',
  ink: '#21392a',
  hedge: '#2f7d4e',
  hedgeDark: '#1e5c38',
  hedgeLight: '#57a86b',
  brass: '#c9972f',
  brassLight: '#e8c15a',
  brassDark: '#8a6414',
  exitRed: '#b3402e',
  exitGreen: '#1f8a4c',
  seedPink: '#e2547a',
  wet: '#7fc4d8',
  beeYellow: '#f6c945',
};

const LADDER = [
  null,
  { cols: 15, rows: 11, bellSec: 18, bees: 1, seeds: 2, turntables: 6, wet: 6, par: 95 },
  { cols: 19, rows: 13, bellSec: 14, bees: 2, seeds: 3, turntables: 10, wet: 10, par: 140 },
  { cols: 23, rows: 15, bellSec: 11, bees: 4, seeds: 5, turntables: 14, wet: 14, par: 190 },
  { cols: 25, rows: 17, bellSec: 9, bees: 5, seeds: 6, turntables: 18, wet: 18, par: 240 },
  { cols: 27, rows: 17, bellSec: 8, bees: 6, seeds: 7, turntables: 22, wet: 22, par: 300 },
];

export function depthConfig(depth) {
  const base = LADDER[Math.min(depth, LADDER.length - 1)];
  const extra = Math.max(0, depth - (LADDER.length - 1));
  return {
    depth,
    cols: base.cols + extra * 2,
    rows: base.rows,
    bellSec: Math.max(6, base.bellSec - extra),
    bees: base.bees + extra,
    seeds: base.seeds + extra,
    turntables: base.turntables + extra * 2,
    wet: base.wet + extra * 2,
    par: base.par + extra * 45,
  };
}

export const DEPTH_NAMES = [
  '',
  'The Potting Shed',
  'The Brass Conservatory',
  'The Bee Belfry',
  'The Sprinkler Vaults',
  'The Heart of the Engine',
];

export function depthName(depth) {
  return DEPTH_NAMES[Math.min(depth, DEPTH_NAMES.length - 1)];
}
