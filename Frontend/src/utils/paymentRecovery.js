// 💳 PAYMENT RECOVERY MANAGER
// Robust system för att hantera misslyckade betalningar och recovery

import { debug, warn, error as logError } from './logger';
import { auth, db } from '../firebase';
import { doc, setDoc, getDoc, updateDoc, deleteDoc, collection, addDoc, serverTimestamp, query, where, orderBy, limit, getDocs } from 'firebase/firestore';

// Konfiguration för payment recovery
const RECOVERY_CONFIG = {
  STORAGE_KEY: 'failed_payments',
  MAX_RETRY_ATTEMPTS: 5,
  RETRY_DELAYS: [1000, 2000, 5000, 10000, 30000], // Exponential backoff
  AUTO_RETRY_WINDOW: 5 * 60 * 1000, // 5 minuter
  RECOVERY_EXPIRY: 24 * 60 * 60 * 1000, // 24 timmar
  RECOVERY_CODES: {
    NETWORK_ERROR: 'network_error',
    CARD_DECLINED: 'card_declined', 
    INSUFFICIENT_FUNDS: 'insufficient_funds',
    EXPIRED_CARD: 'expired_card',
    PROCESSING_ERROR: 'processing_error',
    AUTHENTICATION_ERROR: 'authentication_error',
    RATE_LIMIT: 'rate_limit',
    SERVER_ERROR: 'server_error'
  }
};

// Payment Recovery States
const RECOVERY_STATES = {
  PENDING: 'pending',
  RETRYING: 'retrying', 
  RECOVERABLE: 'recoverable',
  FAILED: 'failed',
  EXPIRED: 'expired',
  RECOVERED: 'recovered'
};

/**
 * Payment Recovery Manager Class
 * Hanterar misslyckade betalningar och recovery-logik
 */
class PaymentRecoveryManager {
  constructor() {
    this.pendingRecoveries = new Map();
    this.retryTimers = new Map();
    this.initialized = false;
  }

  /**
   * Initialisera recovery manager
   */
  async initialize() {
    if (this.initialized) return;

    try {
      // Ladda pending recoveries från localStorage
      await this.loadPendingRecoveries();
      
      // Rensa gamla expired recoveries
      await this.cleanupExpiredRecoveries();
      
      this.initialized = true;
      debug('💳 Payment Recovery Manager initialized');
    } catch (error) {
      logError('Failed to initialize Payment Recovery Manager:', error);
    }
  }

  /**
   * Registrera en misslyckad betalning för recovery
   */
  async registerFailedPayment(paymentData, error) {
    try {
      const recoveryId = `recovery_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const errorCode = this.categorizeError(error);
      
      const recoveryData = {
        id: recoveryId,
        userId: auth.currentUser?.uid,
        paymentData: {
          amount: paymentData.amount,
          bookingId: paymentData.bookingId,
          items: paymentData.items,
          currency: paymentData.currency || 'SEK',
          paymentMethod: paymentData.paymentMethod,
          metadata: paymentData.metadata
        },
        error: {
          code: errorCode,
          message: error.message,
          originalError: error.originalError || error
        },
        recoveryState: RECOVERY_STATES.PENDING,
        attemptCount: 0,
        createdAt: Date.now(),
        lastAttemptAt: null,
        expiresAt: Date.now() + RECOVERY_CONFIG.RECOVERY_EXPIRY,
        isRecoverable: this.isErrorRecoverable(errorCode),
        autoRetryEnabled: this.shouldAutoRetry(errorCode),
        userNotified: false
      };

      // Spara i localStorage för offline access
      await this.saveRecoveryToStorage(recoveryData);
      
      // Spara i Firestore för sync across devices
      if (auth.currentUser) {
        await this.saveRecoveryToFirestore(recoveryData);
      }

      this.pendingRecoveries.set(recoveryId, recoveryData);

      // Starta auto-retry om det är lämpligt
      if (recoveryData.autoRetryEnabled) {
        this.scheduleAutoRetry(recoveryId);
      }

      debug('💳 Failed payment registered for recovery:', { 
        recoveryId, 
        errorCode, 
        isRecoverable: recoveryData.isRecoverable 
      });

      return recoveryId;
    } catch (error) {
      logError('Failed to register failed payment:', error);
      throw error;
    }
  }

  /**
   * Försök återställa en misslyckad betalning
   */
  async attemptRecovery(recoveryId, paymentProcessor, forceRetry = false) {
    const recovery = this.pendingRecoveries.get(recoveryId);
    if (!recovery) {
      throw new Error('Recovery not found');
    }

    if (recovery.recoveryState === RECOVERY_STATES.RECOVERED) {
      throw new Error('Payment already recovered');
    }

    if (recovery.expiresAt < Date.now()) {
      recovery.recoveryState = RECOVERY_STATES.EXPIRED;
      await this.updateRecovery(recoveryId, recovery);
      throw new Error('Recovery has expired');
    }

    if (!forceRetry && recovery.attemptCount >= RECOVERY_CONFIG.MAX_RETRY_ATTEMPTS) {
      recovery.recoveryState = RECOVERY_STATES.FAILED;
      await this.updateRecovery(recoveryId, recovery);
      throw new Error('Maximum retry attempts reached');
    }

    try {
      recovery.recoveryState = RECOVERY_STATES.RETRYING;
      recovery.attemptCount++;
      recovery.lastAttemptAt = Date.now();
      
      await this.updateRecovery(recoveryId, recovery);

      debug(`💳 Attempting payment recovery (attempt ${recovery.attemptCount}):`, recoveryId);

      // Försök genomföra betalningen igen
      const result = await paymentProcessor(recovery.paymentData);

      // Betalning lyckades - markera som recovered
      recovery.recoveryState = RECOVERY_STATES.RECOVERED;
      recovery.recoveredAt = Date.now();
      recovery.recoveryResult = result;

      await this.updateRecovery(recoveryId, recovery);
      
      // Ta bort från pending recoveries
      this.pendingRecoveries.delete(recoveryId);
      this.clearRetryTimer(recoveryId);

      debug('✅ Payment recovery successful:', recoveryId);
      return { success: true, result };

    } catch (error) {
      logError(`❌ Payment recovery attempt ${recovery.attemptCount} failed:`, error);
      
      const newErrorCode = this.categorizeError(error);
      recovery.error = {
        code: newErrorCode,
        message: error.message,
        originalError: error
      };

      // Uppdatera recovery state baserat på error
      if (!this.isErrorRecoverable(newErrorCode)) {
        recovery.recoveryState = RECOVERY_STATES.FAILED;
        recovery.isRecoverable = false;
      } else if (recovery.attemptCount >= RECOVERY_CONFIG.MAX_RETRY_ATTEMPTS) {
        recovery.recoveryState = RECOVERY_STATES.FAILED;
      } else {
        recovery.recoveryState = RECOVERY_STATES.RECOVERABLE;
        
        // Schemalägg nästa retry om auto-retry är aktiverat
        if (recovery.autoRetryEnabled && this.shouldAutoRetry(newErrorCode)) {
          this.scheduleAutoRetry(recoveryId);
        }
      }

      await this.updateRecovery(recoveryId, recovery);
      return { success: false, error, recovery };
    }
  }

  /**
   * Hämta alla pending recoveries för användaren
   */
  getPendingRecoveries() {
    return Array.from(this.pendingRecoveries.values())
      .filter(recovery => 
        recovery.recoveryState !== RECOVERY_STATES.RECOVERED &&
        recovery.recoveryState !== RECOVERY_STATES.EXPIRED &&
        recovery.expiresAt > Date.now()
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  /**
   * Hämta recoverable payments (de som användaren kan försöka igen manuellt)
   */
  getRecoverablePayments() {
    return this.getPendingRecoveries()
      .filter(recovery => 
        recovery.isRecoverable && 
        recovery.recoveryState !== RECOVERY_STATES.RETRYING
      );
  }

  /**
   * Kategorisera fel för att bestämma recovery-strategi
   */
  categorizeError(error) {
    const errorMessage = error.message?.toLowerCase() || '';
    const errorCode = error.code?.toLowerCase() || '';

    // Network-relaterade fel
    if (errorMessage.includes('network') || 
        errorMessage.includes('timeout') ||
        errorMessage.includes('connection') ||
        error.name === 'TypeError') {
      return RECOVERY_CONFIG.RECOVERY_CODES.NETWORK_ERROR;
    }

    // Stripe-specifika felkoder
    switch (errorCode) {
      case 'card_declined':
        return RECOVERY_CONFIG.RECOVERY_CODES.CARD_DECLINED;
      case 'insufficient_funds':
        return RECOVERY_CONFIG.RECOVERY_CODES.INSUFFICIENT_FUNDS;
      case 'expired_card':
        return RECOVERY_CONFIG.RECOVERY_CODES.EXPIRED_CARD;
      case 'processing_error':
        return RECOVERY_CONFIG.RECOVERY_CODES.PROCESSING_ERROR;
      case 'authentication_required':
        return RECOVERY_CONFIG.RECOVERY_CODES.AUTHENTICATION_ERROR;
      case 'rate_limit_error':
        return RECOVERY_CONFIG.RECOVERY_CODES.RATE_LIMIT;
    }

    // Server fel
    if (error.status >= 500) {
      return RECOVERY_CONFIG.RECOVERY_CODES.SERVER_ERROR;
    }

    return RECOVERY_CONFIG.RECOVERY_CODES.PROCESSING_ERROR;
  }

  /**
   * Bestäm om ett fel är recoverable
   */
  isErrorRecoverable(errorCode) {
    const recoverableCodes = [
      RECOVERY_CONFIG.RECOVERY_CODES.NETWORK_ERROR,
      RECOVERY_CONFIG.RECOVERY_CODES.PROCESSING_ERROR,
      RECOVERY_CONFIG.RECOVERY_CODES.SERVER_ERROR,
      RECOVERY_CONFIG.RECOVERY_CODES.RATE_LIMIT,
      RECOVERY_CONFIG.RECOVERY_CODES.AUTHENTICATION_ERROR
    ];

    return recoverableCodes.includes(errorCode);
  }

  /**
   * Bestäm om auto-retry ska användas
   */
  shouldAutoRetry(errorCode) {
    const autoRetryCodes = [
      RECOVERY_CONFIG.RECOVERY_CODES.NETWORK_ERROR,
      RECOVERY_CONFIG.RECOVERY_CODES.SERVER_ERROR,
      RECOVERY_CONFIG.RECOVERY_CODES.RATE_LIMIT
    ];

    return autoRetryCodes.includes(errorCode);
  }

  /**
   * Schemalägg automatisk retry
   */
  scheduleAutoRetry(recoveryId) {
    const recovery = this.pendingRecoveries.get(recoveryId);
    if (!recovery || recovery.attemptCount >= RECOVERY_CONFIG.MAX_RETRY_ATTEMPTS) {
      return;
    }

    // Beräkna delay baserat på attempt count
    const delayIndex = Math.min(recovery.attemptCount - 1, RECOVERY_CONFIG.RETRY_DELAYS.length - 1);
    const delay = RECOVERY_CONFIG.RETRY_DELAYS[delayIndex];

    debug(`⏰ Scheduling auto-retry for ${recoveryId} in ${delay}ms (attempt ${recovery.attemptCount + 1})`);

    const timerId = setTimeout(async () => {
      try {
        const currentRecovery = this.pendingRecoveries.get(recoveryId);
        if (currentRecovery && currentRecovery.autoRetryEnabled) {
          // Auto-retry med en enkel processor som bara returnerar error
          // Den faktiska recovery kommer att hanteras av UI-komponenten
          debug(`🔄 Auto-retry triggered for ${recoveryId}`);
          
          // Markera att auto-retry är tillgänglig
          currentRecovery.autoRetryAvailable = true;
          await this.updateRecovery(recoveryId, currentRecovery);
        }
      } catch (error) {
        logError('Auto-retry failed:', error);
      }
    }, delay);

    this.retryTimers.set(recoveryId, timerId);
  }

  /**
   * Rensa retry timer
   */
  clearRetryTimer(recoveryId) {
    const timerId = this.retryTimers.get(recoveryId);
    if (timerId) {
      clearTimeout(timerId);
      this.retryTimers.delete(recoveryId);
    }
  }

  /**
   * Ta bort en recovery
   */
  async removeRecovery(recoveryId) {
    try {
      this.pendingRecoveries.delete(recoveryId);
      this.clearRetryTimer(recoveryId);
      
      // Ta bort från localStorage
      const stored = this.getStoredRecoveries();
      const filtered = stored.filter(r => r.id !== recoveryId);
      localStorage.setItem(RECOVERY_CONFIG.STORAGE_KEY, JSON.stringify(filtered));
      
      // Ta bort från Firestore
      if (auth.currentUser) {
        const recoveryRef = doc(db, 'payment_recoveries', recoveryId);
        await deleteDoc(recoveryRef);
      }
      
      debug('💳 Recovery removed:', recoveryId);
    } catch (error) {
      logError('Failed to remove recovery:', error);
    }
  }

  /**
   * Uppdatera recovery data
   */
  async updateRecovery(recoveryId, recoveryData) {
    try {
      this.pendingRecoveries.set(recoveryId, recoveryData);
      
      // Uppdatera localStorage
      await this.saveRecoveryToStorage(recoveryData);
      
      // Uppdatera Firestore
      if (auth.currentUser) {
        await this.saveRecoveryToFirestore(recoveryData);
      }
    } catch (error) {
      logError('Failed to update recovery:', error);
    }
  }

  /**
   * Spara recovery till localStorage
   */
  async saveRecoveryToStorage(recoveryData) {
    try {
      const stored = this.getStoredRecoveries();
      const filtered = stored.filter(r => r.id !== recoveryData.id);
      filtered.push(recoveryData);
      
      localStorage.setItem(RECOVERY_CONFIG.STORAGE_KEY, JSON.stringify(filtered));
    } catch (error) {
      warn('Failed to save recovery to localStorage:', error);
    }
  }

  /**
   * Spara recovery till Firestore
   */
  async saveRecoveryToFirestore(recoveryData) {
    try {
      const recoveryRef = doc(db, 'payment_recoveries', recoveryData.id);
      await setDoc(recoveryRef, {
        ...recoveryData,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      warn('Failed to save recovery to Firestore:', error);
    }
  }

  /**
   * Ladda recoveries från localStorage
   */
  getStoredRecoveries() {
    try {
      const stored = localStorage.getItem(RECOVERY_CONFIG.STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      warn('Failed to load recoveries from localStorage:', error);
      return [];
    }
  }

  /**
   * Ladda pending recoveries från storage
   */
  async loadPendingRecoveries() {
    try {
      // Ladda från localStorage först
      const localRecoveries = this.getStoredRecoveries();
      
      for (const recovery of localRecoveries) {
        if (recovery.expiresAt > Date.now()) {
          this.pendingRecoveries.set(recovery.id, recovery);
        }
      }

      // Synka med Firestore om användaren är inloggad
      if (auth.currentUser) {
        await this.syncWithFirestore();
      }

      debug(`💳 Loaded ${this.pendingRecoveries.size} pending recoveries`);
    } catch (error) {
      logError('Failed to load pending recoveries:', error);
    }
  }

  /**
   * Synka med Firestore
   */
  async syncWithFirestore() {
    try {
      const q = query(
        collection(db, 'payment_recoveries'),
        where('userId', '==', auth.currentUser.uid),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      
      const snapshot = await getDocs(q);
      
      snapshot.forEach(doc => {
        const recovery = doc.data();
        if (recovery.expiresAt > Date.now()) {
          this.pendingRecoveries.set(recovery.id, recovery);
        }
      });
    } catch (error) {
      warn('Failed to sync with Firestore:', error);
    }
  }

  /**
   * Rensa gamla expired recoveries
   */
  async cleanupExpiredRecoveries() {
    try {
      const now = Date.now();
      const toRemove = [];

      for (const [id, recovery] of this.pendingRecoveries) {
        if (recovery.expiresAt < now) {
          toRemove.push(id);
        }
      }

      for (const id of toRemove) {
        await this.removeRecovery(id);
      }

      debug(`💳 Cleaned up ${toRemove.length} expired recoveries`);
    } catch (error) {
      logError('Failed to cleanup expired recoveries:', error);
    }
  }

  /**
   * Få recovery statistik
   */
  getRecoveryStats() {
    const recoveries = Array.from(this.pendingRecoveries.values());
    
    return {
      total: recoveries.length,
      pending: recoveries.filter(r => r.recoveryState === RECOVERY_STATES.PENDING).length,
      recoverable: recoveries.filter(r => r.isRecoverable).length,
      autoRetryEnabled: recoveries.filter(r => r.autoRetryEnabled).length,
      expired: recoveries.filter(r => r.expiresAt < Date.now()).length
    };
  }

  /**
   * Cleanup vid unmount
   */
  cleanup() {
    // Rensa alla timers
    for (const timerId of this.retryTimers.values()) {
      clearTimeout(timerId);
    }
    this.retryTimers.clear();
    this.pendingRecoveries.clear();
    this.initialized = false;
  }
}

// Singleton instance
export const paymentRecoveryManager = new PaymentRecoveryManager();

// Export för användning i komponenter
export { RECOVERY_STATES, RECOVERY_CONFIG };
export default paymentRecoveryManager; 