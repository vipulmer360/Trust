// ==============================================
// Service Worker - Network First + Auto Update
// ==============================================

const CACHE_VERSION = 6;
const CACHE_NAME = 'trust-app-v' + CACHE_VERSION;

const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './js/app.js',
    './css/style.css'
];

// Install - Turant activate karo
self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            console.log('[SW] Caching assets v' + CACHE_VERSION);
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
});

// Activate - Purane caches delete karo, turant control lo
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('[SW] Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            return self.clients.claim();
        })
    );
});

// Fetch - Network First
// Google Apps Script API calls ko HAMESHA network se fetch karo (cache bypass)
self.addEventListener('fetch', (event) => {
    const url = event.request.url;

    // Google Apps Script calls - ALWAYS network, never cache
    if (url.includes('script.google.com') || url.includes('googleusercontent.com')) {
        event.respondWith(
            fetch(event.request).catch(() => {
                return new Response(JSON.stringify({ status: 'error', message: 'Offline' }), {
                    headers: { 'Content-Type': 'application/json' }
                });
            })
        );
        return;
    }

    // Other requests - Network First, fallback to cache
    event.respondWith(
        fetch(event.request)
            .then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                    const responseToCache = networkResponse.clone();
                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, responseToCache);
                    });
                }
                return networkResponse;
            })
            .catch(() => {
                return caches.match(event.request);
            })
    );
});

// Message handler
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});
