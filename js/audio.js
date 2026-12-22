// Bütün sesler kodla üretilir (dosya yok)
class Sound {
  constructor(store) { this.store = store; this.stepN = 0; this.nextT = 0; }
  get on() { return this.store.d.sound; }
  wake() { // tarayıcı sesi ilk dokunuştan sonra açar
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.ctx = new C(); this.out = c.createGain(); this.out.connect(c.destination); this.level();
      this.noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate); const a = this.noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      this.eng = c.createOscillator(); this.eng.type = 'sawtooth'; this.eng.frequency.value = 60; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; this.engG = c.createGain(); this.engG.gain.value = 0; this.eng.connect(f); f.connect(this.engG); this.engG.connect(this.out); this.eng.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  level() { if (this.out) this.out.gain.value = this.on ? 0.55 : 0; }
  toggle() { this.store.d.sound = !this.on; this.store.save(); this.wake(); this.level(); }
  quiet(m) { if (this.ctx) m ? this.ctx.suspend() : this.ctx.resume(); } // reklam ve arka planda
  tone(f, len, type, vol, at, to) {
    if (!this.ctx || !this.on) return; const c = this.ctx, t = at || c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len);
  }
  hiss(f, len, vol, q, at) {
    if (!this.ctx || !this.on) return; const c = this.ctx, t = at || c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q || 1; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(b); b.connect(g); g.connect(this.out); s.start(t, Math.random() * 0.3); s.stop(t + len + 0.02);
  }
  engine(v, drift) { if (!this.ctx) return; const t = this.ctx.currentTime; this.eng.frequency.setTargetAtTime(45 + v * 0.17, t, 0.06); this.engG.gain.setTargetAtTime(v > 5 ? 0.05 : 0, t, 0.1); if (drift && Math.random() < 0.3) this.hiss(1500, 0.07, 0.05, 2); }
  tick(tier) { this.tone(900 + tier * 350, 0.03, 'square', 0.04); } // zemberek tıkırtısı
  play(e) {
    const T = d => this.ctx && this.ctx.currentTime + d;
    ({ tick: () => this.tone(440, 0.16, 'triangle', 0.35), go: () => this.tone(880, 0.5, 'triangle', 0.35), nut: () => this.tone(1320, 0.12, 'sine', 0.22, 0, 1980), key: () => [0, 4, 7, 12].forEach((n, i) => this.tone(523 * Math.pow(2, n / 12), 0.12, 'triangle', 0.2, T(i * 0.05))), syrup: () => this.tone(180, 0.35, 'sine', 0.35, 0, 70), marble: () => [0, 0.09, 0.2].forEach(d => this.tone(1900 - d * 3000, 0.07, 'sine', 0.25, T(d))), pop: () => this.tone(1500, 0.08, 'sine', 0.2), hit: () => { this.hiss(1100, 0.12, 0.4, 1); this.tone(240, 0.12, 'square', 0.1, 0, 120); }, bump: () => this.hiss(500, 0.18, 0.5, 0.8), lap: () => [0, 7].forEach((n, i) => this.tone(659 * Math.pow(2, n / 12), 0.25, 'triangle', 0.25, T(i * 0.12))),
      burst1: () => this.burst(1), burst2: () => this.burst(2), burst3: () => this.burst(3), end: () => [0, 4, 7, 12, 16].forEach((n, i) => this.tone(523 * Math.pow(2, n / 12), 0.35, 'triangle', 0.22, T(i * 0.1))), click: () => this.tone(520, 0.07, 'triangle', 0.18, 0, 760) }[e] || (() => {}))();
  }
  burst(n) { this.tone(200, 0.3 + n * 0.1, 'sawtooth', 0.1, 0, 500 + n * 250); this.hiss(2200, 0.3 + n * 0.1, 0.18, 0.8); }
  music(fast) { // teneke bando: tuba, trampet, düdük
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return; const now = this.ctx.currentTime; if (this.nextT < now) this.nextT = now + 0.05;
    while (this.nextT < now + 0.15) {
      const i = this.stepN++ % 64, r = [0, 0, 5, 7][i >> 4], f = n => 131 * Math.pow(2, n / 12), b = i % 8, tune = [12, 0, 16, 0, 19, 0, 16, 12, 14, 0, 17, 0, 14, 12, 11, 0][i % 16], t = this.nextT;
      if (b === 0 || b === 4) this.tone(f(r - (b ? 5 : 0)), 0.17, 'triangle', 0.24, t); if (b === 2 || b === 6) { [4, 7].forEach(n => this.tone(f(r + n + 12), 0.07, 'square', 0.018, t)); this.hiss(3200, 0.05, 0.09, 1, t); } if (tune && (this.stepN >> 6) % 3) this.tone(f(tune + 12 + (r === 5 ? 5 : r === 7 ? -5 : 0)), 0.13, 'square', 0.022, t); this.nextT += fast ? 0.1 : 0.115;
    }
  }
}
