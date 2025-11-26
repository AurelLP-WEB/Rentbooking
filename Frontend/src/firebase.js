// src/firebase.js
import { initializeApp, getApps } from 'firebase/app';
import { 
  getFirestore, 
  enableIndexedDbPersistence, 
  connectFirestoreEmulator,
  clearIndexedDbPersistence,
  waitForPendingWrites,
  enableNetwork,
  disableNetwork,
  terminate,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  endBefore,
  startAt,
  endAt,
  onSnapshot,
  runTransaction,
  writeBatch,
  arrayUnion,
  arrayRemove,
  increment,
  deleteField,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore';
import { 
  getAuth, 
  connectAuthEmulator,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile,
  updatePassword,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
  sendEmailVerification,
  reload
} from 'firebase/auth';
import { 
  getStorage, 
  connectStorageEmulator,
  ref,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  listAll,
  getMetadata,
  updateMetadata
} from 'firebase/storage';
import { 
  getAnalytics, 
  isSupported,
  logEvent,
  setUserProperties,
  setUserId
} from 'firebase/analytics';
import { 
  getPerformance,
  trace
} from 'firebase/performance';
import { 
  getFunctions, 
  connectFunctionsEmulator,
  httpsCallable
} from 'firebase/functions';

// Importera från constants för konsistens
import { FIREBASE_CONFIG, ENVIRONMENT } from './constants';

// ✅ ENHANCED: Firebase status tracking
class FirebaseStatusManager {
  constructor() {
    this.status = {
      initialized: false,
      connected: false,
      offline: false,
      emulators: false,
      persistence: false,
      error: null,
      lastCheck: null
    };
    this.listeners = new Set();
  }

  updateStatus(updates) {
    this.status = { ...this.status, ...updates, lastCheck: Date.now() };
    this.notifyListeners();
  }

  addListener(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notifyListeners() {
    this.listeners.forEach(callback => {
      try {
        callback(this.status);
      } catch (error) {
        console.warn('Firebase status listener error:', error);
      }
    });
  }

  getStatus() {
    return { ...this.status };
  }
}

const statusManager = new FirebaseStatusManager();

// ✅ ENHANCED: Firebase-konfigurationsvalidering
const validateFirebaseConfig = () => {
  const required = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
  const optional = ['measurementId', 'databaseURL'];
  
  const missing = required.filter(key => !FIREBASE_CONFIG[key]);
  const missingOptional = optional.filter(key => !FIREBASE_CONFIG[key]);
  
  if (missing.length > 0) {
    const error = new Error(`Firebase-konfiguration ofullständig. Saknar: ${missing.join(', ')}`);
    statusManager.updateStatus({ error: error.message });
    throw error;
  }

  // Tysta varningar för optional configs som vi inte använder i utveckling
  if (missingOptional.length > 0 && ENVIRONMENT.IS_PRODUCTION) {
    console.warn('⚠️ Valfria Firebase-konfigurationer saknas:', missingOptional);
  }

  // Validate config format
  const invalidConfigs = [];
  if (FIREBASE_CONFIG.apiKey && !FIREBASE_CONFIG.apiKey.startsWith('AIza')) {
    invalidConfigs.push('apiKey format invalid');
  }
  if (FIREBASE_CONFIG.projectId && !/^[a-z][a-z0-9-]*[a-z0-9]$/.test(FIREBASE_CONFIG.projectId)) {
    invalidConfigs.push('projectId format invalid');
  }

  if (invalidConfigs.length > 0) {
    console.warn('⚠️ Möjliga Firebase-konfigurationsproblem:', invalidConfigs);
  }

  console.log('✅ Firebase-konfiguration validerad');
};

// Validera konfiguration innan initialisering
try {
  validateFirebaseConfig();
} catch (error) {
  console.error('❌ Firebase konfigurationsfel:', error);
  throw error;
}

// ✅ ENHANCED: App initialization med error handling
let app;
try {
  app = !getApps().length ? initializeApp(FIREBASE_CONFIG) : getApps()[0];
  statusManager.updateStatus({ initialized: true });
  console.log('🔥 Firebase app initialiserad:', app.name);
} catch (error) {
  console.error('❌ Firebase app initialization failed:', error);
  statusManager.updateStatus({ 
    initialized: false, 
    error: `App initialization: ${error.message}` 
  });
  throw error;
}

// ✅ ENHANCED: Service initialization med felhantering
const initializeServices = () => {
  const services = {};
  const errors = [];

  // Initialize Auth
  try {
    services.auth = getAuth(app);
    console.log('✅ Firebase Auth initialiserad');
  } catch (error) {
    console.error('❌ Firebase Auth initialization failed:', error);
    errors.push(`Auth: ${error.message}`);
  }

  // Initialize Firestore
  try {
    services.db = getFirestore(app);
    console.log('✅ Firestore initialiserad');
  } catch (error) {
    console.error('❌ Firestore initialization failed:', error);
    errors.push(`Firestore: ${error.message}`);
  }

  // Initialize Storage
  try {
    services.storage = getStorage(app);
    console.log('✅ Firebase Storage initialiserad');
  } catch (error) {
    console.error('❌ Firebase Storage initialization failed:', error);
    errors.push(`Storage: ${error.message}`);
  }

  // Initialize Functions
  try {
    services.functions = getFunctions(app);
    console.log('✅ Firebase Functions initialiserad');
  } catch (error) {
    console.warn('⚠️ Firebase Functions initialization failed:', error);
    // Functions är inte kritisk, så vi fortsätter
  }

  // Initialize Performance (production only)
  if (ENVIRONMENT.IS_PRODUCTION) {
    try {
      services.performance = getPerformance(app);
      console.log('✅ Firebase Performance initialiserad');
    } catch (error) {
      console.warn('⚠️ Firebase Performance initialization failed:', error);
    }
  }

  // Update status med eventuella fel
  if (errors.length > 0) {
    statusManager.updateStatus({ error: errors.join('; ') });
  }

  return services;
};

const services = initializeServices();

// ✅ ENHANCED: Exportera Firebase-tjänster med null-check
export const auth = services.auth || null;
export const db = services.db || null;
export const storage = services.storage || null;
export const functions = services.functions || null;
export const performance = services.performance || null;

// ✅ ENHANCED: Analytics med säkerhetskontroller
let analytics = null;
const initializeAnalytics = async () => {
  if (ENVIRONMENT.IS_DEVELOPMENT) {
    console.log('🔧 Analytics disabled in development');
    return;
  }

  try {
    const supported = await isSupported();
    if (supported && FIREBASE_CONFIG.measurementId) {
      analytics = getAnalytics(app);
      console.log('✅ Firebase Analytics initialiserad');
      
      // Set default analytics properties
      if (analytics) {
        setUserProperties(analytics, {
          app_version: process.env.REACT_APP_VERSION || '1.0.0',
          environment: ENVIRONMENT.NODE_ENV
        });
      }
    } else {
      console.warn('⚠️ Analytics not supported or measurement ID missing');
    }
  } catch (error) {
    console.warn('⚠️ Analytics kunde inte initialiseras:', error);
  }
};

// Initialize analytics
initializeAnalytics();

export { analytics };

// ✅ ENHANCED: Emulator connection med bättre error handling
const connectEmulators = () => {
  if (!ENVIRONMENT.IS_DEVELOPMENT || window.FIREBASE_EMULATORS_CONNECTED) {
    return;
  }

  const emulatorConfig = {
    firestore: { host: 'localhost', port: 8080 },
    auth: { url: 'http://localhost:9099' },
    storage: { host: 'localhost', port: 9199 },
    functions: { host: 'localhost', port: 5001 }
  };

  const connectedEmulators = [];
  const failedEmulators = [];

  // Firestore Emulator
  if (db) {
    try {
      // connectFirestoreEmulator(db, emulatorConfig.firestore.host, emulatorConfig.firestore.port);
      // connectedEmulators.push('Firestore');
    } catch (error) {
      failedEmulators.push({ service: 'Firestore', error: error.message });
    }
  }

  // Auth Emulator
  if (auth) {
    try {
      // connectAuthEmulator(auth, emulatorConfig.auth.url, { disableWarnings: false });
      // connectedEmulators.push('Auth');
    } catch (error) {
      failedEmulators.push({ service: 'Auth', error: error.message });
    }
  }

  // // Storage Emulator
  // if (storage && ENVIRONMENT.IS_DEVELOPMENT) {
  //   try {
  //     connectStorageEmulator(storage, emulatorConfig.storage.host, emulatorConfig.storage.port);
  //     connectedEmulators.push('Storage');
  //   } catch (error) {
  //     failedEmulators.push({ service: 'Storage', error: error.message });
  //   }
  // }

  // Functions Emulator
  if (functions) {
    try {
      connectFunctionsEmulator(functions, emulatorConfig.functions.host, emulatorConfig.functions.port);
      connectedEmulators.push('Functions');
    } catch (error) {
      failedEmulators.push({ service: 'Functions', error: error.message });
    }
  }

  if (connectedEmulators.length > 0) {
    console.log('🔧 Firebase Emulatorer anslutna:', connectedEmulators.join(', '));
    statusManager.updateStatus({ emulators: true });
    window.FIREBASE_EMULATORS_CONNECTED = true;
  }

  if (failedEmulators.length > 0) {
    console.warn('⚠️ Kunde inte ansluta emulatorer:', failedEmulators);
  }
};

// Connect emulators
connectEmulators();

// ✅ ENHANCED: Offline persistence med multi-tab support och robust felhantering
const enableOfflinePersistence = async (retries = 3) => {
  if (!db || typeof window === 'undefined') {
    return;
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      // ✅ FIX: Lägg till synchronizeTabs för multi-tab support
      await enableIndexedDbPersistence(db, {
        synchronizeTabs: true,
        forceOwnership: attempt === retries
      });
      
      console.log('✅ Offline persistence aktiverad med multi-tab support');
      statusManager.updateStatus({ persistence: true });
      return;
      
    } catch (err) {
      const isLastAttempt = attempt === retries;
      
      switch (err.code) {
        case 'failed-precondition':
          // Detta borde inte hända med synchronizeTabs: true, men vi hanterar det ändå
          if (isLastAttempt) {
            console.warn('⚠️ Offline persistence: Flera flikar öppna men synchronizeTabs misslyckades');
            // Fallback: Fortsätt utan persistence istället för att krascha
            statusManager.updateStatus({ persistence: false });
            return;
          }
          break;
          
        case 'unimplemented':
          console.warn('⚠️ Din browser stödjer inte offline persistence');
          statusManager.updateStatus({ persistence: false });
          return;
          
        default:
          if (isLastAttempt) {
            console.warn('⚠️ Kunde inte aktivera offline persistence:', err.message);
            // ✅ FIX: Logga varning istället för att låta appen krascha
            statusManager.updateStatus({ 
              persistence: false, 
              error: `Persistence: ${err.message}` 
            });
            return;
          }
      }
      
      if (!isLastAttempt) {
        console.log(`🔄 Försöker igen att aktivera persistence (${attempt}/${retries})...`);
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }
  }
  
  // Om alla försök misslyckades, fortsätt utan persistence
  console.warn('⚠️ Alla försök att aktivera offline persistence misslyckades - fortsätter utan persistence');
  statusManager.updateStatus({ persistence: false });
};

// ✅ ENHANCED: Auth persistence configuration
const configureAuthPersistence = async () => {
  if (!auth) return;

  try {
    const persistenceType = ENVIRONMENT.IS_DEVELOPMENT 
      ? browserSessionPersistence 
      : browserLocalPersistence;
      
    await setPersistence(auth, persistenceType);
    console.log('✅ Auth persistence konfigurerad:', persistenceType.type);
  } catch (error) {
    console.warn('⚠️ Kunde inte konfigurera auth persistence:', error);
  }
};

// Initialize persistence
if (!ENVIRONMENT.IS_DEVELOPMENT) {
  enableOfflinePersistence();
}
configureAuthPersistence();

// ✅ ENHANCED: Connection monitoring
const monitorConnection = () => {
  if (!db) return () => {};

  let isOnline = true;
  
  const handleOnline = () => {
    if (!isOnline) {
      console.log('🌐 Anslutning återställd');
      enableNetwork(db);
      statusManager.updateStatus({ connected: true, offline: false });
      isOnline = true;
    }
  };

  const handleOffline = () => {
    if (isOnline) {
      console.log('📡 Anslutning förlorad - arbetar offline');
      statusManager.updateStatus({ connected: false, offline: true });
      isOnline = false;
    }
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
};

const stopConnectionMonitoring = monitorConnection();

// ✅ ENHANCED: Firebase connection check
export const checkFirebaseConnection = async (timeout = 5000) => {
  if (!db) return false;

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Connection check timeout')), timeout);
  });

  try {
    const testPromise = getDoc(doc(db, '_connection_test', 'test'));
    await Promise.race([testPromise, timeoutPromise]);
    statusManager.updateStatus({ connected: true });
    return true;
  } catch (error) {
    console.warn('Firebase connection check failed:', error.message);
    statusManager.updateStatus({ connected: false });
    return false;
  }
};

// ✅ ENHANCED: Firebase status utility
export const getFirebaseStatus = () => {
  const status = statusManager.getStatus();
  
  return {
    appName: app?.name || 'unknown',
    projectId: FIREBASE_CONFIG.projectId,
    authDomain: FIREBASE_CONFIG.authDomain,
    ...status,
    environment: ENVIRONMENT.NODE_ENV,
    isDevelopment: ENVIRONMENT.IS_DEVELOPMENT,
    isProduction: ENVIRONMENT.IS_PRODUCTION,
    services: {
      auth: Boolean(auth),
      firestore: Boolean(db),
      storage: Boolean(storage),
      functions: Boolean(functions),
      analytics: Boolean(analytics),
      performance: Boolean(performance)
    },
    emulators: ENVIRONMENT.IS_DEVELOPMENT ? {
      firestore: 'localhost:8080',
      auth: 'localhost:9099',
      storage: 'localhost:9199',
      functions: 'localhost:5001'
    } : null,
    version: process.env.REACT_APP_VERSION || '1.0.0',
    buildTime: process.env.REACT_APP_BUILD_TIME || 'unknown'
  };
};

// ✅ ENHANCED: Health check
export const performHealthCheck = async () => {
  const startTime = Date.now();
  const results = {
    timestamp: new Date().toISOString(),
    overall: 'unknown',
    services: {},
    performance: {
      checkDuration: 0
    }
  };

  // Test Firestore
  try {
    const connectionStart = Date.now();
    await checkFirebaseConnection(3000);
    results.services.firestore = {
      status: 'healthy',
      latency: Date.now() - connectionStart
    };
  } catch (error) {
    results.services.firestore = {
      status: 'unhealthy',
      error: error.message
    };
  }

  // Test Auth
  try {
    results.services.auth = {
      status: auth ? 'healthy' : 'unavailable',
      user: auth?.currentUser ? 'authenticated' : 'anonymous'
    };
  } catch (error) {
    results.services.auth = {
      status: 'unhealthy',
      error: error.message
    };
  }

  // Test Storage
  try {
    results.services.storage = {
      status: storage ? 'healthy' : 'unavailable'
    };
  } catch (error) {
    results.services.storage = {
      status: 'unhealthy',
      error: error.message
    };
  }

  // Calculate overall health
  const healthyServices = Object.values(results.services).filter(s => s.status === 'healthy').length;
  const totalServices = Object.keys(results.services).length;
  
  if (healthyServices === totalServices) {
    results.overall = 'healthy';
  } else if (healthyServices > 0) {
    results.overall = 'degraded';
  } else {
    results.overall = 'unhealthy';
  }

  results.performance.checkDuration = Date.now() - startTime;
  
  return results;
};

// ✅ ENHANCED: Cleanup function
export const cleanupFirebase = async () => {
  console.log('🧹 Cleaning up Firebase connections...');
  
  try {
    if (stopConnectionMonitoring) {
      stopConnectionMonitoring();
    }

    if (db) {
      await waitForPendingWrites(db);
      console.log('✅ Pending writes completed');
      await terminate(db);
      console.log('✅ Firestore terminated');
    }

    statusManager.updateStatus({ 
      initialized: false, 
      connected: false 
    });

  } catch (error) {
    console.error('❌ Error during Firebase cleanup:', error);
  }
};

// ✅ ENHANCED: Status subscription
export const subscribeToFirebaseStatus = (callback) => {
  return statusManager.addListener(callback);
};

export const getCurrentFirebaseStatus = () => {
  return statusManager.getStatus();
};

// ✅ ENHANCED: Analytics utilities
export const analyticsUtils = {
  logEvent: (eventName, parameters = {}) => {
    if (analytics) {
      logEvent(analytics, eventName, parameters);
    }
  },
  
  setUserId: (userId) => {
    if (analytics) {
      setUserId(analytics, userId);
    }
  },
  
  setUserProperties: (properties) => {
    if (analytics) {
      setUserProperties(analytics, properties);
    }
  },

  logPageView: (pageName, additionalParams = {}) => {
    if (analytics) {
      logEvent(analytics, 'page_view', {
        page_title: pageName,
        page_location: window.location.href,
        page_path: window.location.pathname,
        ...additionalParams
      });
    }
  }
};

// ✅ ENHANCED: Performance utilities
export const performanceUtils = {
  startTrace: (traceName) => {
    if (performance) {
      return trace(performance, traceName);
    }
    return null;
  },
  
  measureAsync: async (traceName, asyncFunction) => {
    const traceInstance = performanceUtils.startTrace(traceName);
    try {
      const result = await asyncFunction();
      return result;
    } finally {
      if (traceInstance) {
        traceInstance.stop();
      }
    }
  }
};

// Export all Firestore functions
export {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  endBefore,
  startAt,
  endAt,
  onSnapshot,
  runTransaction,
  writeBatch,
  arrayUnion,
  arrayRemove,
  increment,
  deleteField,
  serverTimestamp,
  Timestamp
};

// Export all Auth functions
export {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile,
  updatePassword,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
  sendEmailVerification,
  reload
};

// Export all Storage functions
export {
  ref,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  listAll,
  getMetadata,
  updateMetadata
};

// Export Functions utilities
export {
  httpsCallable
};

// ✅ ENHANCED: Graceful cleanup on unload
const handleBeforeUnload = () => {
  cleanupFirebase().catch(error => {
    console.warn('Cleanup error on unload:', error);
  });
};

if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
  window.addEventListener('beforeunload', handleBeforeUnload);
}

// Default export
export default app;

// ✅ ENHANCED: Development debugging
if (ENVIRONMENT.IS_DEVELOPMENT) {
  const debugInfo = getFirebaseStatus();
  console.log('🔥 Firebase initialiserad:', debugInfo);
  
  window.firebase = {
    app,
    auth,
    db,
    storage,
    functions,
    analytics,
    performance,
    status: statusManager,
    utils: {
      checkConnection: checkFirebaseConnection,
      getStatus: getFirebaseStatus,
      healthCheck: performHealthCheck,
      cleanup: cleanupFirebase,
      analytics: analyticsUtils,
      performance: performanceUtils
    }
  };

  window.firebaseDevUtils = {
    clearPersistence: () => db ? clearIndexedDbPersistence(db) : Promise.resolve(),
    goOffline: () => db ? disableNetwork(db) : Promise.resolve(),
    goOnline: () => db ? enableNetwork(db) : Promise.resolve(),
    getEmulatorStatus: () => window.FIREBASE_EMULATORS_CONNECTED || false
  };
}
