/* تاج عدن — Service Worker: يحفظ ملفات الموقع الأساسية ليعمل بسرعة وبدون إنترنت.
   عند تعديل أي ملف ونشره، غيّر رقم الإصدار في VERSION حتى تتحدث النسخة عند الزوار. */
const VERSION = 'taj-v2-2026-12-10b';
const CORE = ['./', 'index.html', 'styles.css?v=20261210e', 'fx.css?v=20261210e', 'intro.js?v=20261210e', 'storage-config.js?v=20261210e', 'app.js?v=20261210e', 'motion.js?v=20261210e', 'fx.js?v=20261210e', 'vendor/gsap-lenis.js?v=20261210e',
  'assets/logo.webp', 'assets/logo-mark.webp', 'assets/glyph.webp', 'assets/favicon-64.png', 'assets/apple-touch-icon.png', 'manifest.webmanifest'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) {
    if (url.hostname.endsWith('fonts.googleapis.com') || url.hostname.endsWith('fonts.gstatic.com')) {
      e.respondWith(caches.open(VERSION).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }))));
    }
    return;
  }
  /* الشبكة أولًا للصفحة والملفات حتى تظهر التحديثات فورًا، والكاش عند انقطاع الإنترنت */
  e.respondWith(fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; })
    .catch(() => caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined))));
});
