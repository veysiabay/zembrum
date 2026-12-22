// Yarış ekranı: kamera arabanın arkasında döner; dünya Canvas 2D ile çizilir
class Game {
  constructor(cv, sound) { this.cv = cv; this.g = cv.getContext('2d'); this.sound = sound; this.held = new Map(); this.keys = {}; this.last = 0; this.fit(); addEventListener('resize', () => this.fit()); this.input(); requestAnimationFrame(t => this.frame(t)); }
  fit() { const d = Math.min(this.cap || 2, devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight; this.d = d; this.cv.width = this.W * d; this.cv.height = this.H * d; }
  input() {
    this.cv.addEventListener('pointerdown', e => { this.held.set(e.pointerId, e.clientX); }); this.cv.addEventListener('pointermove', e => { if (this.held.has(e.pointerId)) this.held.set(e.pointerId, e.clientX); }); ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, e => this.held.delete(e.pointerId)));
    const k = v => e => { const s = { ArrowLeft: -1, a: -1, A: -1, ArrowRight: 1, d: 1, D: 1 }[e.key]; if (s) { this.keys[s] = v; if (this.race && !this.paused) e.preventDefault(); } }; addEventListener('keydown', k(true)); addEventListener('keyup', k(false)); this.cv.addEventListener('contextmenu', e => e.preventDefault());
  }
  get steer() { const x = [...this.held.values()].pop(); return x !== undefined ? (x < this.W / 2 ? -1 : 1) : (this.keys[1] ? 1 : 0) - (this.keys[-1] ? 1 : 0); }
  start(id, car, ease, demo) {
    const r = this.race = new Race(id, ease); this.id = id; this.world = WORLDS[id]; r.auto = demo; this.demo = demo; if (demo) { r.wait = 0; r.me.skill = 0.85; } const pool = CARS.map((_, i) => i).filter(i => i !== car); r.cars.forEach(c => { c.art = c === r.me ? car : pool[c.n % pool.length]; });
    this.paused = false; this.bits = []; this.marks = []; this.shake = 0; this.t = 0; this.camA = r.me.a; this.cam = { x: r.me.x, y: r.me.y }; this.held.clear(); this.ground = this.g.createPattern(Art.tile(id), 'repeat');
    const p = this.path = new Path2D(); r.track.p.forEach(q => p.lineTo(q.x, q.y)); p.closePath(); const xs = r.track.p.map(q => q.x), ys = r.track.p.map(q => q.y); this.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const rnd = Art.seed(id.length * 991 + 5), cols = ['#d8402f', '#2f8f8a', '#f2b233', '#3f6fb0', '#e2566f']; this.decor = []; // yola değmeyen dev eşyalar
    for (let i = 0; i < 700 && this.decor.length < 70; i++) { const x = this.box[0] - 500 + rnd() * (this.box[2] - this.box[0] + 1000), y = this.box[1] - 500 + rnd() * (this.box[3] - this.box[1] + 1000), s = 0.75 + rnd() * 0.7; if (r.track.p.some(q => (q.x - x) ** 2 + (q.y - y) ** 2 < (HALF + 36 + 72 * s) ** 2) || this.decor.some(o => (o.x - x) ** 2 + (o.y - y) ** 2 < (75 * (s + o.s)) ** 2)) continue; this.decor.push({ x, y, s, a: rnd() * 6.3, k: this.world.decor[i % 4], c: cols[i % 5] }); }
  }
  frame(t) {
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0); this.slow = (this.slow || 0.016) * 0.98 + dt * 0.02; this.last = t; if (this.slow > 0.025 && this.d > 1) { this.cap = this.d > 1.5 ? 1.5 : 1; this.slow = 0.016; this.fit(); } // zayıf cihazda çözünürlük düşer
    if (this.race && !this.paused) { this.tick(dt); this.draw(); } requestAnimationFrame(q => this.frame(q));
  }
  tick(dt) {
    const r = this.race, m = r.me; this.t += dt; this.acc = (this.acc || 0) + dt; while (this.acc >= 1 / 120) { this.acc -= 1 / 120; r.step(1 / 120, this.steer); r.ev.forEach(e => this.on(e)); } if (!this.race) return;
    this.camA += turn(m.a - this.camA) * (1 - Math.exp(-(m.spin > 0 ? 0 : 4.5) * dt)); this.cam.x += (m.x - this.cam.x) * (1 - Math.exp(-14 * dt)); this.cam.y += (m.y - this.cam.y) * (1 - Math.exp(-14 * dt)); this.shake = Math.max(0, this.shake - dt * 3);
    r.cars.forEach(c => { if (Math.abs(c.slip) > 55 && r.wait <= 0) { this.marks.push([c.x - Math.cos(c.a) * 18, c.y - Math.sin(c.a) * 18, c.a]); if (this.marks.length > 260) this.marks.shift(); } if (c.boost && Math.random() < 0.7) this.bit(c.x - Math.cos(c.a) * 32, c.y - Math.sin(c.a) * 32, ['#ffd23f', '#ef7d2f', '#fff4dc'][Math.random() * 3 | 0], 40, 0.35, 7); if (c.out && c.speed > 90 && Math.random() < 0.5) this.bit(c.x, c.y, this.world.ground[2], 70, 0.45, 6); });
    if (m.tier !== this.tier) { this.tier = m.tier; if (m.tier && !this.demo) this.sound.tick(m.tier); } if (!this.demo) { this.sound.engine(r.wait > 0 || r.over ? 0 : m.speed, Math.abs(m.slip) > 55); if (!r.over) this.sound.music(m.lap === r.laps); if (this.hud) this.hud(r); }
    this.bits = this.bits.filter(b => { b.l -= dt; b.x += b.vx * dt; b.y += b.vy * dt; return b.l > 0; });
  }
  bit(x, y, c, v, l, s) { if (this.bits.length < 140) this.bits.push({ x, y, c, l, L: l, s, vx: (Math.random() - 0.5) * v * 2, vy: (Math.random() - 0.5) * v * 2 }); }
  on(e) {
    if (this.demo) { if (e === 'end') this.start(this.id, this.race.me.art, 0, true); return; } const m = this.race.me; this.sound.play(e); if (e === 'nut') for (let i = 0; i < 5; i++) this.bit(m.x, m.y, '#f2c14e', 110, 0.4, 5); if (e === 'hit' || e === 'bump' || e === 'marble') { this.shake = 0.5; for (let i = 0; i < 7; i++) this.bit(m.x, m.y, '#fff4dc', 150, 0.35, 5); }
    if (this.told) this.told(e);
  }
  draw() {
    const g = this.g, r = this.race, m = r.me, w = this.world, z = Math.min(this.W / 560, this.H / 820) * (this.demo ? 0.8 : 1) * this.d, R = Math.hypot(this.W, this.H) * this.d / z, still = this.demo ? 0.5 : 0.7;
    g.setTransform(1, 0, 0, 1, 0, 0); g.translate(this.W * this.d / 2 + (Math.random() - 0.5) * this.shake * 16, this.H * this.d * still + (Math.random() - 0.5) * this.shake * 16); g.scale(z, z); g.rotate(-this.camA - Math.PI / 2); g.translate(-this.cam.x, -this.cam.y);
    const see = (o, q) => (o.x - this.cam.x) ** 2 + (o.y - this.cam.y) ** 2 < (R * 0.8 + q) ** 2; g.fillStyle = this.ground; g.fillRect(this.cam.x - R, this.cam.y - R, R * 2, R * 2); g.lineJoin = 'round'; g.lineCap = 'butt';
    const tr = r.track, len = tr.n * tr.step, near = k => see(tr.at(k), HALF * 1.3), roads = []; let from = 0, cur = null; while (from < tr.n && near(from)) from++; // yalnız ekrana giren yol çizilir
    for (let k = from; k < from + tr.n; k++) { if (!near(k)) { cur = null; continue; } if (!cur) roads.push([cur = new Path2D(), k * tr.step]); cur.lineTo(tr.at(k).x, tr.at(k).y); }
    const st = (c, wd, da) => { g.strokeStyle = c; g.lineWidth = wd; const f = da ? len / Math.round(len / (da[0] + da[1])) / (da[0] + da[1]) : 0; g.setLineDash((da || []).map(v => v * f)); roads.forEach(q => { g.lineDashOffset = da ? q[1] : 0; g.stroke(q[0]); }); }; g.save(); g.translate(7, 9); st('rgba(0,0,0,.2)', HALF * 2 + 26); g.restore(); st(w.kerb[0], HALF * 2 + 24); st(w.kerb[1], HALF * 2 + 24, [44, 44]); st(w.road, HALF * 2); st('rgba(255,255,255,.07)', HALF * 1.1); st(w.line, 5, [30, 42]); g.setLineDash([]);
    const s = r.track.at(0); g.save(); g.translate(s.x, s.y); g.rotate(s.a); for (let i = 0; i < 2; i++) for (let j = 0; j < 12; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : INK; g.fillRect(i * 19 - 19, -HALF + j * HALF / 6, 19, HALF / 6 + 0.5); } g.restore();
    g.fillStyle = 'rgba(20,15,15,.22)'; this.marks.forEach(q => { const c = Math.cos(q[2]) * 13, d = Math.sin(q[2]) * 13; g.fillRect(q[0] - d - 3, q[1] + c - 3, 6, 6); g.fillRect(q[0] + d - 3, q[1] - c - 3, 6, 6); });
    const at = (o, a, fn) => { g.save(); g.translate(o.x, o.y); g.rotate(a); fn(); g.restore(); };
    r.things.forEach(o => { if (!o.gone && see(o, 40)) at(o, 0, () => Art.thing(g, o.kind, this.t)); }); this.decor.forEach(o => { if (see(o, 130)) at(o, o.a, () => { g.scale(o.s, o.s); Art.decor(g, o.k, o.c); }); });
    r.cars.forEach(c => { if (!see(c, 60)) return; g.save(); g.translate(c.x + 5, c.y + 7); g.rotate(c.a); Art.oval(g, 0, 0, 34, 21, 'rgba(0,0,0,.28)'); g.restore(); at(c, c.a, () => Art.car(g, c.art, this.t + c.n, c.boost)); });
    this.bits.forEach(b => { g.globalAlpha = b.l / b.L; Art.disc(g, b.x, b.y, b.s * (0.5 + b.l / b.L * 0.5), b.c); }); g.globalAlpha = 1;
    if (!this.demo && m.wind > 0.12) { const f = m.wind / WIND[2], cs = ['#fff4dc', '#5fd0c4', '#ffb52e', '#ff5a3c']; g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(38,49,58,.45)'; g.beginPath(); g.arc(m.x, m.y, 50, 0, 7); g.stroke(); g.strokeStyle = cs[m.tier]; g.beginPath(); g.arc(m.x, m.y, 50, m.a - Math.PI * Math.min(1, f), m.a + Math.PI * Math.min(1, f)); g.stroke(); }
  }
  map(cv) { // köşedeki küçük harita
    const g = cv.getContext('2d'), [a, b, c, d] = this.box, S = cv.width, H = cv.height, k = Math.min((S - 24) / (c - a), (H - 24) / (d - b)), r = this.race; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, H); g.setTransform(k, 0, 0, k, (S - (c - a) * k) / 2 - a * k, (H - (d - b) * k) / 2 - b * k); g.lineJoin = 'round'; g.strokeStyle = 'rgba(38,49,58,.65)'; g.lineWidth = 15 / k; g.stroke(this.path); g.strokeStyle = '#fff4dc'; g.lineWidth = 7 / k; g.stroke(this.path); r.cars.forEach(q => Art.disc(g, q.x, q.y, (q === r.me ? 9 : 5.5) / k, q === r.me ? '#d8402f' : INK));
  }
}
