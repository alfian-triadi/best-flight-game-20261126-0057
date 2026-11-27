// Skyline Courier — the island of Nusa Angin: terrain, town, sea and sky.
// Everything is generated from the seed, so the same seed always draws the
// same recognisable coastline: a bay in the west, a lit town in the middle,
// pine hills in the east, and a runway strip at each end.
import { RUNWAYS, RUNWAY_H, SEA_Y, WORLD_LEN, mulberry32, smoothstep } from './config.js';

function latticeNoise(rng, spacing, length) {
  const count = Math.ceil(length / spacing) + 2;
  const points = [];
  for (let i = 0; i < count; i += 1) points.push(rng());
  return function noise(x) {
    const fi = x / spacing;
    const i = Math.max(0, Math.min(count - 2, Math.floor(fi)));
    const t = fi - i;
    const u = t * t * (3 - 2 * t);
    return points[i] * (1 - u) + points[i + 1] * u;
  };
}

export function makeTerrain(seed) {
  const rng = mulberry32(seed);
  const noise = latticeNoise(rng, 220, WORLD_LEN);
  const noise2 = latticeNoise(rng, 640, WORLD_LEN);

  function rawHeight(x) {
    const coast = smoothstep(380, 1300, x) * (1 - smoothstep(8300, 8800, x));
    return coast * (26 + 34 * noise(x) + 18 * noise2(x));
  }

  function heightAt(x) {
    let h = rawHeight(x);
    for (const runway of RUNWAYS) {
      const inside =
        smoothstep(runway.x0 - 180, runway.x0 + 60, x) *
        (1 - smoothstep(runway.x1 - 60, runway.x1 + 180, x));
      h = h * (1 - inside) + RUNWAY_H * inside;
    }
    return Math.max(0, h);
  }

  // The town: lit buildings along the flat middle of the island.
  const buildings = [];
  let bx = 3050;
  while (bx < 4650) {
    const w = 34 + rng() * 34;
    const h = 18 + rng() * 46;
    buildings.push({ x: bx, w, h, seed: rng() });
    bx += w + 26 + rng() * 60;
  }

  // Pine trees on the hills, kept clear of the runways and the town.
  const trees = [];
  for (let i = 0; i < 110; i += 1) {
    const x = 1300 + rng() * 6900;
    const onRunway = RUNWAYS.some((r) => x > r.x0 - 220 && x < r.x1 + 220);
    const inTown = x > 2950 && x < 4750;
    if (onRunway || inTown) continue;
    trees.push({ x, s: 0.7 + rng() * 0.9, seed: rng() });
  }

  // Drifting clouds, drawn with parallax against the camera.
  const clouds = [];
  for (let i = 0; i < 16; i += 1) {
    clouds.push({ x: rng() * WORLD_LEN, y: 430 + rng() * 190, s: 30 + rng() * 42, v: 1.5 + rng() * 2.5 });
  }

  // Birds crossing the sky.
  const birds = [];
  for (let i = 0; i < 9; i += 1) {
    birds.push({ x: rng() * WORLD_LEN, y: 200 + rng() * 220, s: 0.8 + rng() * 0.7, p: rng() * 6.28 });
  }

  return { heightAt, buildings, trees, clouds, birds, seaY: SEA_Y };
}
