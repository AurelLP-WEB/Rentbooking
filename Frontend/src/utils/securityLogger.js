// src/utils/securityLogger.js
// 🔐 SÄKERHETSLOGGNING för EmailJS och säkerhetshändelser

/**
 * Säkerhetslogger för EmailJS-övervakning
 */
class SecurityLogger {
  constructor() {
    this.logs = [];
    this.maxLogs = 1000; // Begränsa minneanvändning
    this.enabledInProduction = false; // Säkerhet först
  }

  /**
   * Logga säkerhetshändelse
   * @param {string} level - Nivå (info, warn, error, critical)
   * @param {string} event - Händelsetyp
   * @param {object} data - Händelsedata
   * @param {object} context - Kontext (användare, IP, etc.)
   */
  log(level, event, data = {}, context = {}) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      event,
      data: this.sanitizeLogData(data),
      context: this.sanitizeLogData(context),
      sessionId: this.getSessionId(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.substring(0, 200) : 'Unknown',
      url: typeof window !== 'undefined' ? window.location.href : 'Unknown'
    };

    // Lägg till i intern logg
    this.logs.push(logEntry);
    this.trimLogs();

    // Logga till konsol beroende på miljö och nivå
    this.consoleLog(level, event, logEntry);

    // Spara kritiska händelser till localStorage för senare analys
    if (level === 'critical' || level === 'error') {
      this.saveToStorage(logEntry);
    }

    // Skicka till extern övervakningsservice om konfigurerat
    if (this.shouldSendToExternal(level)) {
      this.sendToExternalService(logEntry);
    }

    return logEntry;
  }

  /**
   * Sanitisera känslig data från loggar
   */
  sanitizeLogData(data) {
    if (!data || typeof data !== 'object') return data;

    const sanitized = { ...data };
    const sensitiveFields = [
      'password', 'losenord', 'verification_code', 'otp', 'code',
      'token', 'secret', 'key', 'authorization'
    ];

    const partialFields = [
      'email', 'phone', 'telefon', 'name', 'namn'
    ];

    Object.keys(sanitized).forEach(key => {
      const lowerKey = key.toLowerCase();
      
      if (sensitiveFields.some(field => lowerKey.includes(field))) {
        sanitized[key] = '[REDACTED]';
      } else if (partialFields.some(field => lowerKey.includes(field))) {
        const value = sanitized[key];
        if (typeof value === 'string' && value.length > 0) {
          if (lowerKey.includes('email') && value.includes('@')) {
            const [local, domain] = value.split('@');
            sanitized[key] = `${local.substring(0, 2)}***@${domain}`;
          } else {
            sanitized[key] = `${value.substring(0, 2)}***`;
          }
        }
      }
    });

    return sanitized;
  }

  /**
   * Konsolloggning baserat på nivå
   */
  consoleLog(level, event, logEntry) {
    const isDev = process.env.NODE_ENV === 'development';
    const isDebugEnabled = process.env.REACT_APP_DEBUG_SECURITY === 'true';

    if (!isDev && !isDebugEnabled && level !== 'error' && level !== 'critical') {
      return;
    }

    const prefix = `🔐 [${level.toUpperCase()}] ${event}:`;
    
    switch (level) {
      case 'critical':
        console.error(`🚨 ${prefix}`, logEntry);
        break;
      case 'error':
        console.error(`❌ ${prefix}`, logEntry);
        break;
      case 'warn':
        console.warn(`⚠️ ${prefix}`, logEntry);
        break;
      case 'info':
        if (isDev || isDebugEnabled) {
          console.log(`ℹ️ ${prefix}`, logEntry);
        }
        break;
      default:
        if (isDev) {
          console.log(prefix, logEntry);
        }
    }
  }

  /**
   * Spara kritiska händelser till localStorage
   */
  saveToStorage(logEntry) {
    try {
      const storageKey = 'security_logs';
      const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
      stored.push(logEntry);
      
      // Behåll endast de senaste 50 kritiska loggarna
      const trimmed = stored.slice(-50);
      localStorage.setItem(storageKey, JSON.stringify(trimmed));
    } catch (error) {
      console.warn('Kunde inte spara säkerhetslogg:', error);
    }
  }

  /**
   * Få session ID (eller skapa en)
   */
  getSessionId() {
    if (typeof sessionStorage === 'undefined') return 'unknown';
    
    let sessionId = sessionStorage.getItem('security_session_id');
    if (!sessionId) {
      sessionId = 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      sessionStorage.setItem('security_session_id', sessionId);
    }
    return sessionId;
  }

  /**
   * Trimma loggar för att undvika minnesproblem
   */
  trimLogs() {
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
  }

  /**
   * Kontrollera om logg ska skickas till extern service
   */
  shouldSendToExternal(level) {
    // I produktion, skicka endast kritiska händelser
    if (!this.enabledInProduction && process.env.NODE_ENV === 'production') {
      return level === 'critical';
    }
    
    // I utveckling, skicka error och critical
    return level === 'error' || level === 'critical';
  }

  /**
   * Skicka till extern övervakningsservice (implementeras senare)
   */
  async sendToExternalService(logEntry) {
    // Placeholder för framtida integration med övervakningsservice
    if (process.env.REACT_APP_SECURITY_WEBHOOK_URL) {
      try {
        // Implementera webhook-anrop här
        console.log('Skulle skicka till extern service:', logEntry.event);
      } catch (error) {
        console.warn('Kunde inte skicka till extern service:', error);
      }
    }
  }

  /**
   * Specialiserade loggmetoder för EmailJS-händelser
   */
  emailSent(emailType, recipient, metadata = {}) {
    return this.log('info', 'email_sent', {
      type: emailType,
      recipient: recipient,
      ...metadata
    });
  }

  emailFailed(emailType, recipient, error, metadata = {}) {
    return this.log('error', 'email_failed', {
      type: emailType,
      recipient: recipient,
      error: error.message,
      ...metadata
    });
  }

  rateLimitHit(operation, remaining, resetTime) {
    return this.log('warn', 'rate_limit_hit', {
      operation,
      remaining,
      resetTime,
      timestamp: new Date().toISOString()
    });
  }

  suspiciousActivity(activityType, details = {}) {
    return this.log('warn', 'suspicious_activity', {
      activity: activityType,
      ...details
    });
  }

  securityValidationFailed(validationType, errors, data = {}) {
    return this.log('warn', 'security_validation_failed', {
      validation: validationType,
      errors,
      dataFields: Object.keys(data)
    });
  }

  gdprWarning(complianceLevel, recommendations, dataFields) {
    return this.log('warn', 'gdpr_warning', {
      complianceLevel,
      recommendations,
      dataFields
    });
  }

  criticalSecurityEvent(eventType, details = {}) {
    return this.log('critical', 'critical_security_event', {
      event: eventType,
      ...details
    });
  }

  /**
   * Hämta säkerhetsrapport
   */
  getSecurityReport(timeframeHours = 24) {
    const cutoff = new Date(Date.now() - timeframeHours * 60 * 60 * 1000);
    const recentLogs = this.logs.filter(log => new Date(log.timestamp) > cutoff);

    const stats = {
      total: recentLogs.length,
      byLevel: {},
      byEvent: {},
      suspiciousActivities: 0,
      rateLimits: 0,
      failedEmails: 0
    };

    recentLogs.forEach(log => {
      // Statistik per nivå
      stats.byLevel[log.level] = (stats.byLevel[log.level] || 0) + 1;
      
      // Statistik per händelse
      stats.byEvent[log.event] = (stats.byEvent[log.event] || 0) + 1;
      
      // Specifika räknare
      if (log.event === 'suspicious_activity') stats.suspiciousActivities++;
      if (log.event === 'rate_limit_hit') stats.rateLimits++;
      if (log.event === 'email_failed') stats.failedEmails++;
    });

    return {
      timeframe: `${timeframeHours} timmar`,
      generated: new Date().toISOString(),
      stats,
      recentCritical: recentLogs.filter(log => log.level === 'critical').slice(-5),
      recentErrors: recentLogs.filter(log => log.level === 'error').slice(-10)
    };
  }

  /**
   * Rensa gamla loggar från localStorage
   */
  cleanupStoredLogs(daysOld = 7) {
    try {
      const storageKey = 'security_logs';
      const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
      const cutoff = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);
      
      const cleaned = stored.filter(log => new Date(log.timestamp) > cutoff);
      localStorage.setItem(storageKey, JSON.stringify(cleaned));
      
      return stored.length - cleaned.length; // Antal borttagna
    } catch (error) {
      console.warn('Kunde inte rensa säkerhetsloggar:', error);
      return 0;
    }
  }
}

// Skapa global instans
const securityLogger = new SecurityLogger();

// Exponera metoder för enkel användning
export const logEmailSent = (type, recipient, metadata) => 
  securityLogger.emailSent(type, recipient, metadata);

export const logEmailFailed = (type, recipient, error, metadata) => 
  securityLogger.emailFailed(type, recipient, error, metadata);

export const logRateLimitHit = (operation, remaining, resetTime) => 
  securityLogger.rateLimitHit(operation, remaining, resetTime);

export const logSuspiciousActivity = (activityType, details) => 
  securityLogger.suspiciousActivity(activityType, details);

export const logSecurityValidationFailed = (validationType, errors, data) => 
  securityLogger.securityValidationFailed(validationType, errors, data);

export const logGdprWarning = (complianceLevel, recommendations, dataFields) => 
  securityLogger.gdprWarning(complianceLevel, recommendations, dataFields);

export const logCriticalSecurityEvent = (eventType, details) => 
  securityLogger.criticalSecurityEvent(eventType, details);

export const getSecurityReport = (timeframeHours) => 
  securityLogger.getSecurityReport(timeframeHours);

export const cleanupSecurityLogs = (daysOld) => 
  securityLogger.cleanupStoredLogs(daysOld);

export default securityLogger; 