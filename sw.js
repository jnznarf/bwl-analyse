/* Hält nur die Programmdateien vor. Unternehmensdaten und Anmeldung werden hier nie gespeichert. */
const CACHE = 'bwl-analyse-v12';
const FILES = [
  './',
  'assets/apple-touch-icon.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
  'assets/logo.png',
  'css/app.css',
  'index.html',
  'js/app.js',
  'js/auth.js',
  'js/engine.js',
  'js/export.js',
  'js/import.js',
  'manifest.webmanifest',
  'vendor/chart.umd.js',
  'vendor/fonts/Carlito-Bold.ttf',
  'vendor/fonts/Carlito-Regular.ttf',
  'vendor/docx.umd.js',
  'vendor/jspdf.plugin.autotable.min.js',
  'vendor/jspdf.umd.min.js',
  'vendor/pdf.min.js',
  'vendor/pdf.worker.min.js',
  'vendor/pptxgen.bundle.js',
  'vendor/supabase.js',
  'config.js',
  'vendor/xlsx.full.min.js',
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('bwl-analyse-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
