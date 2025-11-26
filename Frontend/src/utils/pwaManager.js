// 📱 PWA MANAGER
// Omfattande system för Progressive Web App funktionalitet

import { debug, warn, error as logError } from './logger';

// PWA konfiguration
const PWA_CONFIG = {
  APP_NAME: 'BokaRent',
  APP_VERSION: process.env.REACT_APP_VERSION || '1.0.0',
  CACHE_VERSION: 'v1.0.0',
  OFFLINE_PAGE: '/offline.html',
  INSTALL_PROMPT_DELAY: 5000, // 5 sekunder innan install prompt
  BACKGROUND_SYNC_TAG: 'background-sync',
  STORAGE_KEYS: {
    INSTALL_PROMPT_SHOWN: 'pwa_install_prompt_shown',
    APP_USAGE_TIME: 'pwa_app_usage_time',
    OFFLINE_ACTIONS: 'pwa_offline_actions',
    LAST_UPDATE_CHECK: 'pwa_last_update_check'
  },
  CACHE_STRATEGIES: {
    STATIC_ASSETS: 'static-cache',
    API_CACHE: 'api-cache',
    IMAGE_CACHE: 'image-cache',
    OFFLINE_FALLBACK: 'offline-fallback'
  },
  UPDATE_CHECK_INTERVAL: 60 * 60 * 1000 // 1 timme
};

// PWA states
const PWA_STATES = {
  SUPPORTED: 'supported',
  NOT_SUPPORTED: 'not_supported',
  INSTALLED: 'installed',
  STANDALONE: 'standalone',
  BROWSER: 'browser',
  INSTALLABLE: 'installable'
};

/**
 * PWA Manager Class
 */
class PWAManager {
  constructor() {
    this.deferredPrompt = null;
    this.isInstalled = false;
    this.isStandalone = false;
    this.serviceWorker = null;
    this.updateAvailable = false;
    this.installPromptShown = false;
    this.offlineActions = [];
    this.initialized = false;
  }

  /**
   * Initialisera PWA manager
   */
  async initialize() {
    if (this.initialized) return;

    try {
      // Kontrollera PWA support
      if (!this.isPWASupported()) {
        warn('PWA not supported in this browser');
        return;
      }

      // Kontrollera installation status
      this.checkInstallationStatus();

      // Registrera service worker
      await this.registerServiceWorker();

      // Konfigurera install prompt
      this.setupInstallPrompt();

      // Konfigurera update detection
      this.setupUpdateDetection();

      // Starta background sync
      this.setupBackgroundSync();

      // Spåra app usage
      this.trackAppUsage();

      // Ladda offline actions
      this.loadOfflineActions();

      this.initialized = true;
      debug('📱 PWA Manager initialized successfully');
    } catch (error) {
      logError('Failed to initialize PWA Manager:', error);
    }
  }

  /**
   * Kontrollera om PWA stöds
   */
  isPWASupported() {
    return (
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window &&
      'localStorage' in window &&
      'indexedDB' in window
    );
  }

  /**
   * Kontrollera installation status
   */
  checkInstallationStatus() {
    // Kontrollera om appen körs i standalone mode
    this.isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
                       window.navigator.standalone ||
                       document.referrer.includes('android-app://');

    // Kontrollera om appen är installerad
    this.isInstalled = this.isStandalone || 
                       localStorage.getItem('pwa_installed') === 'true';

    debug('📱 PWA Status:', {
      isStandalone: this.isStandalone,
      isInstalled: this.isInstalled,
      userAgent: navigator.userAgent
    });
  }

  /**
   * Registrera service worker
   */
  async registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      warn('Service Worker not supported');
      return;
    }

    try {
      // Registrera huvudsaklig service worker
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });

      this.serviceWorker = registration;
      debug('📱 Service Worker registered:', registration);

      // Lyssna på updates
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            this.updateAvailable = true;
            this.notifyUpdateAvailable();
          }
        });
      });

      // Kontrollera för uppdateringar
      registration.update();

    } catch (error) {
      logError('Service Worker registration failed:', error);
    }
  }

  /**
   * Konfigurera install prompt
   */
  setupInstallPrompt() {
    // Lyssna på beforeinstallprompt event
    window.addEventListener('beforeinstallprompt', (e) => {
      debug('📱 Install prompt available');
      
      // Förhindra automatisk prompt
      e.preventDefault();
      
      // Spara event för senare användning
      this.deferredPrompt = e;
      
      // Visa custom install prompt efter delay
      if (!this.installPromptShown && !this.isInstalled) {
        setTimeout(() => {
          this.showInstallPrompt();
        }, PWA_CONFIG.INSTALL_PROMPT_DELAY);
      }
    });

    // Lyssna på app installation
    window.addEventListener('appinstalled', () => {
      debug('📱 App installed successfully');
      this.isInstalled = true;
      localStorage.setItem('pwa_installed', 'true');
      this.trackInstallation();
    });
  }

  /**
   * Visa install prompt
   */
  async showInstallPrompt() {
    if (!this.deferredPrompt || this.installPromptShown || this.isInstalled) {
      return;
    }

    try {
      // Markera som visad
      this.installPromptShown = true;
      localStorage.setItem(PWA_CONFIG.STORAGE_KEYS.INSTALL_PROMPT_SHOWN, 'true');

      // Visa custom prompt först
      const userChoice = await this.showCustomInstallPrompt();
      
      if (userChoice === 'install') {
        // Visa native prompt
        this.deferredPrompt.prompt();
        
        // Vänta på användarens val
        const { outcome } = await this.deferredPrompt.userChoice;
        
        debug('📱 Install prompt result:', outcome);
        
        if (outcome === 'accepted') {
          this.trackInstallation();
        }
      }

      // Nollställ deferred prompt
      this.deferredPrompt = null;

    } catch (error) {
      logError('Failed to show install prompt:', error);
    }
  }

  /**
   * Visa custom install prompt
   */
  async showCustomInstallPrompt() {
    return new Promise((resolve) => {
      // Skapa custom modal
      const modal = document.createElement('div');
      modal.className = 'pwa-install-modal';
      modal.innerHTML = `
        <div class="pwa-install-overlay">
          <div class="pwa-install-dialog">
            <div class="pwa-install-header">
              <h3>📱 Installera BokaRent</h3>
              <button class="pwa-install-close">&times;</button>
            </div>
            <div class="pwa-install-content">
              <div class="pwa-install-icon">
                <img src="/logo192.png" alt="BokaRent" width="64" height="64">
              </div>
              <p>Installera BokaRent som en app för:</p>
              <ul>
                <li>✓ Snabbare åtkomst</li>
                <li>✓ Offline-funktionalitet</li>
                <li>✓ Push-notifikationer</li>
                <li>✓ Bättre prestanda</li>
              </ul>
            </div>
            <div class="pwa-install-actions">
              <button class="pwa-install-cancel">Inte nu</button>
              <button class="pwa-install-confirm">Installera</button>
            </div>
          </div>
        </div>
      `;

      // Lägg till styling
      const style = document.createElement('style');
      style.textContent = `
        .pwa-install-modal {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 10000;
        }
        .pwa-install-overlay {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }
        .pwa-install-dialog {
          background: white;
          border-radius: 12px;
          max-width: 400px;
          width: 100%;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
        }
        .pwa-install-header {
          display: flex;
          justify-content: between;
          align-items: center;
          padding: 20px 20px 0;
        }
        .pwa-install-header h3 {
          margin: 0;
          font-size: 18px;
          color: #1976d2;
        }
        .pwa-install-close {
          background: none;
          border: none;
          font-size: 24px;
          cursor: pointer;
          color: #666;
        }
        .pwa-install-content {
          padding: 20px;
          text-align: center;
        }
        .pwa-install-icon {
          margin-bottom: 16px;
        }
        .pwa-install-content p {
          margin: 0 0 16px;
          color: #333;
        }
        .pwa-install-content ul {
          text-align: left;
          margin: 0;
          padding-left: 0;
          list-style: none;
        }
        .pwa-install-content li {
          padding: 4px 0;
          color: #555;
        }
        .pwa-install-actions {
          display: flex;
          gap: 12px;
          padding: 0 20px 20px;
        }
        .pwa-install-actions button {
          flex: 1;
          padding: 12px;
          border: none;
          border-radius: 6px;
          font-size: 14px;
          cursor: pointer;
          transition: background-color 0.2s;
        }
        .pwa-install-cancel {
          background: #f5f5f5;
          color: #666;
        }
        .pwa-install-cancel:hover {
          background: #e0e0e0;
        }
        .pwa-install-confirm {
          background: #1976d2;
          color: white;
        }
        .pwa-install-confirm:hover {
          background: #1565c0;
        }
      `;

      document.head.appendChild(style);
      document.body.appendChild(modal);

      // Event handlers
      const cleanup = () => {
        document.body.removeChild(modal);
        document.head.removeChild(style);
      };

      modal.querySelector('.pwa-install-close').onclick = () => {
        cleanup();
        resolve('dismiss');
      };

      modal.querySelector('.pwa-install-cancel').onclick = () => {
        cleanup();
        resolve('dismiss');
      };

      modal.querySelector('.pwa-install-confirm').onclick = () => {
        cleanup();
        resolve('install');
      };

      // Stäng vid klick utanför
      modal.querySelector('.pwa-install-overlay').onclick = (e) => {
        if (e.target === e.currentTarget) {
          cleanup();
          resolve('dismiss');
        }
      };
    });
  }

  /**
   * Konfigurera update detection
   */
  setupUpdateDetection() {
    // Kontrollera för uppdateringar varje timme
    setInterval(() => {
      this.checkForUpdates();
    }, PWA_CONFIG.UPDATE_CHECK_INTERVAL);

    // Kontrollera vid page load
    window.addEventListener('load', () => {
      setTimeout(() => {
        this.checkForUpdates();
      }, 10000); // Vänta 10 sekunder efter load
    });
  }

  /**
   * Kontrollera för app-uppdateringar
   */
  async checkForUpdates() {
    if (!this.serviceWorker) return;

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        registration.update();
      }
    } catch (error) {
      debug('Update check failed:', error);
    }
  }

  /**
   * Notifiera om tillgänglig uppdatering
   */
  notifyUpdateAvailable() {
    // Skapa update notification
    const notification = document.createElement('div');
    notification.className = 'pwa-update-notification';
    notification.innerHTML = `
      <div class="pwa-update-content">
        <span>🔄 En ny version av BokaRent är tillgänglig!</span>
        <button class="pwa-update-button">Uppdatera nu</button>
        <button class="pwa-update-dismiss">&times;</button>
      </div>
    `;

    // Styling
    const style = document.createElement('style');
    style.textContent = `
      .pwa-update-notification {
        position: fixed;
        top: 20px;
        right: 20px;
        background: #1976d2;
        color: white;
        padding: 16px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
        z-index: 9999;
        max-width: 350px;
      }
      .pwa-update-content {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .pwa-update-button {
        background: white;
        color: #1976d2;
        border: none;
        padding: 8px 16px;
        border-radius: 4px;
        cursor: pointer;
        font-weight: bold;
      }
      .pwa-update-dismiss {
        background: none;
        border: none;
        color: white;
        font-size: 18px;
        cursor: pointer;
      }
    `;

    document.head.appendChild(style);
    document.body.appendChild(notification);

    // Event handlers
    notification.querySelector('.pwa-update-button').onclick = () => {
      this.applyUpdate();
      document.body.removeChild(notification);
      document.head.removeChild(style);
    };

    notification.querySelector('.pwa-update-dismiss').onclick = () => {
      document.body.removeChild(notification);
      document.head.removeChild(style);
    };

    // Auto-hide efter 10 sekunder
    setTimeout(() => {
      if (document.body.contains(notification)) {
        document.body.removeChild(notification);
        document.head.removeChild(style);
      }
    }, 10000);
  }

  /**
   * Applicera uppdatering
   */
  async applyUpdate() {
    if (!this.serviceWorker) return;

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && registration.waiting) {
        // Skicka meddelande till service worker att skippa waiting
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        
        // Ladda om sidan efter kort delay
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      }
    } catch (error) {
      logError('Failed to apply update:', error);
    }
  }

  /**
   * Konfigurera background sync
   */
  setupBackgroundSync() {
    // Lyssna på online/offline events
    window.addEventListener('online', () => {
      debug('📱 Back online - processing offline actions');
      this.processOfflineActions();
    });

    window.addEventListener('offline', () => {
      debug('📱 Gone offline - queuing actions');
    });
  }

  /**
   * Lägg till offline action
   */
  addOfflineAction(action) {
    this.offlineActions.push({
      ...action,
      timestamp: Date.now(),
      id: Date.now() + Math.random()
    });

    // Spara till localStorage
    localStorage.setItem(
      PWA_CONFIG.STORAGE_KEYS.OFFLINE_ACTIONS,
      JSON.stringify(this.offlineActions)
    );

    debug('📱 Offline action queued:', action);
  }

  /**
   * Processa offline actions när online
   */
  async processOfflineActions() {
    if (this.offlineActions.length === 0) return;

    debug('📱 Processing', this.offlineActions.length, 'offline actions');

    const processed = [];
    const failed = [];

    for (const action of this.offlineActions) {
      try {
        await this.executeOfflineAction(action);
        processed.push(action.id);
      } catch (error) {
        logError('Failed to process offline action:', error);
        failed.push(action.id);
      }
    }

    // Ta bort processade actions
    this.offlineActions = this.offlineActions.filter(
      action => !processed.includes(action.id)
    );

    // Spara uppdaterad lista
    localStorage.setItem(
      PWA_CONFIG.STORAGE_KEYS.OFFLINE_ACTIONS,
      JSON.stringify(this.offlineActions)
    );

    debug('📱 Processed offline actions:', {
      processed: processed.length,
      failed: failed.length,
      remaining: this.offlineActions.length
    });
  }

  /**
   * Exekvera offline action
   */
  async executeOfflineAction(action) {
    switch (action.type) {
      case 'booking':
        return await this.processOfflineBooking(action.data);
      case 'payment':
        return await this.processOfflinePayment(action.data);
      case 'message':
        return await this.processOfflineMessage(action.data);
      default:
        throw new Error(`Unknown offline action type: ${action.type}`);
    }
  }

  /**
   * Ladda offline actions från storage
   */
  loadOfflineActions() {
    try {
      const stored = localStorage.getItem(PWA_CONFIG.STORAGE_KEYS.OFFLINE_ACTIONS);
      if (stored) {
        this.offlineActions = JSON.parse(stored);
        debug('📱 Loaded', this.offlineActions.length, 'offline actions');
      }
    } catch (error) {
      warn('Failed to load offline actions:', error);
      this.offlineActions = [];
    }
  }

  /**
   * Spåra app usage
   */
  trackAppUsage() {
    const startTime = Date.now();
    
    // Spåra session tid
    window.addEventListener('beforeunload', () => {
      const sessionTime = Date.now() - startTime;
      const totalTime = parseInt(localStorage.getItem(PWA_CONFIG.STORAGE_KEYS.APP_USAGE_TIME) || '0');
      localStorage.setItem(PWA_CONFIG.STORAGE_KEYS.APP_USAGE_TIME, (totalTime + sessionTime).toString());
    });

    // Spåra visibility changes
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        debug('📱 App became visible');
      } else {
        debug('📱 App became hidden');
      }
    });
  }

  /**
   * Spåra installation
   */
  trackInstallation() {
    try {
      // Skicka analytics event
      if (window.gtag) {
        window.gtag('event', 'pwa_install', {
          event_category: 'PWA',
          event_label: 'App Installed'
        });
      }

      debug('📱 Installation tracked');
    } catch (error) {
      debug('Failed to track installation:', error);
    }
  }

  /**
   * Force install prompt (för testing)
   */
  async forceInstallPrompt() {
    if (this.isInstalled) {
      debug('📱 App already installed');
      return;
    }

    if (this.deferredPrompt) {
      await this.showInstallPrompt();
    } else {
      debug('📱 Install prompt not available');
    }
  }

  /**
   * Check PWA status
   */
  getStatus() {
    return {
      isSupported: this.isPWASupported(),
      isInstalled: this.isInstalled,
      isStandalone: this.isStandalone,
      hasServiceWorker: !!this.serviceWorker,
      updateAvailable: this.updateAvailable,
      canInstall: !!this.deferredPrompt,
      offlineActionsCount: this.offlineActions.length
    };
  }

  /**
   * Cleanup
   */
  cleanup() {
    // Ta bort event listeners etc.
    this.initialized = false;
    debug('📱 PWA Manager cleaned up');
  }
}

// Singleton instance
export const pwaManager = new PWAManager();

// Export för enkel användning
export const initializePWA = () => pwaManager.initialize();
export const showInstallPrompt = () => pwaManager.forceInstallPrompt();
export const addOfflineAction = (action) => pwaManager.addOfflineAction(action);
export const getPWAStatus = () => pwaManager.getStatus();

export default pwaManager; 