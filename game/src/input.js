// Skyline Courier — keyboard and mouse input. The plane answers to both:
// arrows or WASD for pitch and throttle, B to turn around, the mouse to
// steer toward the cursor, the wheel for throttle, a held click for boost.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false, rightDown: false, wheel: 0 };
    this.lastMouseMoveAt = 0;
    this.turnQueued = false;
    this.anyKey = false;
    this.onFirstGesture = null;
    canvas.addEventListener('keydown', (e) => this.press(e));
    window.addEventListener('keydown', (e) => this.press(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
      this.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
      this.lastMouseMoveAt = performance.now();
      this.gesture();
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2) this.mouse.rightDown = true;
      else this.mouse.down = true;
      this.gesture();
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.mouse.rightDown = false;
      else this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.mouse.wheel += e.deltaY < 0 ? 0.06 : -0.06;
      this.gesture();
    }, { passive: false });
    canvas.tabIndex = 0;
  }

  press(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyB' && !this.keys.has('KeyB')) this.turnQueued = true;
    this.keys.add(e.code);
    this.anyKey = true;
    this.gesture();
  }

  gesture() {
    if (this.onFirstGesture) {
      const cb = this.onFirstGesture;
      this.onFirstGesture = null;
      cb();
    }
  }

  down(code) {
    return this.keys.has(code);
  }

  /** Pitch the player wants this step: -1 (down) .. 1 (up), or null to hold.
   * The mouse steers only while it is being moved (for 1.2 s after the last
   * move) and never during the take-off roll, so a resting cursor never
   * dives the plane into the strip. */
  pitchTarget(planeY, planeScreenY, grounded) {
    const up = this.down('ArrowUp') || this.down('KeyW');
    const dn = this.down('ArrowDown') || this.down('KeyS');
    if (up && !dn) return 1;
    if (dn && !up) return -1;
    if (grounded) return null;
    if (performance.now() - this.lastMouseMoveAt > 1200) return null;
    if (this.mouse.x > 0 || this.mouse.y > 0) {
      const dy = planeScreenY - this.mouse.y;
      if (Math.abs(dy) > 60) return Math.max(-1, Math.min(1, dy / 130));
    }
    return null;
  }

  throttleDelta() {
    let d = 0;
    if (this.down('ArrowRight') || this.down('KeyD')) d += 0.5;
    if (this.down('ArrowLeft') || this.down('KeyA')) d -= 0.5;
    if (this.mouse.wheel !== 0) {
      d += this.mouse.wheel;
      this.mouse.wheel = 0;
    }
    return d;
  }

  consumeTurn() {
    if (this.turnQueued || this.mouse.rightDown) {
      this.turnQueued = false;
      this.mouse.rightDown = false;
      return true;
    }
    return false;
  }

  get boost() {
    return this.mouse.down || this.down('Space');
  }
}
