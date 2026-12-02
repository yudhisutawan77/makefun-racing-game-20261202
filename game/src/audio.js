// All sound is synthesised live with WebAudio — no audio files, no
// network. An engine hum that follows the speed, a skid hiss when the
// tyres let go, beeps for the start lights and a chime for a lap.

export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidSrc = null;
    this.skidGain = null;
  }

  /** Call from a user gesture; browsers block audio before one. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
    this.engineOsc.start();
    // Looping noise buffer for the skid hiss.
    const len = this.ctx.sampleRate * 1;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    this.skidSrc = this.ctx.createBufferSource();
    this.skidSrc.buffer = buf;
    this.skidSrc.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    this.skidSrc.connect(band).connect(this.skidGain).connect(this.ctx.destination);
    this.skidSrc.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    if (this.skidGain) this.skidGain.gain.value = 0;
  }

  /** Called every frame while racing: engine pitch + skid level. */
  update(speed, maxSpeed, skidding) {
    if (!this.ctx || this.muted) return;
    const ratio = Math.min(1, Math.abs(speed) / maxSpeed);
    this.engineOsc.frequency.setTargetAtTime(52 + ratio * 165, this.ctx.currentTime, 0.05);
    this.engineGain.gain.setTargetAtTime(0.028 + ratio * 0.05, this.ctx.currentTime, 0.08);
    this.skidGain.gain.setTargetAtTime(skidding ? 0.05 : 0, this.ctx.currentTime, 0.05);
  }

  beep(freq = 440, seconds = 0.16) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.14, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + seconds);
  }

  go() {
    this.beep(880, 0.4);
  }

  lapChime() {
    this.beep(660, 0.12);
    setTimeout(() => this.beep(990, 0.2), 110);
  }

  finishFanfare() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, 0.25), i * 130));
  }
}
