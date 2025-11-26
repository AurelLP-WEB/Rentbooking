// 🔔 REAL-TIME NOTIFICATION MANAGER
// Omfattande system för push-notifikationer, real-time updates och cross-device sync

import { getMessaging, getToken, onMessage } from 'firebase/messaging';
import app, { auth, db } from '../firebase';
import { doc, setDoc, getDoc, getDocs, updateDoc, collection, addDoc, query, where, onSnapshot, serverTimestamp, orderBy, limit } from 'firebase/firestore';
import { debug, warn, error as logError } from './logger';

// Konfiguration för notifikationer
const NOTIFICATION_CONFIG = {
  VAPID_KEY: process.env.REACT_APP_FIREBASE_VAPID_KEY,
  API_ENDPOINT: process.env.REACT_APP_API_URL || 'http://localhost:5000',
  PERMISSION_REQUEST_DELAY: 3000, // 3 sekunder efter login
  MAX_RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 2000,
  DEFAULT_ICON: '/logo192.png',
  DEFAULT_BADGE: '/badge-72x72.png',
  NOTIFICATION_TYPES: {
    BOOKING_CONFIRMED: 'booking_confirmed',
    BOOKING_CANCELLED: 'booking_cancelled',
    BOOKING_REMINDER: 'booking_reminder',
    PAYMENT_SUCCESS: 'payment_success',
    PAYMENT_FAILED: 'payment_failed',
    NEW_MESSAGE: 'new_message',
    COMPANY_APPROVED: 'company_approved',
    COMPANY_REJECTED: 'company_rejected',
    SYSTEM_UPDATE: 'system_update',
    PROMOTION: 'promotion'
  },
  STORAGE_KEYS: {
    FCM_TOKEN: 'fcm_token',
    PERMISSION_ASKED: 'notification_permission_asked',
    SETTINGS: 'notification_settings',
    LAST_SYNC: 'notification_last_sync'
  }
};

// Notification states
const NOTIFICATION_STATES = {
  PENDING: 'pending',
  DELIVERED: 'delivered',
  READ: 'read',
  DISMISSED: 'dismissed',
  EXPIRED: 'expired'
};

/**
 * Real-time Notification Manager Class
 */
class NotificationManager {
  constructor() {
    this.messaging = null;
    this.currentToken = null;
    this.listeners = new Map();
    this.activeNotifications = new Map();
    this.permissionState = 'default';
    this.settings = this.getDefaultSettings();
    this.initialized = false;
    this.syncInProgress = false;
  }

  /**
   * Initialisera notification manager
   */
  async initialize() {
    if (this.initialized) return;

    try {
      // Kontrollera browser support
      if (!('Notification' in window)) {
        warn('Browser does not support notifications');
        return;
      }

      if (!('serviceWorker' in navigator)) {
        warn('Browser does not support service workers');
        return;
      }

      // Initialisera Firebase Messaging
      if (app) {
        this.messaging = getMessaging(app);
        debug('🔔 Firebase Messaging initialized');
      }

      // Ladda sparade inställningar
      await this.loadSettings();

      // Registrera service worker
      await this.registerServiceWorker();

      // Lyssna på bakgrundsmeddelanden
      this.setupMessageListener();

      this.initialized = true;
      debug('🔔 Notification Manager initialized successfully');
    } catch (error) {
      logError('Failed to initialize Notification Manager:', error);
    }
  }

  /**
   * Begär notifikationsbehörigheter
   */
  async requestPermission(force = false) {
    try {
      // Kontrollera om vi redan frågat tidigare
      if (!force && localStorage.getItem(NOTIFICATION_CONFIG.STORAGE_KEYS.PERMISSION_ASKED)) {
        debug('🔔 Permission already requested previously');
        return this.permissionState;
      }

      // Kontrollera aktuell behörighet
      this.permissionState = Notification.permission;

      if (this.permissionState === 'granted') {
        debug('🔔 Notification permission already granted');
        await this.setupPushNotifications();
        return 'granted';
      }

      if (this.permissionState === 'denied') {
        warn('🔔 Notification permission denied');
        return 'denied';
      }

      // Begär behörighet
      debug('🔔 Requesting notification permission...');
      this.permissionState = await Notification.requestPermission();

      // Markera att vi frågat
      localStorage.setItem(NOTIFICATION_CONFIG.STORAGE_KEYS.PERMISSION_ASKED, 'true');

      if (this.permissionState === 'granted') {
        debug('✅ Notification permission granted');
        await this.setupPushNotifications();
      } else {
        warn('❌ Notification permission denied by user');
      }

      return this.permissionState;
    } catch (error) {
      logError('Failed to request notification permission:', error);
      return 'denied';
    }
  }

  /**
   * Konfigurera push-notifikationer
   */
  async setupPushNotifications() {
    if (!this.messaging || this.permissionState !== 'granted') {
      return;
    }

    try {
      // Hämta FCM token
      const token = await getToken(this.messaging, {
        vapidKey: NOTIFICATION_CONFIG.VAPID_KEY
      });

      if (token) {
        this.currentToken = token;
        localStorage.setItem(NOTIFICATION_CONFIG.STORAGE_KEYS.FCM_TOKEN, token);
        
        // Registrera token på server
        await this.registerTokenOnServer(token);
        
        debug('🔔 FCM token obtained and registered:', token.substring(0, 20) + '...');
      } else {
        warn('🔔 No FCM registration token available');
      }
    } catch (error) {
      logError('Failed to setup push notifications:', error);
    }
  }

  /**
   * Registrera FCM token på server
   */
  async registerTokenOnServer(token) {
    if (!auth.currentUser) {
      warn('Cannot register FCM token - user not authenticated');
      return;
    }

    const userDoc = doc(db, 'users', auth.currentUser.uid);
    
    try {
      await updateDoc(userDoc, {
        fcmToken: token,
        lastTokenUpdate: serverTimestamp(),
        deviceInfo: {
          userAgent: navigator.userAgent,
          platform: navigator.platform,
          timestamp: new Date().toISOString()
        }
      });

      debug('🔔 FCM token registered on server');
    } catch (error) {
      // Om dokumentet inte finns, skapa det
      try {
        await setDoc(userDoc, {
          fcmToken: token,
          lastTokenUpdate: serverTimestamp(),
          deviceInfo: {
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            timestamp: new Date().toISOString()
          }
        }, { merge: true });
        
        debug('🔔 FCM token registered on server (created document)');
      } catch (createError) {
        logError('Failed to register FCM token on server:', createError);
      }
    }
  }

  /**
   * Lyssna på real-time meddelanden
   */
  setupMessageListener() {
    if (!this.messaging) return;

    // Lyssna på meddelanden när appen är i förgrund
    onMessage(this.messaging, (payload) => {
      debug('🔔 Foreground message received:', payload);
      this.handleForegroundMessage(payload);
    });
  }

  /**
   * Hantera meddelanden i förgrund
   */
  async handleForegroundMessage(payload) {
    try {
      const { notification, data } = payload;
      
      // Kontrollera inställningar
      if (!this.shouldShowNotification(data?.type)) {
        debug('🔔 Notification filtered by settings:', data?.type);
        return;
      }

      // Skapa anpassad notifikation
      const notificationOptions = {
        body: notification.body,
        icon: notification.icon || NOTIFICATION_CONFIG.DEFAULT_ICON,
        badge: NOTIFICATION_CONFIG.DEFAULT_BADGE,
        tag: data?.id || Date.now().toString(),
        requireInteraction: data?.priority === 'high',
        data: data,
        actions: this.getNotificationActions(data?.type),
        timestamp: Date.now()
      };

      // Visa notifikation
      const notif = new Notification(notification.title, notificationOptions);
      
      // Hantera click events
      notif.onclick = () => {
        this.handleNotificationClick(data);
        notif.close();
      };

      // Spara aktiv notifikation
      this.activeNotifications.set(notificationOptions.tag, notif);

      // Auto-close efter 10 sekunder
      setTimeout(() => {
        if (notif) {
          notif.close();
          this.activeNotifications.delete(notificationOptions.tag);
        }
      }, 10000);

      // Logga notifikation som levererad
      await this.logNotificationDelivery(data?.id, 'delivered');

    } catch (error) {
      logError('Failed to handle foreground message:', error);
    }
  }

  /**
   * Hantera notifikationsklick
   */
  handleNotificationClick(data) {
    try {
      window.focus(); // Fokusera appen

      // Navigera baserat på notifikationstyp
      const navigation = this.getNavigationForNotification(data);
      if (navigation) {
        window.location.href = navigation;
      }

      // Markera som läst
      if (data?.id) {
        this.markNotificationAsRead(data.id);
      }
    } catch (error) {
      logError('Failed to handle notification click:', error);
    }
  }

  /**
   * Få navigation för notifikationstyp
   */
  getNavigationForNotification(data) {
    const { type, bookingId, companyId } = data || {};

    switch (type) {
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.BOOKING_CONFIRMED:
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.BOOKING_CANCELLED:
        return bookingId ? `/booking/${bookingId}` : '/my-bookings';
      
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.NEW_MESSAGE:
        return companyId ? `/messages/${companyId}` : '/messages';
      
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.PAYMENT_SUCCESS:
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.PAYMENT_FAILED:
        return '/payments';
      
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.COMPANY_APPROVED:
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.COMPANY_REJECTED:
        return '/company-profile';
      
      default:
        return '/notifications';
    }
  }

  /**
   * Få notifikationsactions
   */
  getNotificationActions(type) {
    switch (type) {
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.BOOKING_CONFIRMED:
        return [
          { action: 'view', title: 'Visa bokning' },
          { action: 'dismiss', title: 'Stäng' }
        ];
      
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.NEW_MESSAGE:
        return [
          { action: 'reply', title: 'Svara' },
          { action: 'view', title: 'Visa' },
          { action: 'dismiss', title: 'Stäng' }
        ];
      
      default:
        return [
          { action: 'view', title: 'Visa' },
          { action: 'dismiss', title: 'Stäng' }
        ];
    }
  }

  /**
   * Kontrollera om notifikation ska visas
   */
  shouldShowNotification(type) {
    if (!this.settings.enabled) return false;

    switch (type) {
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.BOOKING_CONFIRMED:
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.BOOKING_CANCELLED:
        return this.settings.bookings;
      
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.NEW_MESSAGE:
        return this.settings.messages;
      
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.PAYMENT_SUCCESS:
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.PAYMENT_FAILED:
        return this.settings.payments;
      
      case NOTIFICATION_CONFIG.NOTIFICATION_TYPES.PROMOTION:
        return this.settings.promotions;
      
      default:
        return this.settings.system;
    }
  }

  /**
   * Skicka notifikation programmatiskt
   */
  async sendNotification(notification) {
    try {
      const response = await fetch(`${NOTIFICATION_CONFIG.API_ENDPOINT}/api/notifications/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await auth.currentUser?.getIdToken()}`
        },
        body: JSON.stringify(notification)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      debug('🔔 Notification sent successfully:', result);
      return result;
    } catch (error) {
      logError('Failed to send notification:', error);
      throw error;
    }
  }

  /**
   * Lyssna på real-time notifikationer från Firestore
   */
  startRealtimeSync() {
    if (!auth.currentUser || this.syncInProgress) return;

    this.syncInProgress = true;
    
    try {
      const q = query(
        collection(db, 'notifications'),
        where('userId', '==', auth.currentUser.uid),
        where('read', '==', false),
        orderBy('createdAt', 'desc'),
        limit(50)
      );

      const unsubscribe = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const notification = { id: change.doc.id, ...change.doc.data() };
            this.handleRealtimeNotification(notification);
          }
        });
      }, (error) => {
        logError('Real-time sync error:', error);
        // Retry after delay
        setTimeout(() => {
          this.startRealtimeSync();
        }, NOTIFICATION_CONFIG.RETRY_DELAY);
      });

      this.listeners.set('realtime-sync', unsubscribe);
      debug('🔔 Real-time sync started');
    } catch (error) {
      logError('Failed to start real-time sync:', error);
      this.syncInProgress = false;
    }
  }

  /**
   * Hantera real-time notifikation
   */
  async handleRealtimeNotification(notification) {
    try {
      // Kontrollera om vi ska visa denna notifikation
      if (!this.shouldShowNotification(notification.type)) {
        return;
      }

      // Visa endast om användaren inte är aktiv på sidan
      if (document.hidden) {
        await this.showSystemNotification(notification);
      }

      // Uppdatera badge count
      this.updateBadgeCount();

    } catch (error) {
      logError('Failed to handle real-time notification:', error);
    }
  }

  /**
   * Visa systemnotifikation
   */
  async showSystemNotification(notification) {
    if (this.permissionState !== 'granted') return;

    try {
      const notificationOptions = {
        body: notification.message,
        icon: NOTIFICATION_CONFIG.DEFAULT_ICON,
        badge: NOTIFICATION_CONFIG.DEFAULT_BADGE,
        tag: notification.id,
        data: notification,
        requireInteraction: notification.priority === 'high'
      };

      if ('serviceWorker' in navigator && 'showNotification' in ServiceWorkerRegistration.prototype) {
        // Använd service worker för bättre handling
        const registration = await navigator.serviceWorker.ready;
        await registration.showNotification(notification.title, notificationOptions);
      } else {
        // Fallback till vanlig notification
        const notif = new Notification(notification.title, notificationOptions);
        
        notif.onclick = () => {
          this.handleNotificationClick(notification);
          notif.close();
        };
      }

      await this.logNotificationDelivery(notification.id, 'delivered');
    } catch (error) {
      logError('Failed to show system notification:', error);
    }
  }

  /**
   * Markera notifikation som läst
   */
  async markNotificationAsRead(notificationId) {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true,
        readAt: serverTimestamp()
      });

      await this.logNotificationDelivery(notificationId, 'read');
      debug('🔔 Notification marked as read:', notificationId);
    } catch (error) {
      logError('Failed to mark notification as read:', error);
    }
  }

  /**
   * Logga notifikationsleverans
   */
  async logNotificationDelivery(notificationId, status) {
    if (!notificationId) return;

    try {
      await addDoc(collection(db, 'notification_logs'), {
        notificationId,
        userId: auth.currentUser?.uid,
        status,
        timestamp: serverTimestamp(),
        deviceInfo: {
          userAgent: navigator.userAgent,
          platform: navigator.platform
        }
      });
    } catch (error) {
      // Silent fail för logging
      debug('Failed to log notification delivery:', error);
    }
  }

  /**
   * Uppdatera badge count
   */
  async updateBadgeCount() {
    try {
      if ('navigator' in window && 'setAppBadge' in navigator) {
        // Räkna olästa notifikationer
        const q = query(
          collection(db, 'notifications'),
          where('userId', '==', auth.currentUser.uid),
          where('read', '==', false)
        );

        const snapshot = await getDocs(q);
        const count = snapshot.size;

        if (count > 0) {
          await navigator.setAppBadge(count);
        } else {
          await navigator.clearAppBadge();
        }
      }
    } catch (error) {
      debug('Failed to update badge count:', error);
    }
  }

  /**
   * Registrera service worker
   */
  async registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    try {
      const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
      debug('🔔 Service worker registered:', registration);
      return registration;
    } catch (error) {
      logError('Service worker registration failed:', error);
    }
  }

  /**
   * Inställningshantering
   */
  getDefaultSettings() {
    return {
      enabled: true,
      bookings: true,
      messages: true,
      payments: true,
      promotions: false,
      system: true,
      sound: true,
      vibration: true
    };
  }

  async loadSettings() {
    try {
      const saved = localStorage.getItem(NOTIFICATION_CONFIG.STORAGE_KEYS.SETTINGS);
      if (saved) {
        this.settings = { ...this.getDefaultSettings(), ...JSON.parse(saved) };
      }
    } catch (error) {
      warn('Failed to load notification settings:', error);
      this.settings = this.getDefaultSettings();
    }
  }

  async saveSettings(newSettings) {
    try {
      this.settings = { ...this.settings, ...newSettings };
      localStorage.setItem(NOTIFICATION_CONFIG.STORAGE_KEYS.SETTINGS, JSON.stringify(this.settings));
      
      // Synka med server
      if (auth.currentUser) {
        await updateDoc(doc(db, 'users', auth.currentUser.uid), {
          notificationSettings: this.settings,
          settingsUpdatedAt: serverTimestamp()
        });
      }

      debug('🔔 Notification settings saved:', this.settings);
    } catch (error) {
      logError('Failed to save notification settings:', error);
    }
  }

  /**
   * Cleanup
   */
  cleanup() {
    // Stäng alla aktiva notifikationer
    this.activeNotifications.forEach(notification => {
      notification.close();
    });
    this.activeNotifications.clear();

    // Stäng alla listeners
    this.listeners.forEach(unsubscribe => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    });
    this.listeners.clear();

    this.initialized = false;
    this.syncInProgress = false;
    debug('🔔 Notification Manager cleaned up');
  }

  /**
   * Status getters
   */
  get isSupported() {
    return 'Notification' in window && 'serviceWorker' in navigator;
  }

  get hasPermission() {
    return this.permissionState === 'granted';
  }

  get canShowNotifications() {
    return this.isSupported && this.hasPermission && this.settings.enabled;
  }
}

// Singleton instance
export const notificationManager = new NotificationManager();

// Export types and config for external use
export { NOTIFICATION_CONFIG, NOTIFICATION_STATES };

// Export convenience functions
export const requestNotificationPermission = () => notificationManager.requestPermission();
export const sendNotification = (notification) => notificationManager.sendNotification(notification);
export const updateNotificationSettings = (settings) => notificationManager.saveSettings(settings);

export default notificationManager; 