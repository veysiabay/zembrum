// Yarış kuralları: çizimden bağımsız (tools/bot.js Node'da ölçer)
const TRACKS = [ // köşeler ızgara birimiyle; her köşe R yarıçaplı virajdır. ice: zemin kaygan
  { id: 'rug', p: '0,0 5,0 5,3 3,3 3,2 2,2 2,3 0,3', laps: 3, rival: 0.72 },
  { id: 'kitchen', p: '0,0 3,0 3,1 5,1 5,4 3,4 3,3 1,3 1,2 0,2', laps: 3, rival: 0.755 },
  { id: 'garden', p: '3,0 6,0 6,3 4,3 4,4 1,4 1,3 0,3 0,0 2,0 2,2 3,2', laps: 3, rival: 0.775 },
  { id: 'beach', p: '1,0 4,0 6,2 6,4 4,4 4,2 3,2 3,4 1,4 0,3 0,1', laps: 3, rival: 0.825 },
  { id: 'cake', p: '0,0 4,0 4,1 2,1 2,2 5,2 5,0 7,0 7,3 4,3 4,4 0,4', laps: 2, rival: 0.83, ice: 0.62 },
  { id: 'desk', p: '0,0 3,0 3,2 4,2 4,0 6,0 7,1 7,4 5,4 5,3 3,3 3,4 1,4 1,2 0,2', laps: 2, rival: 0.825 },
];
const GRID = 430, R = 190, HALF = 118, TOP = 430, RIVALS = 5, WIND = [0.35, 0.7, 1.1], BURST = [0.35, 0.75, 1.3];
const turn = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

class Track {
  constructor(def) {
    this.def = def; const c = def.p.split(' ').map(s => s.split(',').map(v => v * GRID)), n = c.length, raw = [];
    c.forEach((q, i) => { // köşeyi yaya çevir
      const o = c[(i + n - 1) % n], e = c[(i + 1) % n], a = Math.atan2(q[1] - o[1], q[0] - o[0]), w = turn(Math.atan2(e[1] - q[1], e[0] - q[0]) - a), s = Math.sign(w), T = R * Math.tan(Math.abs(w) / 2), cx = q[0] - Math.cos(a) * T - Math.sin(a) * R * s, cy = q[1] - Math.sin(a) * T + Math.cos(a) * R * s;
      for (let k = 0; k <= 16; k++) { const b = a + w * k / 16; raw.push({ x: cx + Math.sin(b) * R * s, y: cy - Math.cos(b) * R * s }); }
    });
    const f = raw[16], g = raw[17]; raw.push(...raw.splice(0, 17)); raw.unshift({ x: f.x + (g.x - f.x) * 0.62, y: f.y + (g.y - f.y) * 0.62 }); // başlangıç çizgisi ilk düzlükte
    const len = raw.reduce((s, p, i) => s + Math.hypot(raw[(i + 1) % raw.length].x - p.x, raw[(i + 1) % raw.length].y - p.y), 0), m = Math.round(len / 24); this.step = len / m; this.p = []; let i = 0, acc = 0; // eşit aralıklı noktalar
    for (let k = 0; k < m; k++) { for (;;) { const a = raw[i % raw.length], b = raw[(i + 1) % raw.length], d = Math.hypot(b.x - a.x, b.y - a.y); if (acc + d >= k * this.step || i >= raw.length - 1) { const t = clamp((k * this.step - acc) / d, 0, 1); this.p.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); break; } acc += d; i++; } }
    this.n = this.p.length; this.p.forEach((p, k) => { const q = this.p[(k + 1) % this.n], o = this.p[(k - 1 + this.n) % this.n], d = Math.hypot(q.x - o.x, q.y - o.y); p.tx = (q.x - o.x) / d; p.ty = (q.y - o.y) / d; p.a = Math.atan2(p.ty, p.tx); });
    this.p.forEach((p, k) => { p.k = turn(this.at(k + 4).a - this.at(k - 4).a) / (8 * this.step); }); // eğrilik
  }
  at(i) { return this.p[((i % this.n) + this.n) % this.n]; }
  spot(i, off) { const p = this.at(i); return { x: p.x - p.ty * off, y: p.y + p.tx * off }; }
  near(c) { let b = c.i, d = 1e12; for (let k = -10; k <= 16; k++) { const p = this.at(c.i + k), q = (p.x - c.x) ** 2 + (p.y - c.y) ** 2; if (q < d) { d = q; b = c.i + k; } } return b; }
}

class Car {
  constructor(track, slot, skill) { const i = -4 - slot * 3, off = slot % 2 ? 48 : -48, p = track.spot(i, off); Object.assign(this, { track, skill, i, x: p.x, y: p.y, a: track.at(i).a, vx: 0, vy: 0, s: 0, wind: 0, boost: 0, spin: 0, slow: 0, off, lost: 0, side: 0, done: 0, got: 0, wob: slot * 1.7 }); }
  get speed() { return Math.hypot(this.vx, this.vy); }
  get lap() { return Math.floor(this.i / this.track.n) + 1; }
  get tier() { return WIND.filter(w => this.wind >= w).length; }
  drive(dt, steer, pace) { // steer −1…1; dönüş geri bildirimi: {burst, bump}
    const ev = {}, tr = this.track, ice = tr.def.ice || 1; if (this.spin > 0) { this.spin -= dt; steer = 0; this.a += 11 * dt; }
    this.s += clamp(steer - this.s, -7 * dt, 7 * dt); const v = this.speed; if (this.spin <= 0) this.a += this.s * 2.35 * Math.min(1, v / 190) * dt;
    const fx = Math.cos(this.a), fy = Math.sin(this.a); let f = this.vx * fx + this.vy * fy, l = -this.vx * fy + this.vy * fx; const drift = Math.abs(this.s) > 0.75 && v > 170;
    // viraj tutuldukça zemberek kurulur, bırakınca boşalır
    if (drift && !this.out) this.wind = Math.min(1.3, this.wind + dt); else if (!drift && this.wind) { const t = this.tier; if (t && this.spin <= 0) { this.boost = Math.max(this.boost, BURST[t - 1]); ev.burst = t; } this.wind = 0; }
    this.boost = Math.max(0, this.boost - dt); this.slow = Math.max(0, this.slow - dt);
    let top = TOP * pace * (this.boost ? 1.38 : 1) * (this.out ? 0.6 : 1) * (this.slow ? 0.55 : 1) * (this.spin > 0 ? 0.3 : 1) * (drift ? 0.95 : 1);
    f += (top - f) * (1 - Math.exp(-(f > top ? 2.6 : this.boost ? 4.5 : 1.7) * dt)); l *= Math.exp(-(drift ? 3 : 7) * ice * dt);
    this.vx = f * fx - l * fy; this.vy = f * fy + l * fx; this.x += this.vx * dt; this.y += this.vy * dt; this.slip = l;
    this.i = tr.near(this); const p = tr.at(this.i), side = -(this.x - p.x) * p.ty + (this.y - p.y) * p.tx; this.side = side; this.out = Math.abs(side) > HALF;
    const wall = HALF + 80; if (Math.abs(side) > wall) { const d = side - Math.sign(side) * wall; this.x += p.ty * d; this.y -= p.tx * d; const n = -this.vx * p.ty + this.vy * p.tx; if (n * side > 0) { this.vx += p.ty * n * 1.35; this.vy -= p.tx * n * 1.35; if (Math.abs(n) > 120) ev.bump = true; } }
    if (!steer && this.spin <= 0) { const e = turn(p.a - this.a); if (Math.abs(e) < 0.7) this.a += e * 1.3 * dt; } // düzlükte direksiyon hafifçe toplar
    const back = Math.cos(this.a - p.a) < -0.3; this.lost = back && this.spin <= 0 ? this.lost + dt : 0; if (this.lost > 1.4) { this.a = p.a; this.lost = 0; } // ters döndüyse düzelt
    return ev;
  }
  brain(dt) { // rakip: öndeki noktaya bakar, virajı içten alır
    this.wob += dt; const tr = this.track, near = tr.at(this.i + 9), k = near.k, look = Math.round(6 + this.speed / 75), t = tr.spot(this.i + look, clamp(this.off * 0.8 + Math.sin(this.wob * 0.5) * 22 - 0 + k * 26000, -HALF * 0.62, HALF * 0.62)), d = turn(Math.atan2(t.y - this.y, t.x - this.x) - this.a);
    return clamp(d * 3.4, -1, 1);
  }
}

class Race {
  constructor(id, ease, rnd) { // ease: üst üste kaybedene rakipler biraz yavaşlar
    this.rnd = rnd || Math.random; this.track = new Track(TRACKS.find(t => t.id === id)); this.laps = this.track.def.laps; this.wait = 3.2; this.time = 0; this.ev = []; this.over = false; this.order = [];
    this.cars = Array.from({ length: RIVALS + 1 }, (_, s) => new Car(this.track, s, 0)); this.me = this.cars[RIVALS]; // oyuncu en geriden başlar
    this.cars.forEach((c, s) => { c.n = s; if (c !== this.me) c.skill = this.track.def.rival - s * 0.012 - (ease || 0); });
    this.things = []; const n = this.track.n, kinds = ['nut', 'syrup', 'nut', 'key', 'nut', 'marble'], gap = Math.floor(n / 24); // nut: somun · key: kurma anahtarı · syrup: yavaşlatır · marble: savurur
    for (let k = 2; k < 24; k++) { const kind = kinds[k % 6], off = (this.rnd() * 2 - 1) * HALF * 0.62; if (kind === 'nut') for (let j = 0; j < 3; j++) this.put(kind, k * gap + j * 3, off); else this.put(kind, k * gap, off); }
  }
  put(kind, i, off) { const p = this.track.spot(i, off); this.things.push({ kind, x: p.x, y: p.y, gone: 0 }); }
  get rank() { return this.order.includes(this.me) ? this.order.indexOf(this.me) + 1 : 1 + this.cars.filter(c => c !== this.me && (c.done || c.i > this.me.i)).length; }
  step(dt, steer) {
    this.ev = []; if (this.wait > 0) { const w = Math.ceil(this.wait); this.wait -= dt; if (Math.ceil(this.wait) !== w) this.ev.push(this.wait > 0 ? 'tick' : 'go'); if (this.wait > 0) return; } this.time += dt;
    this.cars.forEach(c => {
      const me = c === this.me, gap = (this.me.i - c.i) * this.track.step, pace = me && !c.done ? 1 : c.done ? 0.7 : c.skill * (1 + clamp(gap / 9000, -0.05, 0.05)); // arkada kalan biraz hızlanır, öndeki yavaşlar
      const lap = c.lap, e = c.drive(dt, me && !c.done && !this.auto ? steer : c.brain(dt), pace); if (me) { if (e.burst) this.ev.push('burst' + e.burst); if (e.bump) this.ev.push('bump'); if (c.lap > lap && c.lap > 1 && c.lap <= this.laps) this.ev.push('lap'); }
      if (!c.done && c.i >= this.track.n * this.laps) { c.done = this.time; this.order.push(c); if (me) { this.over = true; this.ev.push('end'); } }
      this.things.forEach(t => { if (t.gone > 0 || (c.x - t.x) ** 2 + (c.y - t.y) ** 2 > (t.kind === 'syrup' ? 1900 : 1400)) return; if (t.kind === 'nut') { if (!me) return; c.got++; t.gone = 1e9; } else if (t.kind === 'key') { c.boost = Math.max(c.boost, 1.1); t.gone = 5; } else if (t.kind === 'syrup') { c.slow = 0.8; if (!me) return; t.gone = 0.8; } else { if (c.boost || c.spin > 0) { t.gone = 6; return me && this.ev.push('pop'); } c.spin = me ? 0.5 : 0.4; t.gone = 6; } if (me) this.ev.push(t.kind); });
    });
    this.things.forEach(t => { t.gone = Math.max(0, t.gone - dt); });
    for (let a = 0; a < this.cars.length; a++) for (let b = a + 1; b < this.cars.length; b++) { const p = this.cars[a], q = this.cars[b], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, o = 46 - d; if (o <= 0) continue; const nx = dx / d, ny = dy / d, rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny; p.x -= nx * o / 2; p.y -= ny * o / 2; q.x += nx * o / 2; q.y += ny * o / 2; if (rel < 0) { p.vx += nx * rel * 0.6; p.vy += ny * rel * 0.6; q.vx -= nx * rel * 0.6; q.vy -= ny * rel * 0.6; if (rel < -70 && (p === this.me || q === this.me)) this.ev.push('hit'); } }
  }
}
if (typeof module !== 'undefined') module.exports = { TRACKS, Track, Race, HALF, TOP, turn, clamp };
