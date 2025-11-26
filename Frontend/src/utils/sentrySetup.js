// 🚨 SENTRY ERROR TRACKING SETUP
// Robust felrapportering och monitoring för produktion

import * as Sentry from '@sentry/react';
import { BrowserTracing } from '@sentry/tracing';

// Sentry konfiguration
const SENTRY_CONFIG = {
  DSN: process.env.REACT_APP_SENTRY_DSN,
  ENVIRONMENT: process.env.NODE_ENV || 'development',
  RELEASE: process.env.REACT_APP_VERSION || '1.0.0',
  SAMPLE_RATE: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  TRACES_SAMPLE_RATE: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  
  // Integrationer
  INTEGRATIONS: {
    BROWSER_TRACING: true,
    REPLAY: true,
    PROFILING: true
  },

  // Filtrering
  IGNORE_ERRORS: [
    // Browser-relaterade fel som vi inte kan kontrollera
    'Non-Error promise rejection captured',
    'ResizeObserver loop limit exceeded',
    'ChunkLoadError',
    'Loading chunk',
    'Loading CSS chunk',
    'Script error',
    
    // Network fel
    'NetworkError',
    'Failed to fetch',
    'The request timed out',
    
    // Annonsblockerare
    'blocked:The request to',
    'AdBlocker',
    
    // Browser-extensions
    'top.GLOBALS',
    'originalCreateNotification',
    'canvas.contentDocument',
    'MyApp_RemoveAllHighlights',
    'atomicFindClose',
    
    // Safari-specifika
    'safari-extension',
    'safari-web-extension'
  ],

  // URL patterns att ignorera
  DENY_URLS: [
    // Browser extensions
    /extensions\//i,
    /^chrome:\/\//i,
    /^chrome-extension:\/\//i,
    /^moz-extension:\/\//i,
    /^safari-extension:\/\//i,
    
    // Social media widgets
    /graph\.facebook\.com/i,
    /connect\.facebook\.net/i,
    /platform\.twitter\.com/i,
    
    // Annonser och tracking
    /googleads\./i,
    /doubleclick\./i,
    /googlesyndication\./i
  ]
};

/**
 * Initiera Sentry för error tracking
 */
export const initializeSentry = () => {
  // Kontrollera att DSN finns för produktion
  if (!SENTRY_CONFIG.DSN) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('⚠️ Sentry DSN saknas för produktionsmiljö');
    } else {
      console.log('🔧 Sentry inaktiverat för utvecklingsmiljö');
    }
    return false;
  }

  try {
    Sentry.init({
      dsn: SENTRY_CONFIG.DSN,
      environment: SENTRY_CONFIG.ENVIRONMENT,
      release: SENTRY_CONFIG.RELEASE,
      
      // Sampling för prestanda
      sampleRate: SENTRY_CONFIG.SAMPLE_RATE,
      tracesSampleRate: SENTRY_CONFIG.TRACES_SAMPLE_RATE,
      
      // Integrationer
      integrations: [
        // Browser tracing för prestanda
        new BrowserTracing({
          routingInstrumentation: Sentry.reactRouterV6Instrumentation(
            React.useEffect,
            useLocation,
            useNavigationType,
            createRoutesFromChildren,
            matchRoutes
          )
        }),
        
        // Session replay för debugging
        new Sentry.Replay({
          maskAllText: true,
          blockAllMedia: true,
          sampleRate: 0.1,
          errorSampleRate: 1.0
        })
      ],

      // Felfiltrering
      beforeSend(event, hint) {
        // Filtrera bort kända icke-kritiska fel
        const error = hint.originalException;
        
        if (error && typeof error.message === 'string') {
          const message = error.message;
          
          // Ignorera specifika fel
          if (SENTRY_CONFIG.IGNORE_ERRORS.some(pattern => {
            if (typeof pattern === 'string') {
              return message.includes(pattern);
            }
            return pattern.test(message);
          })) {
            return null;
          }
        }

        // Lägg till extra kontext
        if (event.exception) {
          event.tags = {
            ...event.tags,
            userAgent: navigator.userAgent,
            viewport: `${window.innerWidth}x${window.innerHeight}`,
            online: navigator.onLine
          };
        }

        return event;
      },

      // Transport-filtrering
      allowUrls: [
        // Endast rapportera fel från vår domän
        /https:\/\/bokarent\.se/,
        /https:\/\/.*\.bokarent\.se/,
        /http:\/\/localhost/
      ],

      // Ignorera URL patterns
      denyUrls: SENTRY_CONFIG.DENY_URLS,

      // Privacy inställningar
      sendDefaultPii: false,
      
      // Debug för utveckling
      debug: process.env.NODE_ENV === 'development',
      
      // Initial scope
      initialScope: {
        tags: {
          component: 'BokaRent-Frontend'
        }
      }
    });

    console.log('✅ Sentry initialiserat för felrapportering');
    return true;

  } catch (error) {
    console.error('❌ Sentry initialization misslyckades:', error);
    return false;
  }
};

/**
 * Sätt användarkontext för Sentry
 */
export const setSentryUser = (user) => {
  if (!SENTRY_CONFIG.DSN) return;

  Sentry.setUser({
    id: user.uid,
    email: user.email,
    username: user.displayName || user.name,
    role: user.roll || 'user'
  });
};

/**
 * Rensa användarkontext
 */
export const clearSentryUser = () => {
  if (!SENTRY_CONFIG.DSN) return;
  
  Sentry.setUser(null);
};

/**
 * Sätt extra kontext för debugging
 */
export const setSentryContext = (key, context) => {
  if (!SENTRY_CONFIG.DSN) return;
  
  Sentry.setContext(key, context);
};

/**
 * Lägg till breadcrumb för spårning
 */
export const addSentryBreadcrumb = (message, category = 'default', level = 'info', data = {}) => {
  if (!SENTRY_CONFIG.DSN) return;
  
  Sentry.addBreadcrumb({
    message,
    category,
    level,
    data,
    timestamp: Date.now() / 1000
  });
};

/**
 * Manuell felrapportering
 */
export const captureException = (error, context = {}) => {
  if (!SENTRY_CONFIG.DSN) {
    console.error('Manual error capture:', error, context);
    return;
  }
  
  Sentry.withScope((scope) => {
    // Lägg till extra kontext
    Object.entries(context).forEach(([key, value]) => {
      scope.setTag(key, value);
    });
    
    scope.setLevel('error');
    Sentry.captureException(error);
  });
};

/**
 * Rapportera custom meddelande
 */
export const captureMessage = (message, level = 'info', context = {}) => {
  if (!SENTRY_CONFIG.DSN) {
    console.log('Manual message capture:', message, context);
    return;
  }
  
  Sentry.withScope((scope) => {
    Object.entries(context).forEach(([key, value]) => {
      scope.setTag(key, value);
    });
    
    scope.setLevel(level);
    Sentry.captureMessage(message);
  });
};

/**
 * Performance monitoring
 */
export const startTransaction = (name, description = '') => {
  if (!SENTRY_CONFIG.DSN) return null;
  
  return Sentry.startTransaction({
    name,
    description,
    op: 'navigation'
  });
};

/**
 * Profiling för prestanda
 */
export const profileFunction = (name, fn) => {
  return Sentry.withProfiler(fn, { name });
};

/**
 * React Error Boundary integration
 */
export const SentryErrorBoundary = ({ children, fallback, showDialog = false }) => {
  return (
    <Sentry.ErrorBoundary 
      fallback={fallback}
      showDialog={showDialog}
      beforeCapture={(scope, error, errorInfo) => {
        scope.setTag('errorBoundary', true);
        scope.setContext('errorInfo', errorInfo);
      }}
    >
      {children}
    </Sentry.ErrorBoundary>
  );
};

/**
 * Högnivå React Router integration
 */
export const sentryCreateBrowserRouter = Sentry.wrapCreateBrowserRouter(
  createBrowserRouter
);

/**
 * Component för Sentry konfiguration
 */
export const SentryConfig = {
  // Exportera konfiguration för andra moduler
  isEnabled: () => Boolean(SENTRY_CONFIG.DSN),
  getEnvironment: () => SENTRY_CONFIG.ENVIRONMENT,
  getRelease: () => SENTRY_CONFIG.RELEASE,
  
  // Hjälpfunktioner
  reportUserAction: (action, data = {}) => {
    addSentryBreadcrumb(`User: ${action}`, 'user', 'info', data);
  },
  
  reportApiCall: (endpoint, method, status, duration) => {
    addSentryBreadcrumb(
      `API: ${method} ${endpoint}`,
      'http',
      status >= 400 ? 'error' : 'info',
      { status, duration }
    );
  },
  
  reportNavigation: (from, to) => {
    addSentryBreadcrumb(
      `Navigation: ${from} → ${to}`,
      'navigation',
      'info'
    );
  }
};

// Default export
export default {
  initializeSentry,
  setSentryUser,
  clearSentryUser,
  setSentryContext,
  addSentryBreadcrumb,
  captureException,
  captureMessage,
  startTransaction,
  profileFunction,
  SentryErrorBoundary,
  SentryConfig
}; 