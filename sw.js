// Çevrimdışı: önce ağ, yoksa son kopya
const CACHE = 'zembrum-3', CORE = ['./', 'index.html', 'style.css', 'lang.js', 'manifest.webmanifest', 'assets/icon-192.png', 'assets/font/rubik-latin-wght-normal.woff2', 'assets/font/rubik-latin-ext-wght-normal.woff2', 'assets/font/rubik-arabic-wght-normal.woff2', ...['core', 'store', 'audio', 'ads', 'art', 'game', 'app'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('zembrum-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
