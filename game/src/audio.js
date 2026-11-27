// Skyline Courier — all sound is synthesised with WebAudio: engine hum,
// wind, ring chimes and touchdown thuds. No audio files, no network.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.windSrc = null;
    this.windGain = null;
    this.on = false;
  }

  /** Create the context on a user gesture; safe to call before any gesture. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.16;
    this.master.connect(this.ctx.destination);

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 58;
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineOsc2.frequency.value = 116;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    this.engineOsc2.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();

    // Looped wind: a buffer of white noise through a band-pass.
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    this.windSrc = this.ctx.createBufferSource();
    this.windSrc.buffer = buffer;
    this.windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    this.windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    this.windSrc.start();
    this.on = true;
  }

  /** Follow the throttle and the airspeed while flying. */
  setEngine(throttle, speed, flying) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime;
    const hum = flying ? 0.05 + throttle * 0.1 + speed * 0.0006 : 0;
    this.engineGain.gain.setTargetAtTime(hum, t, 0.1);
    this.engineOsc.frequency.setTargetAtTime(52 + throttle * 46 + speed * 0.35, t, 0.1);
    this.engineOsc2.frequency.setTargetAtTime(104 + throttle * 92 + speed * 0.7, t, 0.1);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.12, speed * 0.0012) : 0, t, 0.2);
  }

  beep(freq, dur, type, vol) {
    if (!this.ctx || !this.on) return;
    const osc = this.ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.25, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start();
    osc.stop(this.ctx.currentTime + dur + 0.02);
  }

  ring() {
    this.beep(880, 0.16, 'sine', 0.3);
    setTimeout(() => this.beep(1318, 0.22, 'sine', 0.28), 70);
  }

  land() {
    this.beep(523, 0.14, 'triangle', 0.3);
    setTimeout(() => this.beep(659, 0.14, 'triangle', 0.3), 110);
    setTimeout(() => this.beep(784, 0.26, 'triangle', 0.3), 220);
  }

  crash() {
    if (!this.ctx || !this.on) return;
    const len = this.ctx.sampleRate * 0.5;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(gain);
    gain.connect(this.master);
    src.start();
    this.beep(70, 0.5, 'sine', 0.4);
  }

  click() {
    this.beep(660, 0.06, 'square', 0.12);
  }
}
