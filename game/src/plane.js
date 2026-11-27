// Skyline Courier — the courier plane: arcade flight physics, fuel, damage,
// take-off, turning around, and landing. The plane is a small prop courier,
// the "Kite-9", flown east or west along the island.
import { PLANE, RUNWAYS, clamp, lerp } from './config.js';

export function makePlane(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    speed: 0,
    pitch: 0,
    dir: 1,
    throttle: 0,
    fuel: PLANE.fuelCapacity,
    grounded: true,
    turning: 0,
    turnFrom: 1,
    crashed: false,
    landed: false,
    stopped: false,
    vy: 0,
    prop: 0,
    gearDown: true,
    damage: 0,
    bank: 0,
    lastTouchVy: 0,
    lastTouchSpeed: 0,
  };
}

/** Is the plane over a runway strip (either one)? Returns the runway or null. */
export function runwayUnder(x) {
  for (const runway of RUNWAYS) {
    if (x >= runway.x0 && x <= runway.x1) return runway;
  }
  return null;
}

/**
 * Advance the plane one fixed step. `input` carries the pilot's wishes for
 * this step: pitchTarget (-1..1, or null to hold), throttleDelta, turn, boost.
 * Returns a list of events: { type: 'liftoff' | 'touchdown' | 'rough' |
 * 'crash' | 'stopped' | 'stall' | 'fuelEmpty' | 'turned', ... }.
 */
export function stepPlane(p, input, dt, env) {
  const events = [];
  const terrain = env.terrain;
  const groundY = terrain.heightAt(p.x);
  p.prop += dt * (4 + p.throttle * 42 + p.speed * 0.25);

  // Turning around: a 1.2 s banked turn through south, heading 090 -> 270.
  if (input.turn && p.turning === 0 && !p.grounded && !p.crashed) {
    p.turning = 0.0001;
    p.turnFrom = p.dir;
  }
  if (p.turning > 0) {
    p.turning += dt / 1.2;
    const t = Math.min(1, p.turning);
    p.bank = Math.sin(t * Math.PI) * 0.9;
    if (t >= 0.5 && p.dir === p.turnFrom) {
      p.dir = -p.turnFrom;
      events.push({ type: 'turned', dir: p.dir });
    }
    if (t >= 1) {
      p.turning = 0;
      p.bank = 0;
    }
  }

  // Throttle: keyboard steps, mouse wheel, or a held boost.
  if (input.throttleDelta) p.throttle = clamp(p.throttle + input.throttleDelta, 0, 1);
  if (input.boost && p.fuel > 0) p.throttle = 1;
  if (p.fuel <= 0) {
    if (p.throttle > 0) events.push({ type: 'fuelEmpty' });
    p.throttle = 0;
  }

  // Pitch: ease toward the target; the plane resists a little when slow.
  const authority = clamp(p.speed / PLANE.stallSpeed, 0.35, 1);
  const targetPitch = input.pitchTarget === null || input.pitchTarget === undefined
    ? p.pitch * 0.94
    : clamp(input.pitchTarget, -1, 1) * PLANE.maxPitch;
  p.pitch += clamp(targetPitch - p.pitch, -PLANE.pitchRate * authority * dt, PLANE.pitchRate * authority * dt);

  if (p.grounded) {
    p.y = groundY + 1.2;
    p.vy = 0;
    p.speed += p.throttle * 30 * dt;
    p.speed = Math.max(0, p.speed - 2 * dt);
    p.x += p.dir * p.speed * dt;
    // A landing rollout stays on the ground until the plane stops: no
    // take-off again from a touchdown, however fast it is still rolling.
    if (p.speed >= PLANE.takeoffSpeed && !p.landed) {
      p.grounded = false;
      p.y = groundY + 1.6;
      events.push({ type: 'liftoff' });
    }
    p.gearDown = true;
  } else {
    // Airborne: thrust minus drag minus the cost of climbing, plus a stall sink.
    const accel = p.throttle * PLANE.accel - PLANE.drag * p.speed - PLANE.climbBleed * Math.sin(p.pitch);
    p.speed = Math.max(0, p.speed + accel * dt);
    const stallSink = Math.max(0, PLANE.stallSpeed - p.speed) * PLANE.sinkRate;
    if (p.speed < PLANE.stallSpeed && p.speed > 4 && !p._stallWarned) {
      events.push({ type: 'stall' });
      p._stallWarned = true;
    }
    if (p.speed >= PLANE.stallSpeed + 4) p._stallWarned = false;
    p.vy = p.speed * Math.sin(p.pitch) - stallSink;
    p.y += p.vy * dt;
    p.x += p.dir * p.speed * Math.cos(p.pitch) * dt;
    p.x += (env.wind || 0) * dt;
    if (env.gust) p.x += Math.sin(env.time * 1.7) * env.gust * dt;
    if (p.y > PLANE.maxAltitude) {
      p.y = PLANE.maxAltitude;
      p.pitch = Math.min(p.pitch, 0);
    }
    p.gearDown = p.y < groundY + 55 || p.speed < 40;
  }

  // Fuel burns with the throttle; boost burns faster.
  if (p.throttle > 0) {
    p.fuel -= (PLANE.fuelBurn * p.throttle + (input.boost ? PLANE.boostBurn : 0)) * dt;
    if (p.fuel < 0) p.fuel = 0;
  }

  // World edges: turn the plane around instead of letting it fly off the map.
  if (p.x < 90) {
    p.x = 90;
    if (p.dir < 0 && !p.grounded) {
      p.dir = 1;
      events.push({ type: 'turned', dir: 1, edge: true });
    }
  }
  if (p.x > 8910) {
    p.x = 8910;
    if (p.dir > 0 && !p.grounded) {
      p.dir = -1;
      events.push({ type: 'turned', dir: -1, edge: true });
    }
  }

  // Ground contact: a landing, a rough touchdown, or a crash.
  if (!p.grounded && p.y <= groundY + 1.2) {
    const runway = runwayUnder(p.x);
    const vyAtTouch = p.vy;
    const speedAtTouch = p.speed;
    p.lastTouchVy = vyAtTouch;
    p.lastTouchSpeed = speedAtTouch;
    const gentle = vyAtTouch > -7 && speedAtTouch <= 62;
    const survivable = vyAtTouch > -4.5 && speedAtTouch <= 45;
    if (runway && gentle) {
      p.grounded = true;
      p.landed = true;
      p.y = groundY + 1.2;
      p.vy = 0;
      p.pitch = 0;
      events.push({ type: 'touchdown', runway: runway.name, vy: vyAtTouch, speed: speedAtTouch });
    } else if (survivable) {
      p.damage += 25;
      p.grounded = true;
      p.landed = true;
      p.y = groundY + 1.2;
      p.vy = 0;
      p.pitch = 0;
      events.push({ type: 'rough', runway: runway ? runway.name : null, vy: vyAtTouch, speed: speedAtTouch });
    } else {
      p.crashed = true;
      p.y = groundY + 1.2;
      events.push({ type: 'crash', vy: vyAtTouch, speed: speedAtTouch, water: groundY <= 6 });
    }
  }

  // Rolling out after a touchdown: throttle idle, brakes bite, then the
  // plane stops. A stopped plane may take off again (see 'stopped').
  if (p.grounded && p.landed && !p.stopped) {
    p.throttle = 0;
    p.speed = Math.max(0, p.speed - 16 * dt);
    if (p.speed <= 3) {
      p.stopped = true;
      events.push({ type: 'stopped' });
    }
  }

  return events;
}

/** Heading in degrees: 090 eastbound, 270 westbound, sweeping through 180 in a turn. */
export function headingOf(p) {
  if (p.turning > 0) {
    const t = Math.min(1, p.turning);
    const from = p.turnFrom > 0 ? 90 : 270;
    const to = p.turnFrom > 0 ? 270 : 90;
    const sweep = from < to ? to - from : -(from - to);
    return Math.round((from + sweep * t + 360) % 360);
  }
  return p.dir > 0 ? 90 : 270;
}
