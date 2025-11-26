// ==============================================
// 🚀 ENHANCED APPLIKATIONSKONSTANTER - BokaRent v2.0
// ==============================================

// ✅ NYTT: Enhanced environment detection
const ENVIRONMENT = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  IS_DEVELOPMENT: process.env.NODE_ENV === 'development',
  IS_PRODUCTION: process.env.NODE_ENV === 'production',
  IS_TEST: process.env.NODE_ENV === 'test',
  BUILD_VERSION: process.env.REACT_APP_VERSION || '1.0.0',
  BUILD_TIME: process.env.REACT_APP_BUILD_TIME || new Date().toISOString(),
  COMMIT_HASH: process.env.REACT_APP_COMMIT_HASH || 'unknown'
};

// ✅ FIX: Lägg till FEATURE_FLAGS som saknades
const FEATURE_FLAGS = {
  UI: {
    DARK_MODE: { enabled: true, rollout: 100 },
    NEW_DESIGN: { enabled: ENVIRONMENT.IS_DEVELOPMENT, rollout: 25 },
    ANIMATIONS: { enabled: true, rollout: 100 },
    PWA: { enabled: true, rollout: 100 }
  },
  
  FEATURES: {
    BOOKING_SYSTEM: { enabled: true, rollout: 100 },
    PAYMENT_INTEGRATION: { enabled: true, rollout: 100 },
    REVIEWS: { enabled: true, rollout: 100 },
    NOTIFICATIONS: { enabled: true, rollout: 80 },
    GEOLOCATION: { enabled: true, rollout: 90 },
    CHAT_SUPPORT: { enabled: false, rollout: 0 },
    VIDEO_CALLS: { enabled: false, rollout: 0 },
    SUBSCRIPTION_MODEL: { enabled: false, rollout: 0 }
  },
  
  PAYMENT: {
    STRIPE: { enabled: true, rollout: 100 },
    SWISH: { enabled: true, rollout: 70 },
    KLARNA: { enabled: false, rollout: 0 },
    PAYPAL: { enabled: false, rollout: 0 }
  },
  
  ANALYTICS: {
    GOOGLE_ANALYTICS: { enabled: ENVIRONMENT.IS_PRODUCTION, rollout: 100 },
    FIREBASE_ANALYTICS: { enabled: ENVIRONMENT.IS_PRODUCTION, rollout: 100 },
    HOTJAR: { enabled: false, rollout: 0 },
    MIXPANEL: { enabled: false, rollout: 0 }
  },
  
  PERFORMANCE: {
    LAZY_LOADING: { enabled: true, rollout: 100 },
    IMAGE_OPTIMIZATION: { enabled: true, rollout: 100 },
    CODE_SPLITTING: { enabled: true, rollout: 100 },
    SERVICE_WORKER: { enabled: ENVIRONMENT.IS_PRODUCTION, rollout: 100 }
  }
};

// 💳 FÖRBÄTTRAT: Enhanced Stripe konfiguration
const STRIPE_CONFIG = {
  PUBLISHABLE_KEY: process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY,
  WEBHOOK_SECRET: process.env.REACT_APP_STRIPE_WEBHOOK_SECRET,
  SUPPORTED_CURRENCIES: ['SEK','EUR','USD'],
  DEFAULT_CURRENCY: 'SEK',
  PAYMENT_METHODS: ['card','swish','bank_transfer'],
  FEATURES: {
    AUTOMATIC_TAX: true,
    SAVED_PAYMENT_METHODS: true,
    SUBSCRIPTIONS: false,
    MARKETPLACE: false
  }
};

// 🔐 FÖRBÄTTRAT: Enhanced Firebase konfiguration
const FIREBASE_CONFIG = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
  measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID || '',
  databaseURL: process.env.REACT_APP_FIREBASE_DATABASE_URL || '',
  
  FEATURES: {
    AUTH: true,
    FIRESTORE: true,
    STORAGE: true,
    ANALYTICS: ENVIRONMENT.IS_PRODUCTION,
    PERFORMANCE: ENVIRONMENT.IS_PRODUCTION,
    REMOTE_CONFIG: true,
    MESSAGING: false,
    FUNCTIONS: true
  },
  
  COLLECTIONS: {
    USERS: 'users',
    COMPANIES: 'companies',
    SERVICES: 'services',
    BOOKINGS: 'bookings',
    REVIEWS: 'reviews',
    CATEGORIES: 'categories',
    NOTIFICATIONS: 'notifications',
    ANALYTICS: 'analytics',
    AUDIT_LOGS: 'audit_logs'
  }
};

// 👥 FÖRBÄTTRAT: Enhanced användarroller med hierarki
const USER_ROLES = {
  KUND: 'kund',
  FORETAG: 'foretag',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
  MODERATOR: 'moderator',
  
  HIERARCHY: {
    super_admin: 1000,
    admin: 500,
    moderator: 100,
    foretag: 50,
    kund: 10,
    guest: 0
  },
  
  PERMISSIONS: {
    kund: ['read', 'book', 'review', 'profile_edit'],
    foretag: ['read', 'book', 'review', 'profile_edit', 'company_manage', 'service_manage'],
    moderator: ['read', 'book', 'review', 'profile_edit', 'moderate_content'],
    admin: ['read', 'book', 'review', 'profile_edit', 'company_manage', 'service_manage', 'moderate_content', 'user_manage', 'system_config'],
    super_admin: ['*']
  },
  
  LABELS: {
    kund: 'Kund',
    foretag: 'Företag',
    moderator: 'Moderator',
    admin: 'Admin',
    super_admin: 'Super Admin'
  }
};

// ✅ NYTT: Validation utilities
const validation = {
  email: (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
  phone: (phone) => /^(\+46|0)[1-9][0-9]{7,8}$/.test(phone),
  orgNumber: (orgNumber) => /^\d{6}-\d{4}$/.test(orgNumber),
  postalCode: (postalCode) => /^\d{3}\s?\d{2}$/.test(postalCode),
  url: (url) => /^https?:\/\/(www\.)?[a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([a-zA-Z0-9()@:%_+.~#?&//=]*)$/.test(url),
  
  passwordStrength: (password) => {
    let score = 0;
    const checks = {
      length: password.length >= 8,
      lowercase: /[a-z]/.test(password),
      uppercase: /[A-Z]/.test(password),
      numbers: /\d/.test(password),
      symbols: /[^A-Za-z0-9]/.test(password)
    };
    
    Object.values(checks).forEach(check => {
      if (check) score++;
    });
    
    return {
      score,
      strength: score < 2 ? 'weak' : score < 4 ? 'medium' : 'strong',
      checks
    };
  }
};

// ✅ FIX: Feature flags utility (nu med FEATURE_FLAGS definierat)
const featureFlag = {
  isEnabled: (category, feature) => {
    const flag = FEATURE_FLAGS[category]?.[feature];
    return flag?.enabled === true;
  },
  
  getRollout: (category, feature) => {
    const flag = FEATURE_FLAGS[category]?.[feature];
    return flag?.rollout || 0;
  },
  
  getAllEnabled: () => {
    const enabled = {};
    Object.entries(FEATURE_FLAGS).forEach(([category, features]) => {
      enabled[category] = {};
      Object.entries(features).forEach(([feature, config]) => {
        enabled[category][feature] = config.enabled;
      });
    });
    return enabled;
  }
};

// ✅ FIX: Komplett export med FEATURE_FLAGS
export {
  ENVIRONMENT,
  FEATURE_FLAGS,
  STRIPE_CONFIG,
  FIREBASE_CONFIG,
  USER_ROLES,
  validation,
  featureFlag
};
