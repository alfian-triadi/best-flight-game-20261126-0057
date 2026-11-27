// Skyline Courier — the chase view: morning sky, the island, the town,
// the runways, the golden rings and the Kite-9 herself. All art is drawn
// in code; the game ships no image files.
import { VIEW_W, VIEW_H, DASH_H, RUNWAYS, RUNWAY_H, SEA_Y, clamp, lerp } from './config.js';

export const SCALE = 2;
export const VIEWPORT_H = VIEW_H - DASH_H;

export function makeCamera() {
  return { x: 0, y: 0 };
}

export function updateCamera(cam, plane) {
  const targetX = plane.x - 430 / SCALE;
  const targetY = plane.y - (VIEWPORT_H * 0.62) / SCALE;
  cam.x += (targetX - cam.x) * 0.12;
  cam.y += (targetY - cam.y) * 0.12;
}

export function toScreen(cam, wx, wy) {
  return { x: (wx - cam.x) * SCALE, y: VIEWPORT_H - (wy - cam.y) * SCALE };
}

function drawSky(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEWPORT_H);
  g.addColorStop(0, '#6fb3e6');
  g.addColorStop(0.55, '#a8d2ef');
  g.addColorStop(1, '#dceefb');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEWPORT_H);
  // Morning sun, low on the left so the flight path ahead stays clear.
  const sx = 170 - cam.x * 0.02;
  const sy = 92;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 150);
  glow.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 214, 120, 0.45)');
  glow.addColorStop(1, 'rgba(255, 214, 120, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 160, sy - 160, 320, 320);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(sx, sy, 30, 0, Math.PI * 2);
  ctx.fill();
}

function drawClouds(ctx, cam, terrain, time) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (const cloud of terrain.clouds) {
    const cx = (cloud.x - cam.x * 0.55) * SCALE * 0.7 + ((time * cloud.v) % 1400) - 700;
    const wrapped = ((cx % (VIEW_W + 400)) + VIEW_W + 400) % (VIEW_W + 400) - 200;
    const cy = 70 + (cloud.y - 430) * 0.28;
    ctx.beginPath();
    ctx.ellipse(wrapped, cy, cloud.s * 1.6, cloud.s * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(wrapped + cloud.s * 0.8, cy + 6, cloud.s * 0.9, cloud.s * 0.34, 0, 0, Math.PI * 2);
    ctx.ellipse(wrapped - cloud.s * 0.8, cy + 8, cloud.s * 0.8, cloud.s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Birds.
  ctx.strokeStyle = 'rgba(40, 50, 60, 0.8)';
  ctx.lineWidth = 2;
  for (const bird of terrain.birds) {
    const bx = (bird.x - cam.x * 0.8) * SCALE * 0.7;
    const wrapped = ((bx % (VIEW_W + 200)) + VIEW_W + 200) % (VIEW_W + 200) - 100;
    const by = 90 + (bird.y - 200) * 0.5 + Math.sin(time * 2 + bird.p) * 6;
    const flap = Math.sin(time * 7 + bird.p) * 4;
    ctx.beginPath();
    ctx.moveTo(wrapped - 9 * bird.s, by + flap);
    ctx.quadraticCurveTo(wrapped, by - 3, wrapped + 9 * bird.s, by + flap);
    ctx.stroke();
  }
}

function drawSea(ctx, cam) {
  const seaTop = VIEWPORT_H - (SEA_Y - cam.y) * SCALE;
  if (seaTop >= VIEWPORT_H) return;
  const g = ctx.createLinearGradient(0, seaTop, 0, VIEWPORT_H);
  g.addColorStop(0, '#3d8ab0');
  g.addColorStop(1, '#1f5a78');
  ctx.fillStyle = g;
  ctx.fillRect(0, Math.max(0, seaTop), VIEW_W, VIEWPORT_H);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i += 1) {
    const wy = seaTop + 12 + i * 16;
    if (wy > VIEWPORT_H) break;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 16) {
      const y = wy + Math.sin(x * 0.05 + i * 2.1) * 2;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawTerrain(ctx, cam, terrain) {
  const x0 = cam.x - 60;
  const x1 = cam.x + VIEW_W / SCALE + 60;
  ctx.beginPath();
  ctx.moveTo((x0 - cam.x) * SCALE, VIEWPORT_H);
  for (let x = x0; x <= x1; x += 10) {
    const h = terrain.heightAt(x);
    const s = toScreen(cam, x, h);
    ctx.lineTo(s.x, s.y);
  }
  ctx.lineTo((x1 - cam.x) * SCALE, VIEWPORT_H);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, VIEWPORT_H);
  g.addColorStop(0, '#79b45c');
  g.addColorStop(0.6, '#5d9b4a');
  g.addColorStop(1, '#3f7034');
  ctx.fillStyle = g;
  ctx.fill();
  // Sand where the island meets the sea.
  ctx.fillStyle = '#e8d29a';
  for (let x = x0; x <= x1; x += 8) {
    const h = terrain.heightAt(x);
    if (h > 4 && h < 12) {
      const s = toScreen(cam, x, h);
      ctx.fillRect(s.x, s.y, 18, 5);
    }
  }
}

function drawTown(ctx, cam, terrain) {
  const palette = ['#b08a5e', '#8a7f72', '#a66a55', '#7d8ba0', '#96805e'];
  for (const b of terrain.buildings) {
    const ground = terrain.heightAt(b.x + b.w / 2);
    const s = toScreen(cam, b.x, ground);
    const w = b.w * SCALE;
    const h = b.h * SCALE;
    if (s.x + w < -40 || s.x > VIEW_W + 40) continue;
    ctx.fillStyle = palette[Math.floor(b.seed * palette.length)];
    ctx.fillRect(s.x, s.y - h, w, h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(s.x, s.y - h, w, 6);
    // Lit windows.
    const cols = Math.max(2, Math.floor(w / 16));
    const rows = Math.max(2, Math.floor(h / 18));
    for (let cx = 0; cx < cols; cx += 1) {
      for (let cy = 0; cy < rows; cy += 1) {
        const lit = ((cx * 7 + cy * 13 + Math.floor(b.seed * 97)) % 5) < 3;
        ctx.fillStyle = lit ? 'rgba(255, 210, 122, 0.95)' : 'rgba(30, 40, 55, 0.55)';
        ctx.fillRect(s.x + 5 + cx * ((w - 10) / cols), s.y - h + 10 + cy * ((h - 16) / rows), 7, 9);
      }
    }
  }
  // Pine trees.
  for (const t of terrain.trees) {
    const ground = terrain.heightAt(t.x);
    const s = toScreen(cam, t.x, ground);
    if (s.x < -20 || s.x > VIEW_W + 20) continue;
    const size = 16 * t.s;
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(s.x - 1.5, s.y - size * 0.3, 3, size * 0.3);
    ctx.fillStyle = '#2e6b34';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - size);
    ctx.lineTo(s.x - size * 0.55, s.y - size * 0.25);
    ctx.lineTo(s.x + size * 0.55, s.y - size * 0.25);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRunways(ctx, cam, terrain, time) {
  for (const runway of RUNWAYS) {
    const a = toScreen(cam, runway.x0, RUNWAY_H);
    const b = toScreen(cam, runway.x1, RUNWAY_H);
    if (b.x < -60 || a.x > VIEW_W + 60) continue;
    const w = b.x - a.x;
    // Asphalt strip.
    ctx.fillStyle = '#3a3f46';
    ctx.fillRect(a.x, a.y - 3, w, 9);
    ctx.fillStyle = '#565d66';
    ctx.fillRect(a.x, a.y - 3, w, 2);
    // Centreline dashes.
    ctx.fillStyle = '#f5f5f0';
    for (let x = a.x + 12; x < b.x - 12; x += 34) ctx.fillRect(x, a.y + 1, 18, 2);
    // Threshold bars.
    ctx.fillRect(a.x + 6, a.y - 2, 4, 7);
    ctx.fillRect(b.x - 10, a.y - 2, 4, 7);
    // Edge lights, blinking softly.
    const blink = 0.55 + 0.45 * Math.sin(time * 2.4);
    for (let x = runway.x0; x <= runway.x1; x += 100) {
      const p = toScreen(cam, x, RUNWAY_H);
      ctx.fillStyle = `rgba(120, 255, 140, ${blink})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Painted name.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(runway.name.toUpperCase(), a.x + w / 2, a.y - 14);
    ctx.textAlign = 'left';
  }
  // Windsock beside West Strip.
  const ws = toScreen(cam, 1220, terrain.heightAt(1220));
  ctx.strokeStyle = '#c8ccd2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ws.x, ws.y);
  ctx.lineTo(ws.x, ws.y - 34);
  ctx.stroke();
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.moveTo(ws.x, ws.y - 34);
  ctx.lineTo(ws.x + 16, ws.y - 30);
  ctx.lineTo(ws.x, ws.y - 26);
  ctx.closePath();
  ctx.fill();
}

function drawRings(ctx, cam, mission, time) {
  for (const ring of mission.rings) {
    const s = toScreen(cam, ring.x, ring.y);
    if (s.x < -80 || s.x > VIEW_W + 80 || s.y < -80 || s.y > VIEWPORT_H + 80) continue;
    const r = ring.r * SCALE;
    const pulse = 1 + 0.05 * Math.sin(time * 3 + ring.x);
    ctx.save();
    ctx.shadowColor = ring.taken ? 'rgba(120, 255, 140, 0.8)' : 'rgba(255, 201, 60, 0.9)';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = ring.taken ? '#7dff8c' : '#ffc93c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = ring.taken ? 'rgba(125,255,140,0.7)' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * pulse - 6, 0, Math.PI * 2);
    ctx.stroke();
    if (!ring.taken) {
      // Chevron pointing the way through.
      ctx.fillStyle = '#fff2c4';
      ctx.beginPath();
      ctx.moveTo(s.x - 8, s.y - 4);
      ctx.lineTo(s.x + 10, s.y);
      ctx.lineTo(s.x - 8, s.y + 4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#1d5c26';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x - r * 0.4, s.y);
      ctx.lineTo(s.x - r * 0.1, s.y + r * 0.35);
      ctx.lineTo(s.x + r * 0.45, s.y - r * 0.35);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** A guide arrow at the screen edge when the next ring is off-screen. */
export function drawRingGuide(ctx, cam, ring) {
  if (!ring) return;
  const s = toScreen(cam, ring.x, ring.y);
  if (s.x >= -20 && s.x <= VIEW_W + 20 && s.y >= 20 && s.y <= VIEWPORT_H - 20) return;
  const gx = clamp(s.x, 60, VIEW_W - 60);
  const gy = clamp(s.y, 70, VIEWPORT_H - 40);
  const angle = Math.atan2(s.y - gy, s.x - gx);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(255, 201, 60, 0.9)';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 242, 196, 0.95)';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('NEXT RING', gx, gy + 26);
  ctx.textAlign = 'left';
}

export function drawPlane(ctx, cam, plane, time) {
  const s = toScreen(cam, plane.x, plane.y);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(plane.dir, 1);
  ctx.rotate(-plane.pitch + plane.bank * 0.35);
  ctx.scale(2, 2);
  // Soft shadow on the ground far below is skipped: the plane reads by itself.
  // Tail.
  ctx.fillStyle = '#c65a2e';
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.lineTo(-27, -13);
  ctx.lineTo(-21, -13);
  ctx.lineTo(-14, -3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d96f3a';
  ctx.beginPath();
  ctx.moveTo(-22, 2);
  ctx.lineTo(-30, 7);
  ctx.lineTo(-24, 8);
  ctx.lineTo(-15, 4);
  ctx.closePath();
  ctx.fill();
  // Main wing.
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.moveTo(-6, -3);
  ctx.lineTo(6, -4);
  ctx.lineTo(2, 3);
  ctx.lineTo(-10, 3);
  ctx.closePath();
  ctx.fill();
  // Fuselage.
  ctx.fillStyle = '#e8ddc8';
  ctx.beginPath();
  ctx.moveTo(-22, -3);
  ctx.quadraticCurveTo(-24, -6, -14, -6.5);
  ctx.lineTo(12, -6.5);
  ctx.quadraticCurveTo(24, -5, 24, 0);
  ctx.quadraticCurveTo(24, 5, 12, 5.5);
  ctx.lineTo(-14, 5.5);
  ctx.quadraticCurveTo(-24, 5, -22, -3);
  ctx.closePath();
  ctx.fill();
  // Stripe and registration.
  ctx.fillStyle = '#2e6f8e';
  ctx.fillRect(-14, 1.5, 30, 2.4);
  ctx.fillStyle = '#33505e';
  ctx.font = 'bold 5px monospace';
  ctx.fillText('KITE-9', -10, -1.5);
  // Cockpit window, lit.
  ctx.fillStyle = '#9fd8ef';
  ctx.beginPath();
  ctx.moveTo(8, -6);
  ctx.lineTo(16, -5.4);
  ctx.lineTo(15, -1.5);
  ctx.lineTo(8, -1.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(10, -5, 3, 2.4);
  // Landing gear.
  if (plane.gearDown) {
    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, 5);
    ctx.lineTo(-8, 10);
    ctx.moveTo(10, 5);
    ctx.lineTo(10, 10);
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(-8, 11.5, 2.6, 0, Math.PI * 2);
    ctx.arc(10, 11.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spinning prop: a blurred disc and two blades.
  ctx.fillStyle = 'rgba(180, 190, 200, 0.28)';
  ctx.beginPath();
  ctx.ellipse(25, 0, 2.4, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 60, 60, 0.85)';
  ctx.lineWidth = 2;
  const a = plane.prop;
  ctx.beginPath();
  ctx.moveTo(25 + Math.cos(a) * 12, Math.sin(a) * 12);
  ctx.lineTo(25 - Math.cos(a) * 12, -Math.sin(a) * 12);
  ctx.stroke();
  // Navigation lights, blinking.
  const blink = Math.sin(time * 6) > 0;
  if (blink) {
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(-24, -4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#37e08a';
  ctx.beginPath();
  ctx.arc(4, -4.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function spawnRingBurst(particles, x, y) {
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2 + Math.random() * 0.4;
    const sp = 14 + Math.random() * 26;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7, max: 0.7, size: 2 + Math.random() * 2.5, color: '#ffd94d' });
  }
}

export function spawnCrashSmoke(particles, x, y) {
  for (let i = 0; i < 34; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 4 + Math.random() * 18;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp * 0.6 + 6, life: 1.4, max: 1.4, size: 4 + Math.random() * 7, color: i % 3 === 0 ? '#ff8a3c' : '#5a5a5a' });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const pt = particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 4 * dt;
  }
}

function drawParticles(ctx, cam, particles) {
  for (const pt of particles) {
    const s = toScreen(cam, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, pt.size * (1 + (1 - pt.life / pt.max) * 1.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Draw the whole world behind the dashboard. */
export function drawScene(ctx, game, time) {
  const { cam, terrain, mission, plane, particles } = game;
  drawSky(ctx, cam, time);
  drawClouds(ctx, cam, terrain, time);
  drawSea(ctx, cam);
  drawTerrain(ctx, cam, terrain);
  drawTown(ctx, cam, terrain);
  drawRunways(ctx, cam, terrain, time);
  drawRings(ctx, cam, mission, time);
  drawPlane(ctx, cam, plane, time);
  drawParticles(ctx, cam, particles);
}
