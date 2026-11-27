// Skyline Courier — the three sorties. Each one: take off from West Strip,
// fly the golden rings in order over the island, then put the Kite-9 down
// on East Strip. Later sorties add wind, gusts, tighter rings and less fuel.
import { RUNWAYS } from './config.js';

export const MISSIONS = [
  {
    id: 1,
    name: 'First Light Run',
    brief: 'Take off from West Strip, fly all 5 rings over the bay and the town, then land on East Strip.',
    ringXs: [1700, 2500, 3400, 4300, 5200],
    ringAlts: [120, 150, 190, 150, 120],
    ringRadius: 30,
    fuel: 100,
    wind: 0,
    gust: 0,
    parTime: 100,
  },
  {
    id: 2,
    name: 'Town Hop',
    brief: 'Seven rings, low over the rooftops and high over the pine hills, with a crosswind all the way. Land on East Strip.',
    ringXs: [1500, 2300, 3100, 3900, 4700, 5600, 6400],
    ringAlts: [120, 170, 210, 150, 190, 140, 170],
    ringRadius: 28,
    fuel: 100,
    wind: 4,
    gust: 0,
    parTime: 130,
  },
  {
    id: 3,
    name: 'Storm Courier',
    brief: 'Eight rings in gusting wind and only 85 fuel. Fly clean, land gentle — the mail must get through.',
    ringXs: [1400, 2100, 2800, 3600, 4400, 5200, 6000, 6900],
    ringAlts: [120, 170, 150, 200, 130, 180, 140, 170],
    ringRadius: 26,
    fuel: 85,
    wind: 7,
    gust: 3,
    parTime: 150,
  },
];

/** Build a mission's rings against the terrain: each ring hangs above the ground. */
export function buildMission(def, terrain) {
  const rings = def.ringXs.map((x, i) => ({
    x,
    y: terrain.heightAt(x) + def.ringAlts[i],
    r: def.ringRadius,
    taken: false,
  }));
  return {
    ...def,
    rings,
    dest: RUNWAYS[1],
    home: RUNWAYS[0],
    ringsTaken: 0,
    time: 0,
    score: 0,
  };
}

/** The next ring the pilot must fly through, or null when all are taken. */
export function nextRing(mission) {
  for (const ring of mission.rings) {
    if (!ring.taken) return ring;
  }
  return null;
}

/** Score a finished sortie: rings (already banked live) plus a smooth-landing and time bonus. */
export function scoreMission(mission, touchdown) {
  const rings = mission.score;
  const smooth = touchdown ? Math.max(0, Math.round(300 - Math.abs(touchdown.vy) * 28 - Math.max(0, touchdown.speed - 40) * 6)) : 0;
  const timeBonus = Math.max(0, Math.round((mission.parTime - mission.time) * 2));
  return { rings, smooth, timeBonus, total: rings + smooth + timeBonus };
}
