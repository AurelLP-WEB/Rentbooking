// 📋 GDPR UTILITIES
// Hjälpfunktioner för GDPR-compliance, dataexport och användarrättigheter

import { db, auth } from '../firebase';
import { 
  collection, 
  doc, 
  getDocs, 
  query, 
  where, 
  deleteDoc, 
  updateDoc,
  getDoc,
  writeBatch
} from 'firebase/firestore';

// GDPR konstanter
export const GDPR_CONSTANTS = {
  DATA_RETENTION: {
    USER_DATA: 3 * 365 * 24 * 60 * 60 * 1000, // 3 år
    BOOKING_DATA: 3 * 365 * 24 * 60 * 60 * 1000, // 3 år
    PAYMENT_DATA: 7 * 365 * 24 * 60 * 60 * 1000, // 7 år
    LOG_DATA: 365 * 24 * 60 * 60 * 1000, // 1 år
    MARKETING_DATA: 2 * 365 * 24 * 60 * 60 * 1000 // 2 år
  },
  
  COLLECTIONS: {
    USERS: 'users',
    BOOKINGS: 'bookings',
    REVIEWS: 'reviews',
    NOTIFICATIONS: 'notifications',
    AUDIT_LOGS: 'audit_logs',
    GDPR_REQUESTS: 'gdpr_requests'
  },

  REQUEST_TYPES: {
    DATA_EXPORT: 'data_export',
    DATA_DELETION: 'data_deletion',
    DATA_RECTIFICATION: 'data_rectification',
    DATA_PORTABILITY: 'data_portability',
    PROCESSING_RESTRICTION: 'processing_restriction'
  }
};

/**
 * Exportera all användardata för GDPR-compliance
 * @param {string} userId - Användar-ID
 * @returns {Object} Komplett dataexport
 */
export const exportUserData = async (userId) => {
  try {
    if (!userId) {
      throw new Error('Användar-ID krävs för dataexport');
    }

    const exportData = {
      exportDate: new Date().toISOString(),
      userId,
      data: {}
    };

    // Hämta användardata
    const userDoc = await getDoc(doc(db, GDPR_CONSTANTS.COLLECTIONS.USERS, userId));
    if (userDoc.exists()) {
      exportData.data.profile = {
        ...userDoc.data(),
        // Ta bort känsliga fält
        password: '[REDACTED]',
        internalNotes: '[REDACTED]'
      };
    }

    // Hämta bokningar
    const bookingsQuery = query(
      collection(db, GDPR_CONSTANTS.COLLECTIONS.BOOKINGS),
      where('userId', '==', userId)
    );
    const bookingsSnapshot = await getDocs(bookingsQuery);
    exportData.data.bookings = bookingsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Hämta recensioner
    const reviewsQuery = query(
      collection(db, GDPR_CONSTANTS.COLLECTIONS.REVIEWS),
      where('userId', '==', userId)
    );
    const reviewsSnapshot = await getDocs(reviewsQuery);
    exportData.data.reviews = reviewsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Hämta notifikationer
    const notificationsQuery = query(
      collection(db, GDPR_CONSTANTS.COLLECTIONS.NOTIFICATIONS),
      where('userId', '==', userId)
    );
    const notificationsSnapshot = await getDocs(notificationsQuery);
    exportData.data.notifications = notificationsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    // Lägg till metadata
    exportData.metadata = {
      totalRecords: {
        bookings: exportData.data.bookings.length,
        reviews: exportData.data.reviews.length,
        notifications: exportData.data.notifications.length
      },
      exportFormat: 'JSON',
      dataController: 'BokaRent AB',
      retentionPeriods: GDPR_CONSTANTS.DATA_RETENTION,
      userRights: [
        'Rätt till rättelse',
        'Rätt till radering',
        'Rätt till begränsning',
        'Rätt till dataportabilitet',
        'Rätt att invända'
      ]
    };

    // Logga export-begäran
    await logGDPRRequest(userId, GDPR_CONSTANTS.REQUEST_TYPES.DATA_EXPORT, {
      recordsExported: exportData.metadata.totalRecords,
      status: 'completed'
    });

    return exportData;

  } catch (error) {
    console.error('Error exporting user data:', error);
    throw error;
  }
};

/**
 * Radera användardata enligt GDPR "rätten att bli glömd"
 * @param {string} userId - Användar-ID
 * @param {Object} options - Raderingsalternativ
 * @returns {Object} Raderingsresultat
 */
export const deleteUserData = async (userId, options = {}) => {
  try {
    if (!userId) {
      throw new Error('Användar-ID krävs för radering');
    }

    const {
      keepBookingHistory = false, // För bokföringslagen
      keepPaymentHistory = true,  // För skatteregler (måste behållas 7 år)
      anonymizeData = true
    } = options;

    const deletionResult = {
      deletedCollections: [],
      anonymizedRecords: [],
      retainedRecords: [],
      errors: []
    };

    const batch = writeBatch(db);

    // 1. Radera/anonymisera användardata
    const userDocRef = doc(db, GDPR_CONSTANTS.COLLECTIONS.USERS, userId);
    if (anonymizeData) {
      batch.update(userDocRef, {
        name: '[ANONYMIZED]',
        email: `deleted-${userId}@anonymized.com`,
        phone: '[ANONYMIZED]',
        address: '[ANONYMIZED]',
        profileImage: null,
        gdprDeleted: true,
        deletedAt: new Date().toISOString(),
        retentionReason: keepPaymentHistory ? 'Legal requirement - payment records' : null
      });
      deletionResult.anonymizedRecords.push('users');
    } else {
      batch.delete(userDocRef);
      deletionResult.deletedCollections.push('users');
    }

    // 2. Hantera bokningar
    const bookingsQuery = query(
      collection(db, GDPR_CONSTANTS.COLLECTIONS.BOOKINGS),
      where('userId', '==', userId)
    );
    const bookingsSnapshot = await getDocs(bookingsQuery);
    
    if (keepBookingHistory) {
      // Anonymisera bokningar istället för att radera
      for (const booking of bookingsSnapshot.docs) {
        batch.update(booking.ref, {
          customerName: '[ANONYMIZED]',
          customerEmail: `deleted-${userId}@anonymized.com`,
          customerPhone: '[ANONYMIZED]',
          gdprAnonymized: true,
          anonymizedAt: new Date().toISOString()
        });
      }
      deletionResult.anonymizedRecords.push(`bookings (${bookingsSnapshot.docs.length})`);
    } else {
      // Radera bokningar
      for (const booking of bookingsSnapshot.docs) {
        batch.delete(booking.ref);
      }
      deletionResult.deletedCollections.push(`bookings (${bookingsSnapshot.docs.length})`);
    }

    // 3. Radera recensioner
    const reviewsQuery = query(
      collection(db, GDPR_CONSTANTS.COLLECTIONS.REVIEWS),
      where('userId', '==', userId)
    );
    const reviewsSnapshot = await getDocs(reviewsQuery);
    for (const review of reviewsSnapshot.docs) {
      if (anonymizeData) {
        batch.update(review.ref, {
          authorName: '[ANONYMIZED]',
          gdprAnonymized: true,
          anonymizedAt: new Date().toISOString()
        });
      } else {
        batch.delete(review.ref);
      }
    }
    
    if (anonymizeData) {
      deletionResult.anonymizedRecords.push(`reviews (${reviewsSnapshot.docs.length})`);
    } else {
      deletionResult.deletedCollections.push(`reviews (${reviewsSnapshot.docs.length})`);
    }

    // 4. Radera notifikationer
    const notificationsQuery = query(
      collection(db, GDPR_CONSTANTS.COLLECTIONS.NOTIFICATIONS),
      where('userId', '==', userId)
    );
    const notificationsSnapshot = await getDocs(notificationsQuery);
    for (const notification of notificationsSnapshot.docs) {
      batch.delete(notification.ref);
    }
    deletionResult.deletedCollections.push(`notifications (${notificationsSnapshot.docs.length})`);

    // 5. Utför batch-operationen
    await batch.commit();

    // 6. Radera från Firebase Auth (om fullständig radering)
    if (!anonymizeData && auth.currentUser?.uid === userId) {
      await auth.currentUser.delete();
      deletionResult.deletedCollections.push('firebase_auth');
    }

    // 7. Logga raderingsbegäran
    await logGDPRRequest(userId, GDPR_CONSTANTS.REQUEST_TYPES.DATA_DELETION, {
      deletionType: anonymizeData ? 'anonymization' : 'full_deletion',
      result: deletionResult,
      status: 'completed'
    });

    return deletionResult;

  } catch (error) {
    console.error('Error deleting user data:', error);
    
    // Logga misslyckad radering
    await logGDPRRequest(userId, GDPR_CONSTANTS.REQUEST_TYPES.DATA_DELETION, {
      status: 'failed',
      error: error.message
    });
    
    throw error;
  }
};

/**
 * Uppdatera användardata (rätt till rättelse)
 * @param {string} userId - Användar-ID
 * @param {Object} updates - Uppdateringar att göra
 * @returns {Object} Uppdateringsresultat
 */
export const rectifyUserData = async (userId, updates) => {
  try {
    if (!userId || !updates) {
      throw new Error('Användar-ID och uppdateringar krävs');
    }

    // Validera och sanitera uppdateringar
    const sanitizedUpdates = sanitizeUserUpdates(updates);
    
    // Lägg till metadata
    const finalUpdates = {
      ...sanitizedUpdates,
      lastUpdated: new Date().toISOString(),
      gdprRectified: true,
      rectificationDate: new Date().toISOString()
    };

    // Uppdatera användardata
    const userDocRef = doc(db, GDPR_CONSTANTS.COLLECTIONS.USERS, userId);
    await updateDoc(userDocRef, finalUpdates);

    // Logga rättelse
    await logGDPRRequest(userId, GDPR_CONSTANTS.REQUEST_TYPES.DATA_RECTIFICATION, {
      updatedFields: Object.keys(sanitizedUpdates),
      status: 'completed'
    });

    return {
      success: true,
      updatedFields: Object.keys(sanitizedUpdates),
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('Error rectifying user data:', error);
    throw error;
  }
};

/**
 * Begränsa behandling av användardata
 * @param {string} userId - Användar-ID
 * @param {string} reason - Anledning till begränsning
 * @returns {Object} Begränsningsresultat
 */
export const restrictProcessing = async (userId, reason) => {
  try {
    if (!userId) {
      throw new Error('Användar-ID krävs');
    }

    const restrictionData = {
      processingRestricted: true,
      restrictionReason: reason,
      restrictedAt: new Date().toISOString(),
      restrictedBy: userId
    };

    // Uppdatera användardata med begränsning
    const userDocRef = doc(db, GDPR_CONSTANTS.COLLECTIONS.USERS, userId);
    await updateDoc(userDocRef, restrictionData);

    // Logga begränsning
    await logGDPRRequest(userId, GDPR_CONSTANTS.REQUEST_TYPES.PROCESSING_RESTRICTION, {
      reason,
      status: 'active'
    });

    return {
      success: true,
      restricted: true,
      reason,
      timestamp: new Date().toISOString()
    };

  } catch (error) {
    console.error('Error restricting processing:', error);
    throw error;
  }
};

/**
 * Logga GDPR-begäranden för auditspår
 * @param {string} userId - Användar-ID
 * @param {string} requestType - Typ av begäran
 * @param {Object} details - Detaljer om begäran
 */
const logGDPRRequest = async (userId, requestType, details) => {
  try {
    const requestDoc = {
      userId,
      requestType,
      details,
      timestamp: new Date().toISOString(),
      ipAddress: '[LOGGED_SEPARATELY]', // Loggas separat för säkerhet
      userAgent: navigator.userAgent
    };

    await doc(collection(db, GDPR_CONSTANTS.COLLECTIONS.GDPR_REQUESTS)).set(requestDoc);

  } catch (error) {
    console.warn('Could not log GDPR request:', error);
    // Fortsätt även om loggning misslyckas
  }
};

/**
 * Sanitera användaruppdateringar
 * @param {Object} updates - Rå uppdateringar
 * @returns {Object} Saniterade uppdateringar
 */
const sanitizeUserUpdates = (updates) => {
  const allowedFields = [
    'name', 'email', 'phone', 'address', 'city', 'postalCode',
    'profileImage', 'preferences', 'notifications'
  ];
  
  const sanitized = {};
  
  for (const [key, value] of Object.entries(updates)) {
    if (allowedFields.includes(key) && value !== undefined && value !== null) {
      // Grundläggande sanitering
      if (typeof value === 'string') {
        sanitized[key] = value.trim();
      } else {
        sanitized[key] = value;
      }
    }
  }
  
  return sanitized;
};

/**
 * Kontrollera datalagringsgränser och rensa gammal data
 * @returns {Object} Rensningsresultat
 */
export const cleanupExpiredData = async () => {
  try {
    const cutoffDates = {
      logs: new Date(Date.now() - GDPR_CONSTANTS.DATA_RETENTION.LOG_DATA),
      marketing: new Date(Date.now() - GDPR_CONSTANTS.DATA_RETENTION.MARKETING_DATA)
    };

    const cleanupResult = {
      deletedLogs: 0,
      deletedMarketingData: 0,
      errors: []
    };

    // Rensa gamla loggar
    const oldLogsQuery = query(
      collection(db, GDPR_CONSTANTS.COLLECTIONS.AUDIT_LOGS),
      where('timestamp', '<', cutoffDates.logs.toISOString())
    );
    const oldLogsSnapshot = await getDocs(oldLogsQuery);
    
    const batch = writeBatch(db);
    oldLogsSnapshot.docs.forEach(doc => {
      batch.delete(doc.ref);
    });
    
    if (oldLogsSnapshot.docs.length > 0) {
      await batch.commit();
      cleanupResult.deletedLogs = oldLogsSnapshot.docs.length;
    }

    return cleanupResult;

  } catch (error) {
    console.error('Error cleaning up expired data:', error);
    throw error;
  }
};

/**
 * Generera GDPR-kompatibel dataportabilitetsformat
 * @param {Object} userData - Användardata
 * @returns {string} CSV-formaterad data
 */
export const generatePortableData = (userData) => {
  try {
    // Konvertera till CSV för portabilitet
    const csvData = [];
    
    // Header
    csvData.push(['Data Type', 'Field', 'Value', 'Created Date', 'Last Modified']);
    
    // Lägg till profildata
    if (userData.data.profile) {
      Object.entries(userData.data.profile).forEach(([key, value]) => {
        csvData.push([
          'Profile',
          key,
          typeof value === 'object' ? JSON.stringify(value) : value,
          userData.data.profile.createdAt || '',
          userData.data.profile.lastUpdated || ''
        ]);
      });
    }
    
    // Lägg till bokningsdata
    userData.data.bookings?.forEach((booking, index) => {
      Object.entries(booking).forEach(([key, value]) => {
        csvData.push([
          `Booking_${index + 1}`,
          key,
          typeof value === 'object' ? JSON.stringify(value) : value,
          booking.createdAt || '',
          booking.lastUpdated || ''
        ]);
      });
    });
    
    // Konvertera till CSV-sträng
    return csvData.map(row => 
      row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(',')
    ).join('\n');
    
  } catch (error) {
    console.error('Error generating portable data:', error);
    throw error;
  }
};

// Exportera alla funktioner som default
export default {
  exportUserData,
  deleteUserData,
  rectifyUserData,
  restrictProcessing,
  cleanupExpiredData,
  generatePortableData,
  GDPR_CONSTANTS
}; 