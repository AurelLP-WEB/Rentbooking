// 📱 ADVANCED PWA SERVICE WORKER
// Avancerad service worker för offline-funktionalitet, caching och background sync

const CACHE_VERSION = 'v1.2.0';
const APP_NAME = 'BokaRent';

// Cache names
const CACHES = {
  STATIC: `${APP_NAME}-static-${CACHE_VERSION}`,
  DYNAMIC: `${APP_NAME}-dynamic-${CACHE_VERSION}`,
  API: `${APP_NAME}-api-${CACHE_VERSION}`,
  IMAGES: `${APP_NAME}-images-${CACHE_VERSION}`,
  OFFLINE: `${APP_NAME}-offline-${CACHE_VERSION}`
};

// Assets to precache
const PRECACHE_ASSETS = [
  '/',
  '/static/js/bundle.js',
  '/static/css/main.css',
  '/manifest.json',
  '/logo192.png',
  '/logo512.png',
  '/offline.html'
];

// API endpoints to cache
const API_CACHE_PATTERNS = [
  /\/api\/services/,
  /\/api\/companies/,
  /\/api\/categories/,
  /\/api\/user\/profile/
];

// Image patterns to cache
const IMAGE_PATTERNS = [
  /\.(jpg|jpeg|png|gif|webp|svg)$/i,
  /\/images\//,
  /\/uploads\//
];

// Network-first patterns (always try network first)
const NETWORK_FIRST_PATTERNS = [
  /\/api\/bookings/,
  /\/api\/payments/,
  /\/api\/notifications/,
  /\/api\/messages/,
  /\/api\/auth/
];

// Cache-first patterns (serve from cache if available)
const CACHE_FIRST_PATTERNS = [
  /\.(js|css|woff2|woff|ttf|eot)$/,
  /\/static\//,
  /\/assets\//
];

// Background sync queue
let backgroundSyncQueue = [];

// Install event - precache assets
/* eslint-disable no-restricted-globals */

self.addEventListener('install', (event) => {
  /* eslint-disable-next-line no-console */

  console.log('📱 Service Worker installing...');

  event.waitUntil(
    Promise.all([
      // Precache static assets
      caches.open(CACHES.STATIC).then((cache) => {
        /* eslint-disable-next-line no-console */

        console.log('📱 Precaching static assets');
        return cache.addAll(PRECACHE_ASSETS);
      }),

      // Precache offline page
      caches.open(CACHES.OFFLINE).then((cache) => {
        console.log('📱 Precaching offline page');
        return cache.add('/offline.html');
      })
    ]).then(() => {
      console.log('📱 Service Worker installed successfully');
      // Skip waiting to activate immediately
      self.skipWaiting();
    }).catch((error) => {
      console.error('📱 Service Worker install failed:', error);
    })
  );
});

// Activate event - cleanup old caches
self.addEventListener('activate', (event) => {
  console.log('📱 Service Worker activating...');

  event.waitUntil(
    Promise.all([
      // Clean up old caches
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName.startsWith(APP_NAME) && !Object.values(CACHES).includes(cacheName)) {
              console.log('📱 Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      }),

      // Take control of all clients
      self.clients.claim()
    ]).then(() => {
      console.log('📱 Service Worker activated successfully');
    }).catch((error) => {
      console.error('📱 Service Worker activation failed:', error);
    })
  );
});

// Fetch event - intercept and cache requests
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests for caching
  if (request.method !== 'GET') {
    // Handle POST/PUT/DELETE for background sync
    if (!navigator.onLine) {
      event.respondWith(handleOfflineRequest(request));
    }
    return;
  }

  // Choose strategy based on request type
  if (isStaticAsset(url)) {
    event.respondWith(cacheFirstStrategy(request, CACHES.STATIC));
  } else if (isAPIRequest(url)) {
    event.respondWith(handleAPIRequest(request));
  } else if (isImageRequest(url)) {
    event.respondWith(cacheFirstStrategy(request, CACHES.IMAGES));
  } else if (isNavigationRequest(request)) {
    event.respondWith(handleNavigationRequest(request));
  } else {
    event.respondWith(networkFirstStrategy(request, CACHES.DYNAMIC));
  }
});

// Message event - handle messages from main thread
self.addEventListener('message', (event) => {
  const { type, data } = event.data || {};

  switch (type) {
    case 'SKIP_WAITING':
      self.skipWaiting();
      break;

    case 'CLAIM_CLIENTS':
      self.clients.claim();
      break;

    case 'CACHE_API_DATA':
      cacheAPIData(data.url, data.response);
      break;

    case 'QUEUE_BACKGROUND_SYNC':
      queueBackgroundSync(data);
      break;

    case 'GET_CACHE_STATUS':
      getCacheStatus().then(status => {
        event.ports[0].postMessage(status);
      });
      break;

    default:
      console.log('📱 Unknown message type:', type);
  }
});

// Background sync event
self.addEventListener('sync', (event) => {
  console.log('📱 Background sync triggered:', event.tag);

  if (event.tag === 'background-sync') {
    event.waitUntil(processBackgroundSync());
  }
});

// Push notification event
self.addEventListener('push', (event) => {
  console.log('📱 Push notification received');

  const options = {
    body: 'Du har nya uppdateringar i BokaRent',
    icon: '/logo192.png',
    badge: '/badge-72x72.png',
    tag: 'bokarent-notification',
    requireInteraction: false,
    actions: [
      {
        action: 'open',
        title: 'Öppna app'
      },
      {
        action: 'dismiss',
        title: 'Stäng'
      }
    ]
  };

  if (event.data) {
    const data = event.data.json();
    options.body = data.body || options.body;
    options.tag = data.tag || options.tag;
  }

  event.waitUntil(
    self.registration.showNotification('BokaRent', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  console.log('📱 Notification clicked:', event.action);

  event.notification.close();

  if (event.action === 'open' || !event.action) {
    event.waitUntil(
      self.clients.openWindow('/')
    );
  }
});


// Helper functions

/**
 * Check if request is for static assets
 */
function isStaticAsset(url) {
  return CACHE_FIRST_PATTERNS.some(pattern => pattern.test(url.pathname));
}

/**
 * Check if request is API call
 */
function isAPIRequest(url) {
  return url.pathname.startsWith('/api/') ||
    url.hostname !== self.location.hostname;
}

/**
 * Check if request is for images
 */
function isImageRequest(url) {
  return IMAGE_PATTERNS.some(pattern => pattern.test(url.pathname));
}

/**
 * Check if request is navigation
 */
function isNavigationRequest(request) {
  return request.mode === 'navigate' ||
    (request.method === 'GET' && request.headers.get('accept').includes('text/html'));
}

/**
 * Cache-first strategy
 */
async function cacheFirstStrategy(request, cacheName) {
  try {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    if (cached) {
      console.log('📱 Serving from cache:', request.url);

      // Update cache in background
      fetch(request).then(response => {
        if (response.ok) {
          cache.put(request, response.clone());
        }
      }).catch(() => {
        // Silent fail for background updates
      });

      return cached;
    }

    // Not in cache, fetch from network
    const response = await fetch(request);

    if (response.ok) {
      console.log('📱 Caching new resource:', request.url);
      cache.put(request, response.clone());
    }

    return response;

  } catch (error) {
    console.error('📱 Cache-first strategy failed:', error);

    // Return offline fallback if available
    return getOfflineFallback(request);
  }
}

/**
 * Network-first strategy
 */
async function networkFirstStrategy(request, cacheName) {
  try {
    const response = await fetch(request);

    if (response.ok) {
      console.log('📱 Updating cache from network:', request.url);
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }

    return response;

  } catch (error) {
    console.log('📱 Network failed, trying cache:', request.url);

    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    if (cached) {
      return cached;
    }

    // Return offline fallback
    return getOfflineFallback(request);
  }
}

/**
 * Handle API requests with smart caching
 */
async function handleAPIRequest(request) {
  const url = new URL(request.url);

  // Check if this should be network-first
  const isNetworkFirst = NETWORK_FIRST_PATTERNS.some(pattern =>
    pattern.test(url.pathname)
  );

  if (isNetworkFirst) {
    return networkFirstStrategy(request, CACHES.API);
  }

  // Use cache-first for cacheable API endpoints
  const isCacheable = API_CACHE_PATTERNS.some(pattern =>
    pattern.test(url.pathname)
  );

  if (isCacheable) {
    return cacheFirstStrategy(request, CACHES.API);
  }

  // Default to network-only for other API calls
  try {
    return await fetch(request);
  } catch (error) {
    return new Response(
      JSON.stringify({ error: 'Offline - försök igen senare' }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}

/**
 * Handle navigation requests
 */
async function handleNavigationRequest(request) {
  try {
    // Try network first for navigation
    const response = await fetch(request);

    if (response.ok) {
      // Cache successful navigation responses
      const cache = await caches.open(CACHES.DYNAMIC);
      cache.put(request, response.clone());
    }

    return response;

  } catch (error) {
    console.log('📱 Navigation offline, serving cached or offline page');

    // Try to serve cached version
    const cache = await caches.open(CACHES.DYNAMIC);
    const cached = await cache.match(request);

    if (cached) {
      return cached;
    }

    // Serve offline page as last resort
    return caches.match('/offline.html');
  }
}

/**
 * Handle offline requests (POST, PUT, DELETE)
 */
async function handleOfflineRequest(request) {
  console.log('📱 Queueing offline request:', request.url);

  // Clone request for later processing
  const requestData = {
    url: request.url,
    method: request.method,
    headers: Object.fromEntries(request.headers.entries()),
    body: await request.text(),
    timestamp: Date.now()
  };

  // Add to background sync queue
  backgroundSyncQueue.push(requestData);

  // Register background sync
  if ('serviceWorker' in navigator && 'sync' in window.ServiceWorkerRegistration.prototype) {
    self.registration.sync.register('background-sync');
  }

  // Return acknowledgment
  return new Response(
    JSON.stringify({
      queued: true,
      message: 'Begäran sparad för senare när du är online igen'
    }),
    {
      status: 202,
      headers: { 'Content-Type': 'application/json' }
    }
  );
}

/**
 * Process background sync queue
 */
async function processBackgroundSync() {
  console.log('📱 Processing background sync queue:', backgroundSyncQueue.length, 'items');

  const processed = [];
  const failed = [];

  for (const item of backgroundSyncQueue) {
    try {
      const response = await fetch(item.url, {
        method: item.method,
        headers: item.headers,
        body: item.body
      });

      if (response.ok) {
        processed.push(item);
        console.log('📱 Background sync success:', item.url);
      } else {
        failed.push(item);
        console.error('📱 Background sync failed:', item.url, response.status);
      }
    } catch (error) {
      failed.push(item);
      console.error('📱 Background sync error:', item.url, error);
    }
  }

  // Remove processed items
  backgroundSyncQueue = backgroundSyncQueue.filter(item =>
    !processed.includes(item)
  );

  console.log('📱 Background sync completed:', {
    processed: processed.length,
    failed: failed.length,
    remaining: backgroundSyncQueue.length
  });

  // Notify main thread
  self.clients.matchAll().then(clients => {
    clients.forEach(client => {
      client.postMessage({
        type: 'BACKGROUND_SYNC_COMPLETE',
        data: {
          processed: processed.length,
          failed: failed.length,
          remaining: backgroundSyncQueue.length
        }
      });
    });
  });
}

/**
 * Get offline fallback
 */
async function getOfflineFallback(request) {
  const url = new URL(request.url);

  // For navigation requests, return offline page
  if (isNavigationRequest(request)) {
    return caches.match('/offline.html');
  }

  // For images, return placeholder
  if (isImageRequest(url)) {
    return new Response(
      `<svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
        <rect width="200" height="200" fill="#f0f0f0"/>
        <text x="100" y="100" text-anchor="middle" fill="#666">Offline</text>
      </svg>`,
      { headers: { 'Content-Type': 'image/svg+xml' } }
    );
  }

  // For API requests, return offline message
  if (isAPIRequest(url)) {
    return new Response(
      JSON.stringify({
        error: 'Offline',
        message: 'Du är offline. Försök igen när du har internetanslutning.'
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  // Default offline response
  return new Response(
    'Du är offline. Kontrollera din internetanslutning.',
    {
      status: 503,
      headers: { 'Content-Type': 'text/plain' }
    }
  );
}

/**
 * Cache API data from main thread
 */
async function cacheAPIData(url, responseData) {
  try {
    const cache = await caches.open(CACHES.API);
    const response = new Response(JSON.stringify(responseData), {
      headers: { 'Content-Type': 'application/json' }
    });

    await cache.put(url, response);
    console.log('📱 Cached API data:', url);
  } catch (error) {
    console.error('📱 Failed to cache API data:', error);
  }
}

/**
 * Queue background sync
 */
function queueBackgroundSync(data) {
  backgroundSyncQueue.push({
    ...data,
    timestamp: Date.now()
  });

  console.log('📱 Queued background sync:', data);
}

/**
 * Get cache status
 */
async function getCacheStatus() {
  const status = {};

  for (const [name, cacheName] of Object.entries(CACHES)) {
    try {
      const cache = await caches.open(cacheName);
      const keys = await cache.keys();
      status[name] = {
        name: cacheName,
        size: keys.length,
        keys: keys.map(request => request.url)
      };
    } catch (error) {
      status[name] = { error: error.message };
    }
  }

  return {
    caches: status,
    backgroundQueue: backgroundSyncQueue.length,
    version: CACHE_VERSION
  };
}

console.log('📱 Advanced PWA Service Worker loaded successfully'); 