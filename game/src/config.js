// Skyline Courier — shared constants and the seeded random source.
// One world, one seed: every run of the game builds the same island chain,
// so the screenshots are reproducible and the dossier is deterministic.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const DASH_H = 132;
export const VIEWPORT_H = VIEW_H - DASH_H;
export const WORLD_LEN = 9000;
export const SEA_Y = 6;
export const RUNWAY_H = 24;
export const STEP = 1 / 60;
export const SEED = 20261126;

export const RUNWAYS = [
  { name: 'West Strip', x0: 650, x1: 1150 },
  { name: 'East Strip', x0: 7550, x1: 8050 },
];

// Arcade flight model, tuned so a sortie takes about a minute.
export const PLANE = {
  maxPitch: 0.55,
  pitchRate: 1.5,
  accel: 26,
  drag: 0.35,
  climbBleed: 7.5,
  stallSpeed: 26,
  sinkRate: 0.55,
  takeoffSpeed: 28,
  fuelCapacity: 100,
  fuelBurn: 0.55,
  boostBurn: 1.6,
  maxAltitude: 650,
};

export const SCORE = {
  ring: 100,
  landingBase: 300,
  timePar: [100, 130, 150],
};

/** Small deterministic PRNG (mulberry32). */
export function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Feet, for the HUD: the world is metres. */
export function toFeet(metres) {
  return Math.round(metres * 3.28084);
}

/** Knots, for the HUD: the world speed is m/s. */
export function toKnots(ms) {
  return Math.round(ms * 1.94384);
}
