// Skyline Courier — the game itself: screens, the fixed-step loop, ring
// collection, scoring, messages, and the ?shot= staging for screenshots.
// The game is a single canvas; every file it loads lives under game/.
import { VIEW_W, VIEW_H, STEP, SEED, clamp } from './config.js';
import { makeTerrain } from './terrain.js';
import { makePlane, stepPlane, runwayUnder } from './plane.js';
import { MISSIONS, buildMission, nextRing, scoreMission } from './missions.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { makeCamera, updateCamera, drawScene, drawRingGuide, spawnRingBurst, spawnCrashSmoke, updateParticles, toScreen } from './render.js';
import { drawHud, drawMessages, drawTitle, drawPause, drawCrash, drawLanded, drawFinal } from './hud.js';
import { stageShot } from './shots.js';

const SCREENS = ['title', 'play', 'pause', 'crash', 'landed', 'final'];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.terrain = makeTerrain(SEED);
    this.cam = makeCamera();
    this.input = new Input(canvas);
    this.sound = new SoundBank();
    this.particles = [];
    this.messages = [];
    this.time = 0;
    this.totalScore = 0;
    this.totalRings = 0;
    this.totalRingsPossible = MISSIONS.reduce((n, m) => n + m.ringXs.length, 0);
    this.lastScore = null;
    this.crashReason = '';
    this.screen = 'title';
    this.shotMode = null;
    this.input.onFirstGesture = () => this.sound.ensure();
    this.reset(0);
    this._acc = 0;
    this._last = 0;
  }

  reset(missionIndex) {
    this.missionIndex = missionIndex;
    this.mission = buildMission(MISSIONS[missionIndex], this.terrain);
    const home = this.mission.home;
    const spawnX = home.x0 + 60;
    this.plane = makePlane({ x: spawnX, y: this.terrain.heightAt(spawnX) + 1.2 });
    this.plane.fuel = this.mission.fuel;
    this.particles = [];
    this.messages = [];
    this.lastScore = null;
    this.crashReason = '';
    this.screen = 'title';
    this.cam.x = this.plane.x - 215;
    this.cam.y = this.plane.y - 176;
  }

  say(text, seconds, color, big) {
    this.messages.push({ text, until: this.time + seconds, color: color || '#ffd94d', big: !!big, y: 210 });
    if (this.messages.length > 4) this.messages.shift();
  }

  startMission() {
    this.screen = 'play';
    this.say(`${this.mission.name.toUpperCase()} — TAKE OFF!`, 2.5, '#7dff8c', true);
    this.sound.ensure();
    this.sound.click();
  }

  /** One fixed step of the simulation. `input` is the pilot's wishes. */
  step(dt, input) {
    this.time += dt;
    const plane = this.plane;
    const mission = this.mission;
    if (this.screen === 'play') mission.time += dt;
    const env = { terrain: this.terrain, wind: mission.wind, gust: mission.gust, time: this.time };
    const events = stepPlane(plane, input, dt, env);
    for (const ev of events) {
      if (ev.type === 'liftoff') this.say('AIRBORNE — GEAR UP, FLY THE RINGS', 2.5, '#8fd8ff');
      if (ev.type === 'stall') this.say('STALL WARNING', 2, '#ff5a4d', true);
      if (ev.type === 'fuelEmpty') this.say('FUEL EMPTY — GLIDE!', 3, '#ff5a4d', true);
      if (ev.type === 'touchdown') {
        this.sound.land();
        const smooth = ev.vy > -3 ? 'SMOOTH' : 'FIRM';
        this.say(`${smooth} TOUCHDOWN ON ${ev.runway.toUpperCase()}`, 2.5, '#7dff8c', true);
        if (ev.runway === mission.dest.name && mission.ringsTaken === mission.rings.length) {
          this.lastScore = scoreMission(mission, ev);
          this.totalScore += this.lastScore.smooth + this.lastScore.timeBonus;
          this.totalRings += mission.ringsTaken;
        }
      }
      if (ev.type === 'rough') {
        this.sound.land();
        this.say('ROUGH TOUCHDOWN — 25% DAMAGE', 2.5, '#ff9d6b', true);
      }
      if (ev.type === 'crash') {
        this.screen = 'crash';
        this.crashReason = ev.water
          ? 'The Kite-9 ditched in the bay — the mail got wet.'
          : ev.vy < -12
            ? 'The Kite-9 hit the ground too hard.'
            : 'The Kite-9 ran out of sky over the hills.';
        spawnCrashSmoke(this.particles, plane.x, plane.y + 6);
        this.sound.crash();
        this.sound.setEngine(0, 0, false);
      }
      if (ev.type === 'stopped' && this.screen === 'play') {
        if (plane.landed && this.lastScore) {
          this.screen = this.missionIndex < MISSIONS.length - 1 ? 'landed' : 'final';
        } else if (plane.landed) {
          this.say('LANDED — TAKE OFF AGAIN WITH ENTER', 3, '#8fd8ff', true);
          this.screen = 'play';
          this.plane.grounded = true;
          this.plane.landed = false;
        }
      }
    }
    // Rings: fly through the centre of the next one.
    if (this.screen === 'play' && !plane.crashed) {
      const ring = nextRing(mission);
      if (ring) {
        const dx = plane.x - ring.x;
        const dy = plane.y - ring.y;
        if (dx * dx + dy * dy < ring.r * ring.r) {
          ring.taken = true;
          mission.ringsTaken += 1;
          mission.score += 100;
          this.totalScore += 100;
          spawnRingBurst(this.particles, ring.x, ring.y);
          this.sound.ring();
          this.say(`RING ${mission.ringsTaken}/${mission.rings.length}!  +100`, 1.8, '#ffd94d', true);
          if (mission.ringsTaken === mission.rings.length) {
            this.say(`ALL RINGS — LAND ON ${mission.dest.name.toUpperCase()}`, 3, '#7dff8c', true);
          }
        }
      }
    }
    updateParticles(this.particles, dt);
    updateCamera(this.cam, plane);
    this.sound.setEngine(plane.throttle, plane.speed, !plane.grounded && !plane.crashed);
  }

  /** Read the keys for this step and advance the game once. */
  tick(dt) {
    if (this.screen === 'play') {
      const planeScreen = toScreen(this.cam, this.plane.x, this.plane.y);
      const input = {
        pitchTarget: this.input.pitchTarget(this.plane.y, planeScreen.y, this.plane.grounded),
        throttleDelta: this.input.throttleDelta() * dt * 2,
        turn: this.input.consumeTurn(),
        boost: this.input.boost,
      };
      this.step(dt, input);
      if (this.input.down('KeyP')) {
        this.screen = 'pause';
        this.input.keys.delete('KeyP');
      }
      if (this.input.down('KeyR')) this.reset(this.missionIndex);
    } else if (this.screen === 'title') {
      if (this.input.down('Enter')) {
        this.input.keys.delete('Enter');
        this.startMission();
      }
      if (this.input.down('Digit1')) { this.input.keys.delete('Digit1'); this.reset(0); }
      if (this.input.down('Digit2')) { this.input.keys.delete('Digit2'); this.reset(1); }
      if (this.input.down('Digit3')) { this.input.keys.delete('Digit3'); this.reset(2); }
      // Idle drift on the title screen: the plane sits on the strip.
      this.time += dt;
    } else if (this.screen === 'pause') {
      if (this.input.down('KeyP')) {
        this.input.keys.delete('KeyP');
        this.screen = 'play';
      }
      if (this.input.down('KeyR')) this.reset(this.missionIndex);
    } else if (this.screen === 'crash' || this.screen === 'final') {
      if (this.input.down('KeyR')) {
        this.input.keys.delete('KeyR');
        this.reset(this.screen === 'final' ? 0 : this.missionIndex);
      }
      this.time += dt;
      updateParticles(this.particles, dt);
    } else if (this.screen === 'landed') {
      if (this.input.down('Enter')) {
        this.input.keys.delete('Enter');
        this.reset(this.missionIndex + 1);
        this.startMission();
      }
      this.time += dt;
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    drawScene(ctx, this, this.time);
    if (this.screen === 'play' || this.screen === 'pause') {
      const ring = nextRing(this.mission);
      if (this.screen === 'play') drawRingGuide(ctx, this.cam, ring);
      drawHud(ctx, this, this.time);
      drawMessages(ctx, this.messages, this.time);
    }
    if (this.screen === 'title') drawTitle(ctx, this);
    if (this.screen === 'pause') drawPause(ctx);
    if (this.screen === 'crash') drawCrash(ctx, this);
    if (this.screen === 'landed') drawLanded(ctx, this);
    if (this.screen === 'final') drawFinal(ctx, this);
  }

  frame(now) {
    const dt = Math.min(0.1, (now - this._last) / 1000 || STEP);
    this._last = now;
    this._acc += dt;
    while (this._acc >= STEP) {
      this.tick(STEP);
      this._acc -= STEP;
    }
    this.render();
  }

  run() {
    const loop = (now) => {
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

function main() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const game = new Game(canvas);
  window.__game = game;
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    game.shotMode = shot;
    stageShot(shot, game);
    game.render();
    window.__shotReady = true;
  }
  game.run();
}

main();
