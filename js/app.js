// Menü, garaj ve yarış akışı
const $ = q => document.querySelector(q), clock = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
class App {
  constructor() {
    Lang.init(); this.store = new Store(); this.sound = new Sound(this.store); this.ads = Ads.create(this.sound); this.game = new Game($('#cv'), this.sound); this.pick = this.d.track;
    this.game.hud = r => this.hud(r); this.game.told = e => this.told(e); document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b) return; this.sound.wake(); this.sound.play('click'); this[b.dataset.do](b.dataset.v); });
    document.addEventListener('visibilitychange', () => { this.sound.quiet(document.hidden); if (document.hidden) this.hold(); }); addEventListener('keydown', e => { if (e.key === 'Escape') this.back(); else if (e.key === 'Enter' && this.at === 'menu' && document.activeElement === document.body) this.race(); });
    const A = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App; if (A) A.addListener('backButton', () => { if (this.at === 'menu') A.minimizeApp(); else this.back(); }); if (this.ads.ready) this.ads.ready.then(() => { $('#adset').hidden = !this.ads.privacy; });
    this.menu();
  }
  get d() { return this.store.d; }
  show(v) { this.at = v; document.querySelectorAll('.view').forEach(e => { e.hidden = e.id !== v; }); document.querySelectorAll('.nuts').forEach(e => { e.textContent = this.d.nuts; }); document.body.dataset.at = v; $('#snd').classList.toggle('off', !this.sound.on); }
  back() { if (this.at === 'hud') this.hold(); else if (this.at === 'paused') this.go(); else if (this.at === 'garage' || this.at === 'over') this.menu(); }
  mute() { this.sound.toggle(); $('#snd').classList.toggle('off', !this.sound.on); }
  adset() { this.ads.options(); }
  menu() { clearTimeout(this.t1); this.sound.engine(0); this.show('menu'); this.track(0); }
  track(v) {
    const n = TRACKS.length; this.pick = (this.pick + +v + n) % n; const t = TRACKS[this.pick], open = this.pick < this.d.open, id = t.id; if (open) { this.d.track = this.pick; this.store.save(); }
    this.game.start(id, this.d.car, 0, true); this.game.map($('#plan')); $('#tname').textContent = Lang.t(id); $('#tinfo').textContent = open ? Lang.t('laps', t.laps) + (this.d.best[id] ? ` · ${Lang.t('best')} ${clock(this.d.best[id])}` : '') : Lang.t('locked');
    $('#medal').className = 'm' + (open && this.d.rank[id] || 0); $('#play').disabled = !open; $('#dots').innerHTML = TRACKS.map((_, i) => `<i class="${i === this.pick ? 'on' : ''} ${i < this.d.open ? '' : 'shut'}"></i>`).join('');
  }
  garage() {
    this.show('garage'); $('#cars').innerHTML = CARS.map((c, i) => { const own = this.d.own.includes(i); return `<button class="car" data-do="buy" data-v="${i}" aria-pressed="${this.d.car === i}"><canvas width="240" height="150"></canvas><b>${Lang.t(c.k)}</b><span>${this.d.car === i ? Lang.t('used') : own ? Lang.t('use') : `<i class="nut"></i>${c.price}`}</span></button>`; }).join('');
    document.querySelectorAll('.car canvas').forEach((cv, i) => { const g = cv.getContext('2d'); g.translate(122, 78); g.rotate(-0.3); g.scale(2.4, 2.4); Art.oval(g, 3, 5, 34, 21, 'rgba(0,0,0,.2)'); Art.car(g, i, 0.2); });
  }
  buy(i) { if (this.store.pick(+i)) { this.sound.play('key'); this.garage(); } else this.toast('poor'); }
  race() { this.show('hud'); this.sound.wake(); this.game.start(TRACKS[this.pick].id, this.d.car, this.d.ease); this.step = -1; $('#hint').hidden = true; if (this.d.runs < 2) this.hint(0); this.shout('3'); }
  hint(i) { clearTimeout(this.t2); if (i > 2 || this.at !== 'hud') { $('#hint').hidden = true; return; } $('#hint').hidden = false; $('#hint').textContent = Lang.t('h' + (i + 1)) + (i === 0 && matchMedia('(pointer: fine)').matches ? ' · ' + Lang.t('keys') : ''); this.t2 = setTimeout(() => this.hint(i + 1), i ? 4500 : 5500); }
  hud(r) { if (this.at !== 'hud') return; $('#rank').textContent = r.rank; $('#lap').textContent = `${Math.min(r.laps, r.me.lap < 1 ? 1 : r.me.lap)}/${r.laps}`; $('#time').textContent = clock(r.time); $('#got').textContent = r.me.got; if ((this.beat = (this.beat || 0) + 1) % 4 === 0) this.game.map($('#mini')); }
  shout(s) { const e = $('#shout'); e.textContent = s; e.style.animation = 'none'; e.offsetWidth; e.style.animation = ''; }
  told(e) { const r = this.game.race; if (e === 'tick') this.shout(Math.ceil(r.wait)); else if (e === 'go') this.shout(Lang.t('go')); else if (e === 'lap' && r.me.lap === r.laps) this.shout(Lang.t('last')); else if (e === 'end') { const rank = r.rank, id = this.game.id, out = this.store.finish(id, rank, r.me.done, r.me.got); this.sound.engine(0); this.shout(rank); this.t1 = setTimeout(() => this.over(rank, r.me.done, out), 1500); } }
  async over(rank, time, out) {
    if (this.at !== 'hud') return; this.show('over'); $('#hint').hidden = true; this.won = out.won; $('#why').textContent = Lang.t('w' + rank); $('#cup').className = 'm' + rank; $('#cup').textContent = rank; $('#otime').textContent = clock(time); $('#onews').textContent = [out.record ? Lang.t('record') : '', out.opened ? Lang.t('opened') : ''].filter(Boolean).join(' '); $('#owon').textContent = '+' + out.won;
    $('#twice').hidden = this.ads.constructor === Ads; const nx = this.pick + 1 < this.d.open; $('#next').hidden = !nx; $('#again').classList.toggle('alt', nx && rank <= 3); $('#next').classList.toggle('alt', rank > 3);
  }
  async twice() { const b = $('#twice'); b.disabled = true; $('#twice span').textContent = Lang.t('wait'); const r = await this.ads.rewarded(); b.disabled = false; $('#twice span').textContent = Lang.t('twice'); if (r === 'ok') { this.d.nuts += this.won; this.store.save(); b.hidden = true; $('#owon').textContent = '+' + this.won * 2; this.show('over'); } else if (r === 'none') this.toast('noad'); }
  async again() { await this.ads.between(); this.race(); }
  async next() { await this.ads.between(); this.pick++; this.d.track = this.pick; this.store.save(); this.race(); }
  hold() { if (this.at !== 'hud' || this.game.race.over) return; this.game.paused = true; this.sound.engine(0); this.show('paused'); }
  go() { this.show('hud'); this.game.held.clear(); this.game.paused = false; }
  toast(k) { const e = $('#toast'); e.textContent = Lang.t(k); e.hidden = false; clearTimeout(this.t3); this.t3 = setTimeout(() => { e.hidden = true; }, 2200); }
}
addEventListener('load', () => { document.fonts.load('900 60px Rubik').then(() => { window.app = new App(); }); if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) navigator.serviceWorker.register('sw.js'); });
