// Tiny synthesized soundscape: no audio files, everything is WebAudio oscillators.
"use strict";
SW.audio = {
  ctx: null,
  enabled: false,

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.enabled = true;
      this.ambientWaves();
    } catch (err) { this.enabled = false; }
  },

  tone(freq, dur, type, gain, slideTo) {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    amp.gain.setValueAtTime(gain || 0.08, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  },

  ambientWaves() {
    if (!this.enabled) return;
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; data[i] = last * 3; }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    const amp = this.ctx.createGain(); amp.gain.value = 0.05;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoAmp = this.ctx.createGain(); lfoAmp.gain.value = 0.025;
    lfo.connect(lfoAmp).connect(amp.gain);
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(); lfo.start();
  },

  step() { this.tone(90 + Math.random() * 40, 0.07, "triangle", 0.02); },
  splash() { this.tone(300, 0.18, "sine", 0.05, 140); },
  coin() { this.tone(1180, 0.12, "sine", 0.07); setTimeout(() => this.tone(1560, 0.16, "sine", 0.06), 70); },
  shard() { [660, 880, 1320].forEach((f, i) => setTimeout(() => this.tone(f, 0.35, "sine", 0.08), i * 110)); },
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, "triangle", 0.1), i * 140)); },
  bell() { this.tone(880, 0.8, "sine", 0.09); this.tone(1320, 0.6, "sine", 0.04); },
  cartBell() { this.tone(1560, 0.25, "sine", 0.06); },
};
