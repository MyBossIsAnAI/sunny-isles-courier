// All sound is synthesized with WebAudio — no audio files, works offline.
import { bus, Events } from '../core/EventBus.js';
import { state } from '../core/GameState.js';

export class AudioSystem {
  constructor() {
    this.ctx = null;
    bus.on(Events.SOUND, (name) => this.play(name));
  }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || state.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  play(name) {
    this.ensure();
    if (!this.ctx || state.muted) return;
    if (name === 'coin') { this.tone(1320, 0.09, 'square', 0.07); this.tone(1760, 0.16, 'square', 0.07, null, 0.07); }
    else if (name === 'pickup') this.tone(520, 0.18, 'triangle', 0.18, 880);
    else if (name === 'deliver') [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.18, null, i * 0.09));
    else if (name === 'jump') this.tone(300, 0.16, 'sine', 0.1, 620);
    else if (name === 'enter') this.tone(220, 0.22, 'sawtooth', 0.06, 440);
    else if (name === 'horn') { this.tone(392, 0.3, 'square', 0.09); this.tone(494, 0.3, 'square', 0.09); }
    else if (name === 'fanfare') [523, 523, 523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.2, null, i * 0.14));
    else if (name === 'splash') this.tone(180, 0.3, 'sine', 0.12, 70);
  }
}
