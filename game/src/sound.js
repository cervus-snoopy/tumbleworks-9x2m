// Sounds: every effect is a small WebAudio oscillator, made on the spot —
// no audio files, no network, nothing to load. The context is created on
// the first user gesture, so autoplay rules never block the game.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.quakeNodes = null;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.stopQuakeRumble();
    return this.muted;
  }

  tone(freq, dur, type = 'square', vol = 0.08, slideTo = null) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  place() {
    this.tone(220, 0.07, 'square', 0.05);
  }

  snap() {
    this.tone(440, 0.06, 'triangle', 0.07);
    this.tone(660, 0.09, 'triangle', 0.05);
  }

  breakSound() {
    this.tone(180, 0.25, 'sawtooth', 0.09, 50);
  }

  flip() {
    this.tone(330, 0.12, 'sine', 0.07, 520);
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'triangle', 0.08), i * 110);
    });
  }

  lose() {
    this.tone(320, 0.4, 'sawtooth', 0.07, 90);
  }

  startQuakeRumble() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx || this.quakeNodes) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 42;
      const gain = ctx.createGain();
      gain.gain.value = 0.12;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 7;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.06;
      lfo.connect(lfoGain).connect(gain.gain);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      lfo.start();
      this.quakeNodes = { osc, lfo, gain };
    } catch {
      this.quakeNodes = null;
    }
  }

  stopQuakeRumble() {
    if (!this.quakeNodes) return;
    try {
      this.quakeNodes.osc.stop();
      this.quakeNodes.lfo.stop();
    } catch {
      // Already stopped.
    }
    this.quakeNodes = null;
  }
}
