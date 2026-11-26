// Merpati Sky Run — synthesised sound, no audio assets.
// An engine hum that follows the throttle, wind that follows the speed,
// and short chimes for rings, clicks and crashes. Everything is built
// with the Web Audio API, so the game ships no sound files.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.windGain = null;
    this.windFilter = null;
  }

  /** Create the audio graph on the first user gesture. Safe to call often. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;

      // Engine: a low sawtooth plus a sub sine, through a lowpass.
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.engineOsc = ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 52;
      this.engineOsc2 = ctx.createOscillator();
      this.engineOsc2.type = 'sine';
      this.engineOsc2.frequency.value = 104;
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.5;
      this.engineOsc.connect(filter);
      this.engineOsc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(ctx.destination);
      this.engineOsc.start();
      this.engineOsc2.start();

      // Wind: looped noise through a bandpass.
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 700;
      this.windFilter.Q.value = 0.6;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      noise.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(ctx.destination);
      noise.start();
    } catch (e) {
      this.ctx = null;
    }
  }

  /** Follow the flight: throttle and speed drive the hum and the wind. */
  update(throttle, speedNorm, flying) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const target = flying ? 0.05 + throttle * 0.075 : 0;
    this.engineGain.gain.setTargetAtTime(target, t, 0.12);
    this.engineOsc.frequency.setTargetAtTime(46 + throttle * 66 + speedNorm * 22, t, 0.1);
    this.engineOsc2.frequency.setTargetAtTime(92 + throttle * 132 + speedNorm * 44, t, 0.1);
    this.windGain.gain.setTargetAtTime(flying ? speedNorm * 0.06 : 0, t, 0.2);
    this.windFilter.frequency.setTargetAtTime(500 + speedNorm * 900, t, 0.2);
  }

  /** A short two-note chime for a ring. */
  ring() {
    this.blip(880, 0.14, 0.16);
    window.setTimeout(() => this.blip(1318, 0.2, 0.2), 90);
  }

  /** A menu click. */
  click() {
    this.blip(660, 0.06, 0.1);
  }

  /** A crash: a noise burst and a low thud. */
  crash() {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const len = ctx.sampleRate * 0.4;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      noise.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
      this.blip(70, 0.35, 0.5);
    } catch (e) {
      // Sound is garnish; a failure never stops the game.
    }
  }

  blip(freq, dur, vol) {
    if (!this.ctx || this.muted) return;
    try {
      const ctx = this.ctx;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) {
      // Sound is garnish; a failure never stops the game.
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, t, 0.05);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0, t, 0.05);
  }
}
