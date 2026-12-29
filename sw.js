// غيّر رقم النسخة مع كل تحديث عشان الجوال ياخذ الملفات الجديدة
const CACHE = 'masarif-v8';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
  'fonts/arabic-400.woff2', 'fonts/arabic-500.woff2', 'fonts/arabic-700.woff2',
  'fonts/latin-400.woff2', 'fonts/latin-500.woff2', 'fonts/latin-700.woff2'];
// النسخة الجديدة تنزل وتنطر لين ينضغط «حدّث». أول تثبيت، والنسخ اللي قبل الزر (1 إلى 7)، تشتغل على طول
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(async () => {
    if (!registration.active || (await caches.keys()).some(k => /^masarif-v[1-7]$/.test(k))) await self.skipWaiting();
  }));
});
self.addEventListener('message', e => { if (e.data === 'update') e.waitUntil(self.skipWaiting()); });
// بنفس الموقع برامج ثانية، فما نمسح إلا نسخ «مصاريفي» القديمة
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('masarif-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, {ignoreSearch: true})).then(r => r || fetch(e.request)));
});
