// Immune Pulse v2.0 — Ultra-Juicy Synthesized Arcade Audio Engine
// Pentatonic XP chimes, bacterial pops, laser zaps, chain lightning crackle,
// frost shatter, all-map magnet meteor chime, supply chest jingle & legendary evolution fanfare!

class ImmuneAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.xpComboIdx = 0;
    this.lastXpTime = 0;
    this.lastPopTime = 0;
    this.lastChompTime = 0;
    this.lastGrazeTime = 0;
    this.lastSynergyTime = 0;
    this.pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playXpGem() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastXpTime < 0.03) return;
    if (now - this.lastXpTime > 0.65) this.xpComboIdx = 0;
    else this.xpComboIdx = Math.min(this.pentatonic.length - 1, this.xpComboIdx + 1);
    this.lastXpTime = now;

    const freq = this.pentatonic[this.xpComboIdx];
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.08);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.11);
  }

  playPop(big = false) {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (!big && now - this.lastPopTime < 0.04) return;
    this.lastPopTime = now;

    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = big ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(big ? 210 : 380 + Math.random() * 140, now);
    o.frequency.exponentialRampToValueAtTime(big ? 48 : 110, now + (big ? 0.18 : 0.075));
    g.gain.setValueAtTime(big ? 0.15 : 0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (big ? 0.2 : 0.08));
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + (big ? 0.21 : 0.09));
  }

  /** Juicy Macrophage phagocytosis devour gulp! */
  playChomp() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastChompTime < 0.055) return;
    this.lastChompTime = now;

    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(190, now);
    o.frequency.exponentialRampToValueAtTime(460, now + 0.045);
    o.frequency.exponentialRampToValueAtTime(115, now + 0.12);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.14);
  }

  playShoot() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(760, now);
    o.frequency.exponentialRampToValueAtTime(320, now + 0.05);
    g.gain.setValueAtTime(0.028, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.06);
  }

  playLaser() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, now);
    lp.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    o.frequency.setValueAtTime(1180, now);
    o.frequency.exponentialRampToValueAtTime(260, now + 0.16);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    o.connect(lp); lp.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.18);
  }

  /** High-voltage Chain Lightning crackle! */
  playLightning() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [idx, f] of [1420, 980, 1860].entries()) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(f, now + idx * 0.025);
      o.frequency.exponentialRampToValueAtTime(360, now + idx * 0.025 + 0.07);
      g.gain.setValueAtTime(0.032, now + idx * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.025 + 0.075);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + idx * 0.025); o.stop(now + idx * 0.025 + 0.08);
    }
  }

  /** Crystalline Interferon Frost Nova shatter */
  playFrost() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1318.5, 1760, 2093].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + i * 0.02);
      g.gain.setValueAtTime(0.045, now + i * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.02 + 0.22);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + i * 0.02); o.stop(now + i * 0.02 + 0.24);
    });
  }

  playNova() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(165, now);
    o.frequency.exponentialRampToValueAtTime(32, now + 0.36);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.42);
  }

  /** Sweeping magnetic whoosh + sparkle when grabbing All-Map Magnet! */
  playMagnetWave() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(240, now);
    o.frequency.exponentialRampToValueAtTime(1480, now + 0.38);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.44);
  }

  /** Legendary Super-Weapon Evolution epic chord! */
  playLegendary() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, now + i * 0.055);
      g.gain.setValueAtTime(0.1, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.65);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + i * 0.055); o.stop(now + i * 0.055 + 0.7);
    });
  }

  playHurt() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(140, now);
    o.frequency.linearRampToValueAtTime(75, now + 0.15);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.18);
  }

  playLevelUp() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.09, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.36);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + i * 0.06); o.stop(now + i * 0.06 + 0.38);
    });
  }

  playBossSiren() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const off of [0, 0.28]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 640;
      o.frequency.setValueAtTime(220, now + off);
      o.frequency.linearRampToValueAtTime(140, now + off + 0.22);
      g.gain.setValueAtTime(0.15, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.24);
      o.connect(lp); lp.connect(g); g.connect(ctx.destination);
      o.start(now + off); o.stop(now + off + 0.25);
    }
  }

  /** Crisp Dash / Pseudopodia Blink whoosh */
  playDash() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(260, now);
    o.frequency.exponentialRampToValueAtTime(720, now + 0.11);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.13);
  }

  /** Crystalline Graze spark ping */
  playGraze() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastGrazeTime < 0.12) return;
    this.lastGrazeTime = now;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(1480, now);
    o.frequency.exponentialRampToValueAtTime(2200, now + 0.06);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + 0.08);
  }

  /** Dual-tone elemental Immune Synergy detonation */
  playSynergy() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastSynergyTime < 0.1) return;
    this.lastSynergyTime = now;
    for (const [f, type, gain] of [[680, 'triangle', 0.09], [340, 'sawtooth', 0.055]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, now);
      o.frequency.exponentialRampToValueAtTime(f * 0.55, now + 0.16);
      g.gain.setValueAtTime(gain, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.18);
    }
  }

  /** Uplifting harmonic Cytokine Fever swell */
  playFever() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + i * 0.05);
      g.gain.setValueAtTime(0.08, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.34);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + i * 0.05); o.stop(now + i * 0.05 + 0.36);
    });
  }

  /** Crisp dual-beep Clinical Crisis Event chime */
  playEventAlert() {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const now = ctx.currentTime;
    [[880, 0], [1174.66, 0.13]].forEach(([f, off]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now + off);
      g.gain.setValueAtTime(0.09, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.11);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + off); o.stop(now + off + 0.12);
    });
  }
}

export const sfx = new ImmuneAudio();
