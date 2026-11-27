// Turkey Run — configuration.
//
// One place for every tuning number: the field, the turkey's physics, the
// farmer's chase, the three stages (farmyard, garden, kitchen), the obstacle
// catalog and the autumn palettes. Nothing here loads anything; it is pure data.

/** Logical canvas size. The page scales it to the window. */
export const VIEW = { width: 960, height: 540 };

/** Y of the ground line, in logical pixels. */
export const GROUND_Y = 470;

/** How many logical pixels one metre of running is. */
export const PX_PER_METER = 40;

/** The turkey's physics: a floaty jump that clears the tallest oven, and a duck. */
export const TURKEY = {
  x: 200,
  width: 62,
  height: 64,
  duckHeight: 34,
  gravity: 2100,
  jumpVelocity: -1050,
  duckSeconds: 0.55,
};

/** Running speed in metres per second: it grows with distance. */
export const SPEED = {
  base: 7,
  perMeter: 0.0065,
  max: 13.5,
};

/** How far the turkey gets: three hearts, and the woods at 1000 m. */
export const RUN = {
  lives: 3,
  escapeMeters: 1000,
  /** Seconds of mercy after a hit, while the turkey flashes. */
  invulnerableSeconds: 1.4,
  /** How long a stumble slows the turkey down. */
  stumbleSeconds: 0.45,
};

/** The farmer behind the turkey: his gap in pixels, and how it moves. */
export const FARMER = {
  startGap: 150,
  maxGap: 150,
  /** How much closer he gets on every hit. */
  closeOnHit: 55,
  /** How fast the gap opens again while the turkey runs clean. */
  recoverPerSecond: 5,
  /** Under this gap he is right on the turkey's tail. */
  warningGap: 80,
};

/** The three stages, in order, with the distance where each begins. */
export const STAGES = [
  { name: 'THE FARMYARD', fromMeters: 0 },
  { name: 'THE GARDEN', fromMeters: 250 },
  { name: 'THE KITCHEN', fromMeters: 550 },
];

/**
 * Every obstacle kind. `action` says what the turkey must do: jump it, or
 * duck under it. Duck obstacles hang at head height; the rest stand on the
 * ground. `slide` kinds rush toward the turkey on their own.
 */
export const OBSTACLES = {
  fence: { width: 30, height: 56, action: 'jump', label: 'fence' },
  hay: { width: 66, height: 48, action: 'jump', label: 'hay bale' },
  pumpkin: { width: 46, height: 40, action: 'jump', label: 'pumpkin' },
  line: { width: 96, height: 14, action: 'duck', hang: 44, label: 'clothesline' },
  scarecrow: { width: 42, height: 74, action: 'jump', label: 'scarecrow' },
  barrow: { width: 74, height: 46, action: 'jump', label: 'wheelbarrow' },
  branch: { width: 110, height: 14, action: 'duck', hang: 44, label: 'low branch' },
  oven: { width: 96, height: 92, action: 'jump', label: 'oven' },
  knife: { width: 78, height: 26, action: 'jump', slide: 90, label: 'carving knife' },
  pot: { width: 58, height: 52, action: 'jump', label: 'cooking pot' },
  pan: { width: 96, height: 14, action: 'duck', hang: 44, label: 'hanging pan' },
};

/** Which obstacles each stage throws at the turkey. */
export const STAGE_OBSTACLES = [
  ['fence', 'hay', 'pumpkin', 'line'],
  ['scarecrow', 'barrow', 'branch', 'pumpkin', 'fence'],
  ['oven', 'knife', 'pot', 'pan'],
];

/** Pickups: corn for points, a golden feather for a big bonus. */
export const PICKUPS = {
  corn: { points: 50, radius: 15 },
  feather: { points: 150, radius: 14 },
};

/** Points for clearing an obstacle without touching it. */
export const DODGE_POINTS = 10;

/**
 * Spawning: the gap between one obstacle and the next, in seconds of running.
 * The gap shrinks as the turkey speeds up, but never below the time a jump
 * needs — it stays above the jump's full airtime, so a landing is never
 * straight onto the next obstacle, and a run is always survivable.
 */
export const SPAWN = {
  gapSeconds: 1.15,
  gapMinSeconds: 1.1,
  gapPerMeter: 0.00045,
  /** Chance a pickup rides above an obstacle, tempting a jump. */
  pickupOverObstacle: 0.45,
  /** Chance a pickup line appears between obstacles instead. */
  pickupLine: 0.3,
};

/** One autumn palette per stage: sky, sun, ground and props. */
export const PALETTES = [
  {
    skyTop: '#ffb36b',
    skyBottom: '#ffe3a3',
    sun: '#fff3c4',
    far: '#c97e4a',
    ground: '#8a9a4b',
    groundDark: '#6f7d38',
    path: '#d9a75f',
    accent: '#d94f3d',
  },
  {
    skyTop: '#f6a55c',
    skyBottom: '#ffd28f',
    sun: '#ffedbe',
    far: '#a85f3c',
    ground: '#6f8f3e',
    groundDark: '#55702c',
    path: '#c98f4e',
    accent: '#e07856',
  },
  {
    skyTop: '#e8c9a0',
    skyBottom: '#d9a066',
    sun: '#fff0c8',
    far: '#8a5a3b',
    ground: '#b5763f',
    groundDark: '#96602f',
    path: '#c98a4e',
    accent: '#c93b2e',
  },
];

/** The turkey's own colours. */
export const TURKEY_COLORS = {
  body: '#8b5a2b',
  dark: '#6b4423',
  wing: '#a06a35',
  tail: ['#c96f2e', '#8b5a2b', '#d9a441', '#a8542a', '#e0b34a'],
  wattle: '#d63031',
  beak: '#e8a33d',
  leg: '#e07830',
};

/** The farmer, and the chef he becomes in the kitchen. */
export const FARMER_COLORS = {
  skin: '#f0c08a',
  shirt: '#d94f3d',
  overalls: '#3d6b9e',
  hat: '#e8c95a',
  boots: '#5a3a22',
  chefHat: '#f5f0e6',
  apron: '#f5f0e6',
};
