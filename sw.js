const CACHE_NAME = 'scoutcare-ph-v14';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './js/sanitizer.js',
  './js/qr.js',
  './js/services/CryptoService.js',
  './js/storage.js',
  './js/services/AuthService.js',
  './js/services/TrailService.js',
  './js/i18n.js',
  './js/state.js',
  './js/data/visayasDirectory.js',
  './js/data/quizBank.js',
  './js/app.js',
  './js/tests.js',
  './js/viewmodels/AuthVM.js',
  './js/viewmodels/DashboardVM.js',
  './js/viewmodels/ExpeditionMapVM.js',
  './js/viewmodels/TrailVM.js',
  './js/viewmodels/KitVM.js',
  './js/viewmodels/FirstAidVM.js',
  './js/viewmodels/MedicineVM.js',
  './js/viewmodels/EmergencyVM.js',
  './js/viewmodels/CampingVM.js',
  './js/viewmodels/TodoVM.js',
  './js/viewmodels/EssentialsVM.js',
  './js/viewmodels/LearningVM.js',
  './js/viewmodels/IncidentsVM.js',
  './js/viewmodels/ProfileVM.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch(err => {
        console.warn('Cache prefill warning:', err);
      });
    })
  );
  // Immediately replace older stale v2/v3 workers cleanly
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map((key) => key !== CACHE_NAME ? caches.delete(key) : null)
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Network-First Strategy with Cache Fallback (Ensures latest deployments appear online while keeping 100% offline access)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const isSameOrigin = event.request.url.startsWith(self.location.origin);

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && isSameOrigin) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
      })
  );
});
