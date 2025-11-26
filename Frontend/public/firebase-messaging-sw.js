// 🔔 FIREBASE MESSAGING SERVICE WORKER
// Hanterar push-notifikationer i bakgrunden

importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

// Firebase konfiguration
const firebaseConfig = {
  apiKey: "AIzaSyBsJ5dGlAGVQl3u_WcLu5YvlhP_HQD45n0",
  authDomain: "bokarent-app.firebaseapp.com",
  projectId: "bokarent-app",
  storageBucket: "bokarent-app.appspot.com",
  messagingSenderId: "180137885180",
  appId: "1:180137885180:web:3d4e3f7b9c2a1d8f4e5g6h"
};

// Initialisera Firebase
firebase.initializeApp(firebaseConfig);

// Hämta messaging instance
const messaging = firebase.messaging();

// Konfiguration för notifikationer
const NOTIFICATION_CONFIG = {
  DEFAULT_ICON: '/logo192.png',
  DEFAULT_BADGE: '/badge-72x72.png',
  CLICK_ACTION: '/',
  AUTO_CLOSE_DELAY: 10000 // 10 sekunder
};

// Hantera background meddelanden
messaging.onBackgroundMessage((payload) => {
  console.log('🔔 Background message received:', payload);
  
  const { notification, data } = payload;
  
  // Skapa anpassad notifikation
  const notificationTitle = notification.title || 'BokaRent';
  const notificationOptions = {
    body: notification.body || 'Du har ett nytt meddelande',
    icon: notification.icon || NOTIFICATION_CONFIG.DEFAULT_ICON,
    badge: NOTIFICATION_CONFIG.DEFAULT_BADGE,
    tag: data?.id || 'bokarent-notification',
    requireInteraction: data?.priority === 'high',
    actions: getNotificationActions(data?.type),
    data: {
      ...data,
      clickAction: getClickAction(data?.type, data),
      timestamp: Date.now()
    },
    timestamp: Date.now()
  };

  // Visa notifikation
  return self.registration.showNotification(notificationTitle, notificationOptions);
});

// Hantera notifikationsklick
self.addEventListener('notificationclick', (event) => {
  console.log('🔔 Notification clicked:', event);
  
  event.notification.close();
  
  const { data } = event.notification;
  const clickAction = data?.clickAction || NOTIFICATION_CONFIG.CLICK_ACTION;
  
  // Hantera action buttons
  if (event.action) {
    switch (event.action) {
      case 'view':
        event.waitUntil(openWindow(clickAction));
        break;
      case 'reply':
        // Öppna svarsfunktion (för framtida implementation)
        event.waitUntil(openWindow(clickAction));
        break;
      case 'dismiss':
        // Stäng endast notifikationen
        break;
      default:
        event.waitUntil(openWindow(clickAction));
    }
  } else {
    // Hantera vanligt klick
    event.waitUntil(openWindow(clickAction));
  }
  
  // Logga klick
  logNotificationClick(data);
});

// Hantera notifikationsstängning
self.addEventListener('notificationclose', (event) => {
  console.log('🔔 Notification closed:', event);
  
  const { data } = event.notification;
  logNotificationDismiss(data);
});

// Öppna fönster funktion
async function openWindow(url) {
  try {
    // Kontrollera om det finns ett öppet fönster med BokaRent
    const clients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    });
    
    const bokarentClient = clients.find(client => 
      client.url.includes('localhost') || 
      client.url.includes('bokarent') ||
      client.url.includes(self.location.origin)
    );
    
    if (bokarentClient) {
      // Fokusera befintligt fönster och navigera
      bokarentClient.focus();
      if ('navigate' in bokarentClient) {
        return bokarentClient.navigate(url);
      } else {
        return bokarentClient.postMessage({
          type: 'NAVIGATE',
          url: url
        });
      }
    } else {
      // Öppna nytt fönster
      return self.clients.openWindow(url);
    }
  } catch (error) {
    console.error('Failed to open window:', error);
    // Fallback - öppna nytt fönster
    return self.clients.openWindow(url);
  }
}

// Få click action för notifikationstyp
function getClickAction(type, data) {
  const baseUrl = self.location.origin;
  
  switch (type) {
    case 'booking_confirmed':
    case 'booking_cancelled':
    case 'booking_reminder':
      return data?.bookingId ? 
        `${baseUrl}/booking/${data.bookingId}` : 
        `${baseUrl}/my-bookings`;
    
    case 'new_message':
      return data?.companyId ? 
        `${baseUrl}/messages/${data.companyId}` : 
        `${baseUrl}/messages`;
    
    case 'payment_success':
    case 'payment_failed':
      return `${baseUrl}/payments`;
    
    case 'company_approved':
    case 'company_rejected':
      return `${baseUrl}/company-profile`;
    
    case 'promotion':
      return data?.promotionUrl || `${baseUrl}/offers`;
    
    default:
      return `${baseUrl}/notifications`;
  }
}

// Få actions för notifikationstyp
function getNotificationActions(type) {
  switch (type) {
    case 'booking_confirmed':
    case 'booking_reminder':
      return [
        {
          action: 'view',
          title: 'Visa bokning',
          icon: '/icons/view-icon.png'
        },
        {
          action: 'dismiss',
          title: 'Stäng',
          icon: '/icons/close-icon.png'
        }
      ];
    
    case 'new_message':
      return [
        {
          action: 'reply',
          title: 'Svara',
          icon: '/icons/reply-icon.png'
        },
        {
          action: 'view',
          title: 'Visa',
          icon: '/icons/view-icon.png'
        },
        {
          action: 'dismiss',
          title: 'Stäng',
          icon: '/icons/close-icon.png'
        }
      ];
    
    case 'payment_success':
      return [
        {
          action: 'view',
          title: 'Visa kvitto',
          icon: '/icons/receipt-icon.png'
        },
        {
          action: 'dismiss',
          title: 'Stäng',
          icon: '/icons/close-icon.png'
        }
      ];
    
    case 'payment_failed':
      return [
        {
          action: 'view',
          title: 'Försök igen',
          icon: '/icons/retry-icon.png'
        },
        {
          action: 'dismiss',
          title: 'Stäng',
          icon: '/icons/close-icon.png'
        }
      ];
    
    default:
      return [
        {
          action: 'view',
          title: 'Visa',
          icon: '/icons/view-icon.png'
        },
        {
          action: 'dismiss',
          title: 'Stäng',
          icon: '/icons/close-icon.png'
        }
      ];
  }
}

// Logga notifikationsklick
function logNotificationClick(data) {
  try {
    // Skicka analytics event
    if (data?.id) {
      fetch('/api/analytics/notification-click', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          notificationId: data.id,
          type: data.type,
          timestamp: Date.now(),
          action: 'click'
        })
      }).catch(error => {
        console.warn('Failed to log notification click:', error);
      });
    }
  } catch (error) {
    console.warn('Failed to log notification click:', error);
  }
}

// Logga notifikationsstängning
function logNotificationDismiss(data) {
  try {
    if (data?.id) {
      fetch('/api/analytics/notification-dismiss', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          notificationId: data.id,
          type: data.type,
          timestamp: Date.now(),
          action: 'dismiss'
        })
      }).catch(error => {
        console.warn('Failed to log notification dismiss:', error);
      });
    }
  } catch (error) {
    console.warn('Failed to log notification dismiss:', error);
  }
}

// Hantera service worker installation
self.addEventListener('install', (event) => {
  console.log('🔔 Firebase Messaging Service Worker installed');
  
  // Skip waiting för att aktivera direkt
  self.skipWaiting();
});

// Hantera service worker activation
self.addEventListener('activate', (event) => {
  console.log('🔔 Firebase Messaging Service Worker activated');
  
  // Ta kontroll över alla klienter direkt
  event.waitUntil(self.clients.claim());
});

// Hantera meddelanden från huvudtråden
self.addEventListener('message', (event) => {
  const { type, data } = event.data || {};
  
  switch (type) {
    case 'SKIP_WAITING':
      self.skipWaiting();
      break;
    
    case 'UPDATE_BADGE':
      // Uppdatera app badge
      if ('setAppBadge' in navigator) {
        navigator.setAppBadge(data.count || 0);
      }
      break;
    
    case 'CLEAR_BADGE':
      // Rensa app badge
      if ('clearAppBadge' in navigator) {
        navigator.clearAppBadge();
      }
      break;
    
    default:
      console.log('Unknown message type:', type);
  }
});

// Error handling
self.addEventListener('error', (event) => {
  console.error('🔔 Service Worker error:', event);
});

self.addEventListener('unhandledrejection', (event) => {
  console.error('🔔 Service Worker unhandled rejection:', event);
});

console.log('🔔 Firebase Messaging Service Worker loaded successfully'); 