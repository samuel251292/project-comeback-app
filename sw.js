// Offline-Betrieb: beim ersten Besuch alles speichern, danach Netz zuerst, sonst Kopie.
// Die Dateiliste wird in tests/files.test.mjs gegen das Projekt geprüft.
const CACHE = 'comeback-0.3.0';
const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "assets/fonts/BarlowCondensed-BoldItalic.woff2",
  "assets/fonts/inter-latin-wght-normal.woff2",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/img/bench.webp",
  "assets/img/berry.webp",
  "assets/img/hero-1672.webp",
  "assets/img/hero-900.webp",
  "assets/img/rope.webp",
  "assets/img/wraps.webp",
  "src/app.js",
  "src/core/time.js",
  "src/data/defaults.js",
  "src/data/recipes.js",
  "src/data/sampleProfile.js",
  "src/data/trainingProgram.js",
  "src/integrations/towero.js",
  "src/planning/changePreview.js",
  "src/planning/conflictResolver.js",
  "src/planning/events.js",
  "src/planning/nutritionPlanner.js",
  "src/planning/recoveryPlanner.js",
  "src/planning/scheduleEngine.js",
  "src/planning/sleepPlanner.js",
  "src/planning/trainingPlanner.js",
  "src/reminders/notifier.js",
  "src/reminders/reminders.js",
  "src/storage/migration.js",
  "src/storage/schema.js",
  "src/storage/store.js",
  "src/training/session.js",
  "src/ui/components.js",
  "src/ui/dialog.js",
  "src/ui/sheets.js",
  "src/ui/views/calendar.js",
  "src/ui/views/checkin.js",
  "src/ui/views/food.js",
  "src/ui/views/home.js",
  "src/ui/views/profile.js",
  "src/ui/views/timeline.js",
  "src/ui/views/training.js",
  "styles/app.css",
  "styles/tokens.css"
];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('comeback-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; }).catch(async () => (await caches.match(e.request)) ?? (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(w => w[0] ? w[0].focus() : self.clients.openWindow('./index.html'))); });
