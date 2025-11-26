// src/utils/logger.js
// 🔧 CENTRAL LOGGER - BokaRent Production-Ready Logging
// Ersätter alla console.log/console.error med environment-aware logging

/**
 * Central logger som hanterar alla typer av logging i appen
 * - Development: Visa alla loggar
 * - Production: Endast errors, warnings och kritiska händelser
 * - Strukturerad logging för bättre debugging
 */
class AppLogger {
  constructor() {
    this.isDevelopment = process.env.NODE_ENV === 'development';
    this.isDebugEnabled = process.env.REACT_APP_DEBUG === 'true';
    this.logLevel = process.env.REACT_APP_LOG_LEVEL || (this.isDevelopment ? 'debug' : 'error');
    
    // Log levels in order of severity
    this.levels = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3,
      critical: 4
    };

    this.currentLevel = this.levels[this.logLevel] || this.levels.error;
  }

  /**
   * Kontrollera om en logg-nivå ska visas
   */
  shouldLog(level) {
    const levelValue = this.levels[level] || this.levels.error;
    return levelValue >= this.currentLevel;
  }

  /**
   * Formatera log-meddelande med context
   */
  formatMessage(level, component, message, data = null) {
    const timestamp = new Date().toISOString();
    const prefix = this.getPrefix(level);
    const componentStr = component ? `[${component}]` : '';
    
    return {
      timestamp,
      level,
      component,
      message,
      data,
      formatted: `${prefix} ${componentStr} ${message}`,
      full: { timestamp, level, component, message, data }
    };
  }

  /**
   * Få prefix för olika log-nivåer
   */
  getPrefix(level) {
    const prefixes = {
      debug: '🐛',
      info: 'ℹ️',
      warn: '⚠️',
      error: '❌',
      critical: '🚨'
    };
    return prefixes[level] || 'ℹ️';
  }

  /**
   * Grundläggande log-metod
   */
  log(level, component, message, data = null) {
    if (!this.shouldLog(level)) return;

    const logData = this.formatMessage(level, component, message, data);
    
    // Logga till konsol med rätt metod
    switch (level) {
      case 'debug':
      case 'info':
        if (this.isDevelopment || this.isDebugEnabled) {
          console.log(logData.formatted, data || '');
        }
        break;
      case 'warn':
        console.warn(logData.formatted, data || '');
        break;
      case 'error':
      case 'critical':
        console.error(logData.formatted, data || '');
        break;
    }

    // Spara kritiska fel för senare analys
    if (level === 'critical' || level === 'error') {
      this.saveCriticalLog(logData);
    }

    return logData;
  }

  /**
   * Spara kritiska loggar
   */
  saveCriticalLog(logData) {
    try {
      const storageKey = 'app_critical_logs';
      const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
      stored.push(logData.full);
      
      // Behåll endast de senaste 100 kritiska loggarna
      const trimmed = stored.slice(-100);
      localStorage.setItem(storageKey, JSON.stringify(trimmed));
    } catch (error) {
      // Tyst fel för localStorage - viktigt att inte krascha appen
    }
  }

  /**
   * Debug-logging (endast development)
   */
  debug(component, message, data = null) {
    return this.log('debug', component, message, data);
  }

  /**
   * Info-logging 
   */
  info(component, message, data = null) {
    return this.log('info', component, message, data);
  }

  /**
   * Warning-logging
   */
  warn(component, message, data = null) {
    return this.log('warn', component, message, data);
  }

  /**
   * Error-logging
   */
  error(component, message, data = null) {
    return this.log('error', component, message, data);
  }

  /**
   * Critical error-logging
   */
  critical(component, message, data = null) {
    return this.log('critical', component, message, data);
  }

  /**
   * Specialiserade logg-metoder för olika användningsfall
   */
  
  // Firebase operations
  firebase(level, operation, message, data = null) {
    return this.log(level, `Firebase-${operation}`, message, data);
  }

  // API calls
  api(level, endpoint, message, data = null) {
    return this.log(level, `API-${endpoint}`, message, data);
  }

  // User actions
  user(level, action, message, data = null) {
    return this.log(level, `User-${action}`, message, data);
  }

  // Component lifecycle
  component(level, componentName, message, data = null) {
    return this.log(level, `Component-${componentName}`, message, data);
  }

  // Performance tracking
  performance(level, metric, message, data = null) {
    return this.log(level, `Performance-${metric}`, message, data);
  }

  // Security events
  security(level, event, message, data = null) {
    return this.log(level, `Security-${event}`, message, data);
  }
}

// Skapa global instans
const logger = new AppLogger();

// Expose logger globally for ErrorBoundary and other components
if (typeof window !== 'undefined') {
  window.logger = logger;
}

// Export convenience functions
export default logger;

// Export individual methods for easy importing
export const debug = (component, message, data) => logger.debug(component, message, data);
export const info = (component, message, data) => logger.info(component, message, data);
export const warn = (component, message, data) => logger.warn(component, message, data);
export const error = (component, message, data) => logger.error(component, message, data);
export const critical = (component, message, data) => logger.critical(component, message, data);

// Export specialized loggers
export const firebase = {
  debug: (operation, message, data) => logger.firebase('debug', operation, message, data),
  info: (operation, message, data) => logger.firebase('info', operation, message, data),
  warn: (operation, message, data) => logger.firebase('warn', operation, message, data),
  error: (operation, message, data) => logger.firebase('error', operation, message, data)
};

export const api = {
  debug: (endpoint, message, data) => logger.api('debug', endpoint, message, data),
  info: (endpoint, message, data) => logger.api('info', endpoint, message, data),
  warn: (endpoint, message, data) => logger.api('warn', endpoint, message, data),
  error: (endpoint, message, data) => logger.api('error', endpoint, message, data)
};

export const user = {
  debug: (action, message, data) => logger.user('debug', action, message, data),
  info: (action, message, data) => logger.user('info', action, message, data),
  warn: (action, message, data) => logger.user('warn', action, message, data),
  error: (action, message, data) => logger.user('error', action, message, data)
};

export const component = {
  debug: (name, message, data) => logger.component('debug', name, message, data),
  info: (name, message, data) => logger.component('info', name, message, data),
  warn: (name, message, data) => logger.component('warn', name, message, data),
  error: (name, message, data) => logger.component('error', name, message, data)
};

export const performance = {
  debug: (metric, message, data) => logger.performance('debug', metric, message, data),
  info: (metric, message, data) => logger.performance('info', metric, message, data),
  warn: (metric, message, data) => logger.performance('warn', metric, message, data),
  error: (metric, message, data) => logger.performance('error', metric, message, data)
};

export const security = {
  debug: (event, message, data) => logger.security('debug', event, message, data),
  info: (event, message, data) => logger.security('info', event, message, data),
  warn: (event, message, data) => logger.security('warn', event, message, data),
  error: (event, message, data) => logger.security('error', event, message, data)
}; 