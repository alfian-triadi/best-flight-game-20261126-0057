// Skyline Courier — the cockpit: lit instruments, the HUD tapes, the compass
// and every screen the pilot sees between sorties. The dashboard is drawn,
// never an image, so the instruments are part of the game itself.
import { VIEW_W, VIEW_H, DASH_H, VIEWPORT_H, toFeet, toKnots, clamp } from './config.js';
import { headingOf } from './plane.js';

function mono(size, weight) {
  return `${weight || 'bold'} ${size}px monospace`;
}

function panel(ctx, x, y, w, h, label) {
  ctx.fillStyle = 'rgba(16, 22, 30, 0.92)';
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  if (label) {
    ctx.fillStyle = '#8fd8ff';
    ctx.font = mono(10);
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + 13);
    ctx.textAlign = 'left';
  }
}

/** Artificial horizon: sky and ground split by the pitch, rolled by the bank. */
function drawHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank * 0.5);
  const off = clamp(plane.pitch * r * 1.6, -r, r);
  ctx.fillStyle = '#5aa9e6';
  ctx.fillRect(-r, -r - off, r * 2, r + off);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-r, -off, r * 2, r + off);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, -off);
  ctx.lineTo(r, -off);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#8fd8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings marker.
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - r + 6, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.moveTo(cx + 8, cy);
  ctx.lineTo(cx + r - 6, cy);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawTape(ctx, x, y, w, h, value, unit, step, label) {
  panel(ctx, x, y, w, h, label);
  const mid = y + h / 2 + 4;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 16, w - 6, h - 20, 5);
  ctx.clip();
  ctx.fillStyle = '#0a121c';
  ctx.fillRect(x + 3, y + 16, w - 6, h - 20);
  const pxPerUnit = (h - 20) / (step * 6);
  const base = Math.round(value / step) * step;
  ctx.font = mono(11);
  ctx.textAlign = 'right';
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    if (v < 0) continue;
    const vy = mid - (v - value) * pxPerUnit;
    if (vy < y + 20 || vy > y + h - 6) continue;
    ctx.fillStyle = '#9fd8ef';
    ctx.fillText(String(v), x + w - 10, vy + 4);
    ctx.strokeStyle = 'rgba(143, 216, 255, 0.4)';
    ctx.beginPath();
    ctx.moveTo(x + 6, vy);
    ctx.lineTo(x + 14, vy);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#0a121c';
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x + w - 62, mid - 11, 56, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.font = mono(14);
  ctx.textAlign = 'center';
  ctx.fillText(`${value} ${unit}`, x + w - 34, mid + 5);
  ctx.textAlign = 'left';
}

function drawGauge(ctx, x, y, w, h, frac, label, color, text) {
  panel(ctx, x, y, w, h, label);
  const bx = x + 10;
  const by = y + 24;
  const bw = w - 20;
  const bh = 16;
  ctx.fillStyle = '#0a121c';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 4);
  ctx.fill();
  const g = ctx.createLinearGradient(bx, by, bx + bw, by);
  g.addColorStop(0, color);
  g.addColorStop(1, '#ffd94d');
  ctx.fillStyle = g;
  ctx.shadowColor = color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.roundRect(bx, by, Math.max(2, bw * clamp(frac, 0, 1)), bh, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#eaf6ff';
  ctx.font = mono(12);
  ctx.textAlign = 'center';
  ctx.fillText(text, x + w / 2, by + bh + 18);
  ctx.textAlign = 'left';
}

function drawCompass(ctx, plane) {
  const hdg = headingOf(plane);
  const cx = VIEW_W / 2;
  const y = 56;
  ctx.fillStyle = 'rgba(16, 22, 30, 0.85)';
  ctx.beginPath();
  ctx.roundRect(cx - 190, y, 380, 26, 6);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - 190, y, 380, 26, 6);
  ctx.clip();
  const pxPerDeg = 2.2;
  const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.font = mono(11);
  ctx.textAlign = 'center';
  for (let d = Math.floor((hdg - 90) / 15) * 15; d <= hdg + 90; d += 15) {
    const dd = ((d % 360) + 360) % 360;
    const dx = cx + (d - hdg) * pxPerDeg;
    if (dx < cx - 190 || dx > cx + 190) continue;
    ctx.fillStyle = labels[dd] ? '#ffd94d' : '#9fd8ef';
    ctx.fillText(labels[dd] || String(dd), dx, y + 17);
    ctx.strokeStyle = 'rgba(143, 216, 255, 0.5)';
    ctx.beginPath();
    ctx.moveTo(dx, y + 20);
    ctx.lineTo(dx, y + 25);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(cx, y - 2);
  ctx.lineTo(cx - 6, y - 10);
  ctx.lineTo(cx + 6, y - 10);
  ctx.closePath();
  ctx.fill();
}

/** The top HUD bar and the dashboard. `game` carries plane, mission, score. */
export function drawHud(ctx, game, time) {
  const { plane, mission } = game;
  const alt = Math.max(0, toFeet(plane.y));
  const spd = toKnots(plane.speed);
  const hdg = headingOf(plane);
  // Top bar.
  ctx.fillStyle = 'rgba(10, 16, 24, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, 46);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = mono(13);
  ctx.fillText('SKYLINE COURIER', 14, 19);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = mono(11);
  ctx.fillText(`${mission.name.toUpperCase()}  •  SORTIE ${mission.id}/3`, 14, 36);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = mono(20);
  ctx.fillText(`ALT ${String(alt).padStart(4, '0')} FT`, 400, 30);
  ctx.fillStyle = '#7dff8c';
  ctx.fillText(`SPD ${String(spd).padStart(3, '0')} KT`, 620, 30);
  ctx.fillStyle = '#ff9d6b';
  ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, 800, 30);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#eaf6ff';
  ctx.font = mono(13);
  ctx.fillText(`SCORE ${game.totalScore}`, VIEW_W - 16, 19);
  ctx.fillStyle = '#ffd94d';
  ctx.font = mono(12);
  ctx.fillText(`RINGS ${mission.ringsTaken}/${mission.rings.length}   FUEL ${Math.round(plane.fuel)}%`, VIEW_W - 16, 36);
  ctx.textAlign = 'left';
  drawCompass(ctx, plane);

  // Objective line.
  const ring = mission.rings.find((r) => !r.taken);
  const objective = ring
    ? `Fly through ring ${mission.ringsTaken + 1} of ${mission.rings.length} — then land on ${mission.dest.name}`
    : `All rings flown — land on ${mission.dest.name}`;
  ctx.fillStyle = 'rgba(10, 16, 24, 0.7)';
  ctx.beginPath();
  ctx.roundRect(14, 92, 560, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = mono(12);
  ctx.fillText(`▸ ${objective}`, 24, 108);

  // Dashboard.
  const dy = VIEWPORT_H;
  ctx.fillStyle = '#141a22';
  ctx.fillRect(0, dy, VIEW_W, DASH_H);
  ctx.fillStyle = '#2a323e';
  ctx.fillRect(0, dy, VIEW_W, 3);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = mono(10);
  ctx.fillText('KITE-9  •  COURIER PANEL', 14, dy + 18);
  drawHorizon(ctx, 120, dy + 66, 46, plane);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = mono(10);
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', 120, dy + 124);
  ctx.textAlign = 'left';
  drawTape(ctx, 190, dy + 10, 150, 112, spd, 'KT', 10, 'AIRSPEED');
  drawTape(ctx, 350, dy + 10, 150, 112, alt, 'FT', 100, 'ALTITUDE');
  drawGauge(ctx, 520, dy + 10, 190, 52, plane.fuel / 100, 'FUEL', plane.fuel < 25 ? '#ff5a4d' : '#37e08a', `${Math.round(plane.fuel)}%  •  ${Math.round(plane.fuel * 1.8)}s`);
  drawGauge(ctx, 520, dy + 70, 190, 52, plane.throttle, 'THROTTLE', '#4da6ff', `${Math.round(plane.throttle * 100)}%`);
  // Gear + wind + vertical speed.
  panel(ctx, 730, dy + 10, 170, 112, 'FLIGHT');
  ctx.fillStyle = plane.gearDown ? '#7dff8c' : '#8a97a5';
  ctx.font = mono(12);
  ctx.fillText(`GEAR ${plane.gearDown ? 'DOWN' : 'UP'}`, 744, dy + 44);
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText(`WIND ${mission.wind > 0 ? `E ${mission.wind} KT` : 'CALM'}`, 744, dy + 66);
  ctx.fillText(`V/S ${plane.vy >= 0 ? '+' : ''}${Math.round(plane.vy * 3.28 * 60)} FPM`, 744, dy + 88);
  ctx.fillText(`DMG ${Math.round(plane.damage)}%`, 744, dy + 110);
  // Controls reminder, kept short so it fits the panel.
  ctx.fillStyle = '#8a97a5';
  ctx.font = mono(11);
  ctx.fillText('↑↓ PITCH    ←→ THROTTLE    B TURN', 920, dy + 34);
  ctx.fillText('MOUSE STEER    WHEEL THROTTLE', 920, dy + 56);
  ctx.fillText('CLICK BOOST    P PAUSE    R RESTART', 920, dy + 78);
  ctx.fillStyle = plane.fuel < 25 ? '#ff5a4d' : '#37e08a';
  ctx.font = mono(12);
  ctx.fillText(plane.fuel < 25 ? '⚠ FUEL LOW — GLIDE TO THE STRIP' : 'FUEL OK', 920, dy + 100);
  ctx.fillStyle = '#8a97a5';
  ctx.font = mono(11);
  ctx.fillText('NUSA ANGIN MAIL SERVICE', 920, dy + 120);

  // Flashing stall warning.
  if (!plane.grounded && plane.speed < 26 && plane.speed > 4 && Math.sin(time * 10) > 0) {
    ctx.fillStyle = '#ff5a4d';
    ctx.font = mono(22);
    ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL — NOSE DOWN, THROTTLE UP', VIEW_W / 2, 150);
    ctx.textAlign = 'left';
  }
}

/** Centre-screen transient messages, stacked so they never overlap. */
export function drawMessages(ctx, messages, time) {
  ctx.textAlign = 'center';
  let shown = 0;
  for (const m of messages) {
    const left = m.until - time;
    if (left <= 0) continue;
    const y = 210 + shown * 42;
    shown += 1;
    ctx.globalAlpha = clamp(left, 0, 1);
    ctx.fillStyle = m.color || '#ffd94d';
    ctx.font = mono(m.big ? 30 : 20);
    ctx.fillText(m.text, VIEW_W / 2, y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function overlay(ctx, title, lines, foot, color) {
  ctx.fillStyle = 'rgba(8, 14, 22, 0.5)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = color || '#ffd94d';
  ctx.font = mono(46);
  ctx.fillText(title, VIEW_W / 2, 210);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = mono(16);
  let y = 260;
  for (const line of lines) {
    ctx.fillText(line, VIEW_W / 2, y);
    y += 28;
  }
  if (foot) {
    ctx.fillStyle = '#8fd8ff';
    ctx.font = mono(15);
    ctx.fillText(foot, VIEW_W / 2, y + 26);
  }
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, game) {
  overlay(
    ctx,
    'SKYLINE COURIER',
    [
      'Island mail run — Nusa Angin. You fly the Kite-9, a little prop courier.',
      '',
      `SORTIE ${game.mission.id}/3 — ${game.mission.name.toUpperCase()}`,
      game.mission.brief,
      '',
      'Fly the golden rings in order, then land gently on East Strip.',
      '↑ ↓ pitch  •  ← → throttle  •  B turn around  •  mouse steers, wheel throttles, click boosts',
      'Keys 1 / 2 / 3 choose a sortie.  Watch the fuel — a glider lands nowhere.',
    ],
    'PRESS ENTER TO TAKE OFF',
    '#ffd94d',
  );
}

export function drawPause(ctx) {
  overlay(ctx, 'PAUSED', ['The Kite-9 holds her breath.'], 'P — RESUME    R — RESTART SORTIE', '#8fd8ff');
}

export function drawCrash(ctx, game) {
  const reason = game.crashReason || 'The Kite-9 came down hard.';
  overlay(
    ctx,
    'CRASHED',
    [reason, '', `Rings flown: ${game.mission.ringsTaken}/${game.mission.rings.length}   •   Score kept: ${game.totalScore}`],
    'R — FLY AGAIN',
    '#ff5a4d',
  );
}

export function drawLanded(ctx, game) {
  const s = game.lastScore;
  const lines = s
    ? [
        `${game.mission.name.toUpperCase()} — COMPLETE`,
        '',
        `Rings  ${s.rings}   •   Smooth landing  ${s.smooth}   •   Time bonus  ${s.timeBonus}`,
        `SORTIE SCORE  ${s.total}      TOTAL  ${game.totalScore}`,
      ]
    : [`${game.mission.name.toUpperCase()} — COMPLETE`];
  const foot = game.mission.id < 3 ? 'ENTER — NEXT SORTIE' : 'ENTER — FINAL RESULTS';
  overlay(ctx, 'TOUCHDOWN!', lines, foot, '#7dff8c');
}

export function drawFinal(ctx, game) {
  overlay(
    ctx,
    'ALL SORTIES COMPLETE',
    [
      'Three sorties, one island, no lost mail.',
      '',
      `TOTAL SCORE  ${game.totalScore}`,
      `Rings flown  ${game.totalRings}/${game.totalRingsPossible}`,
    ],
    'R — FLY AGAIN FROM SORTIE 1',
    '#7dff8c',
  );
}
