// Skyline Courier — the screenshot scenes behind ?shot=start|play|ring|land.
// Each scene plays the real rules forward from a fresh sortie, steered by a
// simple autopilot (pitch toward the next ring or the glide path, throttle
// to hold speed), so every frame is what a short game really looks like and
// the same seed always gives the same frame.
import { STEP, clamp } from './config.js';
import { nextRing } from './missions.js';

const SAMPLE = STEP;

/** Steer the plane toward `target` ({x, y}) at a held speed. */
function autopilot(game, target, holdSpeed) {
  const { plane } = game;
  const dx = (target.x - plane.x) * plane.dir;
  const dy = target.y - plane.y;
  let pitch = 0;
  if (dx > 0) pitch = Math.atan2(dy, Math.max(60, dx));
  else pitch = 0.05;
  const throttle = plane.speed < holdSpeed - 6 ? 0.9 : plane.speed > holdSpeed + 6 ? 0.3 : 0.62;
  return { pitchTarget: clamp(pitch / 0.55, -0.6, 0.8), throttleDelta: throttle - plane.throttle, turn: dx < -60, boost: false };
}

function stepGame(game, input) {
  game.step(SAMPLE, input);
}

/**
 * Stage `name` on a fresh game and return the screen to draw over it.
 * Names: start (title, plane on the strip), play (mid-flight, rings ahead),
 * ring (closing on a ring), land (final approach, gear down, strip ahead).
 */
export function stageShot(name, game) {
  game.reset(0);
  if (name === 'start') {
    for (let i = 0; i < 2 / SAMPLE; i += 1) stepGame(game, { pitchTarget: null, throttleDelta: 0.3 - game.plane.throttle, turn: false, boost: false });
    game.screen = 'title';
    return 'title';
  }
  // The play scenes run the real loop: screen 'play' so rings collect and
  // the autopilot's own screen checks behave like a live game.
  game.screen = 'play';
  if (name === 'play') {
    for (let i = 0; i < 38 / SAMPLE; i += 1) {
      const ring = nextRing(game.mission);
      if (!ring) break;
      stepGame(game, autopilot(game, ring, 62));
      if (game.screen !== 'play') break;
    }
    return game.screen;
  }
  if (name === 'ring') {
    // Fly until the third ring is about 200 m ahead and in frame.
    for (let i = 0; i < 90 / SAMPLE; i += 1) {
      const ring = nextRing(game.mission);
      if (!ring) break;
      if (game.mission.ringsTaken >= 2 && (ring.x - game.plane.x) * game.plane.dir < 220) break;
      stepGame(game, autopilot(game, ring, 62));
      if (game.screen !== 'play') break;
    }
    return game.screen;
  }
  // land: fly the whole sortie, then hold the glide path to East Strip.
  for (let i = 0; i < 400 / SAMPLE; i += 1) {
    if (game.screen === 'landed' || game.screen === 'crash') break;
    const ring = nextRing(game.mission);
    if (ring) {
      stepGame(game, autopilot(game, ring, 62));
    } else {
      // Final approach: track a 3-degree glide line to the touchdown zone,
      // aiming 150 m ahead so the plane follows the line down to the strip
      // instead of orbiting a fixed point.
      const dest = game.mission.dest;
      const touchX = dest.x0 + 60;
      const dist = (touchX - game.plane.x) * game.plane.dir;
      const ground = game.terrain.heightAt(touchX);
      let target;
      let hold;
      if (dist > 0) {
        const ahead = dist > 300 ? 150 : 80;
        const aheadX = game.plane.x + game.plane.dir * ahead;
        const aheadDist = (touchX - aheadX) * game.plane.dir;
        const glideY = ground + Math.max(2, aheadDist * 0.06);
        // Clear the pine hills before the strip: a terrain floor sampled
        // under the plane and ahead of it, fading out as the touchdown
        // zone nears so the plane can settle onto the runway.
        const margin = 22 * clamp((dist - 100) / 400, 0, 1);
        let floorY = -Infinity;
        for (const sx of [0, 75, 150, 225]) {
          floorY = Math.max(floorY, game.terrain.heightAt(game.plane.x + game.plane.dir * sx));
        }
        floorY += margin;
        target = { x: aheadX, y: Math.max(glideY, floorY) };
        hold = dist > 500 ? 56 : 46;
      } else {
        // Overshot the touchdown zone: settle onto the strip ahead, close.
        target = { x: game.plane.x + game.plane.dir * 80, y: ground + 1 };
        hold = 40;
      }
      stepGame(game, autopilot(game, target, hold));
    }
    if (game.plane.landed) break;
  }
  return game.screen;
}
