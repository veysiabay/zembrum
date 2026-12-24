// Reklam: kapalı (Ads), web (AdSense H5) ve Android (AdMob) aynı arayüzle
const AD = { game: 'zembrum', always: false, client: 'ca-pub-8397537204121017', rewarded: 'ca-app-pub-8397537204121017/9482357780', interstitial: 'ca-app-pub-8397537204121017/4054771289', gapMs: 90000, minRuns: 3 };
class AdSwitch { // uzaktan reklam anahtarı (yönetim: Reklam Anahtarı uygulaması): genel ve oyunun kendi anahtarı açık değilse, ya da cevap yoksa reklam kapalı
  static open() {
    if (AD.always) return Promise.resolve(true);
    return Promise.race([fetch('https://zombi-labirenti-default-rtdb.europe-west1.firebasedatabase.app/ads.json', { cache: 'no-store' }).then(r => r.json()), new Promise(r => setTimeout(r, 4000, null))]).then(s => !!s && s.all === true && s[AD.game] === true).catch(() => false);
  }
}
class Ads {
  constructor(sound) { this.sound = sound; this.last = Date.now(); this.runs = 0; this.on = false; }
  async rewarded() { return 'none'; } // 'ok' izlendi · 'no' yarıda bırakıldı · 'none' reklam yok
  async full() {}
  async between() { if (++this.runs < AD.minRuns || Date.now() - this.last < AD.gapMs) return; this.runs = 0; this.last = Date.now(); await this.full(); }
  static create(sound) { const c = window.Capacitor; if (c && c.isNativePlatform && c.isNativePlatform()) return AD.rewarded ? new AppAds(sound) : new Ads(sound); return location.hostname.endsWith('github.io') ? new WebAds(sound) : new Ads(sound); }
}
class WebAds extends Ads {
  constructor(sound) {
    super(sound); AdSwitch.open().then(on => { if (on) this.start(); });
  }
  start() {
    this.on = true; window.adsbygoogle = window.adsbygoogle || []; this.push = o => window.adsbygoogle.push(o);
    const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous'; s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + AD.client;
    s.onerror = () => { this.on = false; }; document.head.appendChild(s); this.push({ preloadAdBreaks: 'on', sound: this.sound.on ? 'on' : 'off' });
  }
  async show(o, ms) { // Google yanıt vermezse oyun beklemez
    if (!this.on || !await AdSwitch.open()) return 'none'; // anahtar kapatılınca sıradaki reklam da gösterilmez
    return new Promise(res => {
      let begun = false, out = 'none'; const end = () => res(out); setTimeout(() => { if (!begun) end(); }, ms); setTimeout(end, 90000);
      this.push(Object.assign({ beforeAd: () => { begun = true; this.sound.quiet(true); }, afterAd: () => this.sound.quiet(false), adViewed: () => { out = 'ok'; }, adDismissed: () => { out = 'no'; }, adBreakDone: end }, o));
    });
  }
  rewarded() { return this.show({ type: 'reward', name: 'reward', beforeReward: f => f() }, 4000); }
  full() { return this.show({ type: 'next', name: 'race-end' }, 1500); }
}
class AppAds extends Ads {
  constructor(sound) {
    super(sound); this.p = window.Capacitor.Plugins.AdMob; this.has = {};
    this.ready = AdSwitch.open().then(on => on ? this.p.requestConsentInfo() : Promise.reject()).then(c => { this.privacy = c.privacyOptionsRequirementStatus === 'REQUIRED'; return c.isConsentFormAvailable && c.status === 'REQUIRED' ? this.p.showConsentForm() : c; })
      .catch(() => ({ canRequestAds: false })).then(async c => { if (c.canRequestAds === false) return false; await this.p.initialize({ maxAdContentRating: 'ParentalGuidance' }); this.load('Interstitial'); this.load('RewardVideoAd'); return this.on = true; }).catch(() => false);
  }
  options() { return this.p.showPrivacyOptionsForm(); }
  load(k) { this.has[k] = this.p['prepare' + k]({ adId: k === 'Interstitial' ? AD.interstitial : AD.rewarded }).then(() => true, () => false); return this.has[k]; }
  async show(k, ev) {
    if (!await Promise.race([this.ready, new Promise(r => setTimeout(r, 6000, false))]) || !await AdSwitch.open()) return 'none';
    const wait = p => Promise.race([p, new Promise(r => setTimeout(r, 6000, false))]);
    if (!await wait(this.has[k]) && !await wait(this.load(k))) return 'none';
    let out = k === 'Interstitial' ? 'ok' : 'no'; const hs = [];
    return new Promise(async res => {
      const end = v => { hs.forEach(h => h.remove()); this.sound.quiet(false); this.load(k); res(v || out); };
      if (ev.reward) hs.push(await this.p.addListener(ev.reward, () => { out = 'ok'; }));
      hs.push(await this.p.addListener(ev.close, () => setTimeout(end, 150)), await this.p.addListener(ev.fail, () => end('none')));
      this.sound.quiet(true); this.p['show' + k]().catch(() => end('none'));
    });
  }
  rewarded() { return this.show('RewardVideoAd', { reward: 'onRewardedVideoAdReward', close: 'onRewardedVideoAdDismissed', fail: 'onRewardedVideoAdFailedToShow' }); }
  full() { return this.show('Interstitial', { close: 'interstitialAdDismissed', fail: 'interstitialAdFailedToShow' }); }
}
