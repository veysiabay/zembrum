// Kalıcı kayıt: somun, arabalar, derece ve süreler
const PRIZE = [60, 35, 20, 10, 6, 4];
class Store {
  constructor() { this.d = { nuts: 0, own: [0], car: 0, track: 0, open: 1, rank: {}, best: {}, ease: 0, sound: true, runs: 0 }; try { Object.assign(this.d, JSON.parse(localStorage.getItem('zembrum') || '{}')); } catch (e) {} }
  save() { try { localStorage.setItem('zembrum', JSON.stringify(this.d)); } catch (e) {} }
  pick(i) { const d = this.d; if (!d.own.includes(i)) { if (d.nuts < CARS[i].price) return false; d.nuts -= CARS[i].price; d.own.push(i); } d.car = i; this.save(); return true; }
  finish(id, rank, time, got) { // dönen: {won, record, opened}
    const d = this.d, i = TRACKS.findIndex(t => t.id === id), won = got + PRIZE[rank - 1], record = !!d.best[id] && time < d.best[id]; d.runs++; d.nuts += won; d.rank[id] = Math.min(d.rank[id] || 9, rank); d.best[id] = Math.min(d.best[id] || 1e9, time);
    d.ease = clamp(d.ease + (rank > 3 ? 0.04 : rank === 1 ? -0.03 : 0), -0.06, 0.19); const opened = rank <= 3 && i + 1 === d.open && d.open < TRACKS.length; if (opened) d.open++; this.save(); return { won, record, opened };
  }
}
