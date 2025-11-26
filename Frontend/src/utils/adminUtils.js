// ==============================================
// 🛠️ ADMIN UTILITIES - BokaRent v2.0
// ==============================================

import { 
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
  onSnapshot,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { db } from '../firebase';

// ✅ Admin Collection Management
export const adminCollections = {
  // Huvudadmin collection
  ADMIN: 'admin',
  
  // Subcollections
  SYSTEM: 'system',
  USERS: 'users',
  LOGS: 'logs',
  CONFIG: 'config',
  AUDIT: 'audit',
  ADMINS: 'admins',
  
  // System collections
  SYSTEM_CONFIG: 'system',
  CATEGORIES: 'kategorier',
  COMPANIES: 'foretagsProfil',
  SERVICES: 'foretagTjanster',
  BOOKINGS: 'bookings',
  REVIEWS: 'recensioner',
  USERS_MAIN: 'users',
  AVAILABILITY: 'ledigaTider'
};

// ✅ Admin Status Checker
export const checkAdminStatus = async (userId) => {
  try {
    const userDoc = await getDoc(doc(db, adminCollections.USERS_MAIN, userId));
    if (!userDoc.exists()) return { isAdmin: false, role: null };
    
    const userData = userDoc.data();
    const isAdmin = userData.roll === 'admin' || userData.roll === 'super_admin';
    
    return {
      isAdmin,
      role: userData.roll,
      permissions: userData.permissions || [],
      verified: userData.verified || false,
      active: userData.aktiv || true
    };
  } catch (error) {
    console.error('Admin status check failed:', error);
    return { isAdmin: false, role: null, error: error.message };
  }
};

// ✅ System Configuration Management
export const getSystemConfig = async () => {
  try {
    const configDoc = await getDoc(doc(db, adminCollections.ADMIN, adminCollections.SYSTEM));
    if (!configDoc.exists()) {
      console.warn('System config not found, creating default...');
      return await createDefaultSystemConfig();
    }
    return configDoc.data();
  } catch (error) {
    console.error('Failed to get system config:', error);
    throw error;
  }
};

export const updateSystemConfig = async (updates) => {
  try {
    const configRef = doc(db, adminCollections.ADMIN, adminCollections.SYSTEM);
    await updateDoc(configRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to update system config:', error);
    throw error;
  }
};

// ✅ Create Default System Config
export const createDefaultSystemConfig = async () => {
  const defaultConfig = {
    version: '2.0.0',
    lastSeed: serverTimestamp(),
    environment: process.env.NODE_ENV || 'development',
    features: {
      bookingSystem: true,
      paymentIntegration: true,
      reviews: true,
      notifications: true,
      geolocation: true,
      chatSupport: false,
      videoCalls: false,
      subscriptionModel: false
    },
    maintenance: {
      mode: false,
      message: '',
      scheduledAt: null
    },
    analytics: {
      enabled: true,
      trackingId: process.env.REACT_APP_GA_TRACKING_ID || '',
      events: ['page_view', 'booking_created', 'payment_completed', 'review_submitted']
    },
    security: {
      maxLoginAttempts: 5,
      sessionTimeout: 3600,
      requireEmailVerification: false, // Kunder behöver inte e-postverifiering
      requirePhoneVerification: false
    },
    limits: {
      maxBookingsPerUser: 10,
      maxReviewsPerService: 1,
      maxImagesPerService: 5,
      maxFileSize: 5242880 // 5MB
    }
  };

  try {
    await setDoc(doc(db, adminCollections.ADMIN, adminCollections.SYSTEM), defaultConfig);
    return defaultConfig;
  } catch (error) {
    console.error('Failed to create default system config:', error);
    throw error;
  }
};

// ✅ Admin User Management
export const getAdminUsers = async () => {
  try {
    const q = query(
      collection(db, adminCollections.USERS_MAIN),
      where('roll', 'in', ['admin', 'super_admin']),
      orderBy('createdAt', 'desc')
    );
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error('Failed to get admin users:', error);
    throw error;
  }
};

export const createAdminUser = async (adminData) => {
  try {
    const adminUser = {
      ...adminData,
      roll: 'admin',
      verified: true,
      aktiv: true,
      permissions: adminData.permissions || ['user_manage', 'company_manage', 'system_config'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, adminCollections.USERS_MAIN), adminUser);
    return { id: docRef.id, ...adminUser };
  } catch (error) {
    console.error('Failed to create admin user:', error);
    throw error;
  }
};

export const updateAdminUser = async (userId, updates) => {
  try {
    const userRef = doc(db, adminCollections.USERS_MAIN, userId);
    await updateDoc(userRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
    return { success: true };
  } catch (error) {
    console.error('Failed to update admin user:', error);
    throw error;
  }
};

// ✅ Audit Logging
export const logAdminAction = async (action, details = {}) => {
  try {
    // Försök hämta IP-adress och user agent från browser
    const getClientInfo = () => {
      try {
        return {
          userAgent: navigator.userAgent || 'unknown',
          platform: navigator.platform || 'unknown',
          language: navigator.language || 'unknown',
          timestamp: new Date().toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown'
        };
      } catch {
        return {
          userAgent: 'unknown',
          platform: 'unknown', 
          language: 'unknown',
          timestamp: new Date().toISOString(),
          timezone: 'unknown'
        };
      }
    };

    const clientInfo = getClientInfo();
    
    const logEntry = {
      action,
      timestamp: serverTimestamp(),
      details,
      userAgent: details.userAgent || clientInfo.userAgent,
      platform: clientInfo.platform,
      language: clientInfo.language,
      timezone: clientInfo.timezone,
      sessionId: details.sessionId || Date.now().toString(),
      userId: details.userId || 'system',
      severity: details.severity || 'info' // info, warning, error, critical
    };

    await addDoc(
      collection(db, adminCollections.ADMIN, 'logs'),
      logEntry
    );
    
    return { success: true };
  } catch (error) {
    console.error('Failed to log admin action:', error);
    // Don't throw error for logging failures
    return { success: false, error: error.message };
  }
};

// ✅ Collection Statistics
export const getCollectionStats = async () => {
  try {
    const stats = {};
    const collections = [
      adminCollections.CATEGORIES,
      adminCollections.COMPANIES,
      adminCollections.SERVICES,
      adminCollections.BOOKINGS,
      adminCollections.REVIEWS,
      adminCollections.USERS_MAIN
    ];

    // ✅ OPTIMERING: Hämta alla collection stats parallellt istället för sekventiellt
    const statsPromises = collections.map(async (collectionName) => {
      try {
        const snapshot = await getDocs(collection(db, collectionName));
        return { collectionName, size: snapshot.size };
      } catch (error) {
        console.warn(`Failed to get stats for ${collectionName}:`, error);
        return { collectionName, size: 0 };
      }
    });

    const results = await Promise.allSettled(statsPromises);
    
    results.forEach((result) => {
      if (result.status === 'fulfilled') {
        const { collectionName, size } = result.value;
        stats[collectionName] = size;
      } else {
        console.error('Collection stats failed:', result.reason);
      }
    });

    return stats;
  } catch (error) {
    console.error('Failed to get collection stats:', error);
    throw error;
  }
};

// ✅ Bulk Operations
export const bulkUpdateCollection = async (collectionName, updates, filter = {}) => {
  try {
    const batch = writeBatch(db);
    let q = collection(db, collectionName);
    
    // Apply filters if provided
    if (filter.where) {
      q = query(q, where(filter.where.field, filter.where.operator, filter.where.value));
    }
    if (filter.orderBy) {
      q = query(q, orderBy(filter.orderBy.field, filter.orderBy.direction || 'asc'));
    }
    if (filter.limit) {
      q = query(q, limit(filter.limit));
    }

    const snapshot = await getDocs(q);
    let updatedCount = 0;

    snapshot.docs.forEach(doc => {
      batch.update(doc.ref, {
        ...updates,
        updatedAt: serverTimestamp()
      });
      updatedCount++;
    });

    await batch.commit();
    return { success: true, updatedCount };
  } catch (error) {
    console.error('Bulk update failed:', error);
    throw error;
  }
};

// ✅ Real-time Collection Monitoring
export const monitorCollection = (collectionName, callback, filter = {}) => {
  try {
    let q = collection(db, collectionName);
    
    // Apply filters if provided
    if (filter.where) {
      q = query(q, where(filter.where.field, filter.where.operator, filter.where.value));
    }
    if (filter.orderBy) {
      q = query(q, orderBy(filter.orderBy.field, filter.orderBy.direction || 'asc'));
    }
    if (filter.limit) {
      q = query(q, limit(filter.limit));
    }

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      callback(data);
    }, (error) => {
      console.error(`Collection monitoring error for ${collectionName}:`, error);
      callback([], error);
    });
  } catch (error) {
    console.error('Failed to start collection monitoring:', error);
    throw error;
  }
};

// ✅ Maintenance Mode Management
export const setMaintenanceMode = async (enabled, message = '') => {
  try {
    await updateSystemConfig({
      maintenance: {
        mode: enabled,
        message,
        scheduledAt: enabled ? serverTimestamp() : null
      }
    });

    // Log the action
    await logAdminAction('maintenance_mode_toggle', {
      enabled,
      message,
      timestamp: new Date().toISOString()
    });

    return { success: true };
  } catch (error) {
    console.error('Failed to set maintenance mode:', error);
    throw error;
  }
};

// ✅ Feature Flag Management
export const updateFeatureFlags = async (featureUpdates) => {
  try {
    const currentConfig = await getSystemConfig();
    const updatedFeatures = {
      ...currentConfig.features,
      ...featureUpdates
    };

    await updateSystemConfig({ features: updatedFeatures });

    // Log the action
    await logAdminAction('feature_flags_updated', {
      updates: featureUpdates,
      timestamp: new Date().toISOString()
    });

    return { success: true };
  } catch (error) {
    console.error('Failed to update feature flags:', error);
    throw error;
  }
};

// ✅ Health Check
export const performAdminHealthCheck = async () => {
  const startTime = Date.now();
  const results = {
    timestamp: new Date().toISOString(),
    overall: 'unknown',
    services: {},
    performance: {
      checkDuration: 0
    }
  };

  try {
    // Test Firestore connection
    const connectionStart = Date.now();
    await getSystemConfig();
    results.services.firestore = {
      status: 'healthy',
      latency: Date.now() - connectionStart
    };

    // Test admin collections
    const collectionsStart = Date.now();
    const stats = await getCollectionStats();
    results.services.collections = {
      status: 'healthy',
      latency: Date.now() - collectionsStart,
      stats
    };

    results.overall = 'healthy';
    results.performance.checkDuration = Date.now() - startTime;

    return results;
  } catch (error) {
    results.overall = 'unhealthy';
    results.error = error.message;
    results.performance.checkDuration = Date.now() - startTime;
    return results;
  }
};

// ✅ Export all utilities
export default {
  adminCollections,
  checkAdminStatus,
  getSystemConfig,
  updateSystemConfig,
  createDefaultSystemConfig,
  getAdminUsers,
  createAdminUser,
  updateAdminUser,
  logAdminAction,
  getCollectionStats,
  bulkUpdateCollection,
  monitorCollection,
  setMaintenanceMode,
  updateFeatureFlags,
  performAdminHealthCheck
}; 