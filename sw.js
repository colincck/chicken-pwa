// ========== Service Worker for Fund PWA ==========
const CACHE_NAME = 'fund-pwa-v1';
const urlsToCache = [
    './',
    './index.html',
    './css/style.css',
    './js/storage.js',
    './js/api.js',
    './js/app.js',
    './manifest.json'
];

// Install event - cache resources
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Opened cache');
                return cache.addAll(urlsToCache.map(url => new Request(url, { cache: 'no-cache' })));
            })
            .catch(err => {
                console.log('Cache addAll failed:', err);
                // Continue even if caching fails
            })
    );
    self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        console.log('Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// Fetch event - network first, fallback to cache
self.addEventListener('fetch', event => {
    // Skip cross-origin requests (API calls)
    if (!event.request.url.startsWith(self.location.origin)) {
        return;
    }

    event.respondWith(
        fetch(event.request)
            .then(response => {
                // Check if we received a valid response
                if (!response || response.status !== 200 || response.type !== 'basic') {
                    return response;
                }

                // Clone the response
                const responseToCache = response.clone();

                // Update cache with fresh response
                caches.open(CACHE_NAME).then(cache => {
                    cache.put(event.request, responseToCache);
                });

                return response;
            })
            .catch(() => {
                // Network failed, try cache
                return caches.match(event.request).then(response => {
                    if (response) {
                        return response;
                    }

                    // Return a custom offline page for HTML requests
                    if (event.request.headers.get('accept').includes('text/html')) {
                        return caches.match('./index.html');
                    }
                });
            })
    );
});

// Background sync for future use
self.addEventListener('sync', event => {
    if (event.tag === 'sync-favorites') {
        event.waitUntil(
            // Sync favorites with server (future feature)
            Promise.resolve()
        );
    }
});

// Push notifications for future use
self.addEventListener('push', event => {
    if (event.data) {
        const data = event.data.json();
        const options = {
            body: data.body || '基金估值已更新',
            icon: './icons/icon-192.png',
            badge: './icons/icon-72.png',
            vibrate: [200, 100, 200],
            data: {
                url: './'
            }
        };

        event.waitUntil(
            self.registration.showNotification(data.title || '养基宝', options)
        );
    }
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(
        clients.openWindow(event.notification.data.url || './')
    );
});
