// ⚡ ENHANCED RATE LIMITING SYSTEM
// Avancerat rate limiting med flera strategier och smart begränsning

import { warn, error as logError } from './logger';

// Rate limiting strategier
const RATE_LIMIT_STRATEGIES = {
  FIXED_WINDOW: 'fixed_window',
  SLIDING_WINDOW: 'sliding_window',
  TOKEN_BUCKET: 'token_bucket',
  LEAKY_BUCKET: 'leaky_bucket'
};

// Predefinerade rate limit konfigurationer
const RATE_LIMIT_CONFIGS = {
  // API-anrop
  API_GENERAL: {
    strategy: RATE_LIMIT_STRATEGIES.SLIDING_WINDOW,
    requests: 100,
    window: 60 * 1000, // 1 minut
    burst: 20
  },
  
  // Autentisering
  AUTH_LOGIN: {
    strategy: RATE_LIMIT_STRATEGIES.FIXED_WINDOW,
    requests: 5,
    window: 15 * 60 * 1000, // 15 minuter
    lockoutDuration: 30 * 60 * 1000 // 30 minuter
  },
  
  AUTH_REGISTER: {
    strategy: RATE_LIMIT_STRATEGIES.FIXED_WINDOW,
    requests: 3,
    window: 60 * 60 * 1000, // 1 timme
    burst: 1
  },
  
  // Betalningar
  PAYMENT_PROCESS: {
    strategy: RATE_LIMIT_STRATEGIES.TOKEN_BUCKET,
    requests: 3,
    window: 60 * 1000, // 1 minut
    refillRate: 1, // 1 token per minut
    maxTokens: 5
  },
  
  // Bokningar
  BOOKING_CREATE: {
    strategy: RATE_LIMIT_STRATEGIES.SLIDING_WINDOW,
    requests: 5,
    window: 10 * 60 * 1000, // 10 minuter
    burst: 2
  },
  
  // Email
  EMAIL_SEND: {
    strategy: RATE_LIMIT_STRATEGIES.LEAKY_BUCKET,
    requests: 10,
    window: 60 * 60 * 1000, // 1 timme
    leakRate: 2 // 2 requests per minut läcker ut
  },
  
  // Sök och browse
  SEARCH_QUERY: {
    strategy: RATE_LIMIT_STRATEGIES.SLIDING_WINDOW,
    requests: 50,
    window: 60 * 1000, // 1 minut
    burst: 10
  },
  
  // Recensioner
  REVIEW_SUBMIT: {
    strategy: RATE_LIMIT_STRATEGIES.FIXED_WINDOW,
    requests: 1,
    window: 24 * 60 * 60 * 1000, // 24 timmar per tjänst
    burst: 1
  },
  
  // Filuppladdning
  FILE_UPLOAD: {
    strategy: RATE_LIMIT_STRATEGIES.TOKEN_BUCKET,
    requests: 5,
    window: 5 * 60 * 1000, // 5 minuter
    maxTokens: 10,
    refillRate: 2
  }
};

class EnhancedRateLimiter {
  constructor() {
    this.storage = new Map();
    this.globalLimits = new Map();
    this.suspiciousIPs = new Set();
    this.whitelistedIPs = new Set(['127.0.0.1', '::1']);
  }

  // Hämta klient-identifierare
  getClientId(request) {
    // Använd flera faktorer för identifiering
    const factors = [
      this.getIP(request),
      request.headers?.['user-agent'] || 'unknown',
      request.user?.uid || 'anonymous'
    ];
    
    return btoa(factors.join('|')).substring(0, 32);
  }

  // Hämta IP-adress
  getIP(request) {
    return request.ip || 
           request.connection?.remoteAddress ||
           request.headers?.['x-forwarded-for']?.split(',')[0] ||
           request.headers?.['x-real-ip'] ||
           '127.0.0.1';
  }

  // Fixed Window Rate Limiting
  checkFixedWindow(key, config) {
    const now = Date.now();
    const windowStart = Math.floor(now / config.window) * config.window;
    const storageKey = `${key}:${windowStart}`;
    
    const current = this.storage.get(storageKey) || { count: 0, resetTime: windowStart + config.window };
    
    if (current.count >= config.requests) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: current.resetTime,
        retryAfter: Math.ceil((current.resetTime - now) / 1000)
      };
    }
    
    current.count++;
    this.storage.set(storageKey, current);
    
    // Cleanup gamla entries
    this.cleanupOldEntries(key, windowStart - config.window);
    
    return {
      allowed: true,
      remaining: config.requests - current.count,
      resetTime: current.resetTime,
      retryAfter: 0
    };
  }

  // Sliding Window Rate Limiting
  checkSlidingWindow(key, config) {
    const now = Date.now();
    const windowStart = now - config.window;
    
    // Hämta alla requests inom window
    const requests = this.getRequestsInWindow(key, windowStart, now);
    
    if (requests.length >= config.requests) {
      const oldestRequest = Math.min(...requests);
      const retryAfter = Math.ceil((oldestRequest + config.window - now) / 1000);
      
      return {
        allowed: false,
        remaining: 0,
        resetTime: oldestRequest + config.window,
        retryAfter
      };
    }
    
    // Lägg till ny request
    this.addRequest(key, now);
    
    return {
      allowed: true,
      remaining: config.requests - requests.length - 1,
      resetTime: now + config.window,
      retryAfter: 0
    };
  }

  // Token Bucket Rate Limiting
  checkTokenBucket(key, config) {
    const now = Date.now();
    const bucket = this.storage.get(key) || {
      tokens: config.maxTokens,
      lastRefill: now
    };
    
    // Refill tokens
    const timePassed = now - bucket.lastRefill;
    const tokensToAdd = Math.floor(timePassed / (60 * 1000)) * config.refillRate;
    
    bucket.tokens = Math.min(config.maxTokens, bucket.tokens + tokensToAdd);
    bucket.lastRefill = now;
    
    if (bucket.tokens < 1) {
      const timeUntilRefill = (60 * 1000) - (timePassed % (60 * 1000));
      
      return {
        allowed: false,
        remaining: 0,
        resetTime: now + timeUntilRefill,
        retryAfter: Math.ceil(timeUntilRefill / 1000)
      };
    }
    
    bucket.tokens--;
    this.storage.set(key, bucket);
    
    return {
      allowed: true,
      remaining: Math.floor(bucket.tokens),
      resetTime: bucket.lastRefill + (60 * 1000),
      retryAfter: 0
    };
  }

  // Leaky Bucket Rate Limiting
  checkLeakyBucket(key, config) {
    const now = Date.now();
    const bucket = this.storage.get(key) || {
      queue: [],
      lastLeak: now
    };
    
    // Läck ut requests
    const timePassed = now - bucket.lastLeak;
    const requestsToLeak = Math.floor(timePassed / (60 * 1000)) * config.leakRate;
    
    bucket.queue.splice(0, requestsToLeak);
    bucket.lastLeak = now;
    
    if (bucket.queue.length >= config.requests) {
      const timeUntilLeak = (60 * 1000) - (timePassed % (60 * 1000));
      
      return {
        allowed: false,
        remaining: 0,
        resetTime: now + timeUntilLeak,
        retryAfter: Math.ceil(timeUntilLeak / 1000)
      };
    }
    
    bucket.queue.push(now);
    this.storage.set(key, bucket);
    
    return {
      allowed: true,
      remaining: config.requests - bucket.queue.length,
      resetTime: bucket.lastLeak + (60 * 1000),
      retryAfter: 0
    };
  }

  // Huvudfunktion för rate limiting
  checkLimit(request, limitType = 'API_GENERAL', customConfig = null) {
    const config = customConfig || RATE_LIMIT_CONFIGS[limitType];
    if (!config) {
      warn('Unknown rate limit type:', limitType);
      return { allowed: true, remaining: Infinity, resetTime: 0, retryAfter: 0 };
    }

    const clientId = this.getClientId(request);
    const ip = this.getIP(request);
    const key = `${limitType}:${clientId}`;

    // Whitelist check
    if (this.whitelistedIPs.has(ip)) {
      return { allowed: true, remaining: Infinity, resetTime: 0, retryAfter: 0 };
    }

    // Suspicious IP check
    if (this.suspiciousIPs.has(ip)) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: Date.now() + (24 * 60 * 60 * 1000), // 24 timmar
        retryAfter: 24 * 60 * 60,
        reason: 'suspicious_activity'
      };
    }

    // Välj strategy
    let result;
    switch (config.strategy) {
      case RATE_LIMIT_STRATEGIES.FIXED_WINDOW:
        result = this.checkFixedWindow(key, config);
        break;
      case RATE_LIMIT_STRATEGIES.SLIDING_WINDOW:
        result = this.checkSlidingWindow(key, config);
        break;
      case RATE_LIMIT_STRATEGIES.TOKEN_BUCKET:
        result = this.checkTokenBucket(key, config);
        break;
      case RATE_LIMIT_STRATEGIES.LEAKY_BUCKET:
        result = this.checkLeakyBucket(key, config);
        break;
      default:
        result = this.checkFixedWindow(key, config);
    }

    // Logga rate limit hits
    if (!result.allowed) {
      this.logRateLimitHit(clientId, ip, limitType, result);
      
      // Detektera misstänkt aktivitet
      this.detectSuspiciousActivity(ip, limitType);
    }

    return result;
  }

  // Hjälpfunktioner
  getRequestsInWindow(key, start, end) {
    const requests = this.storage.get(`${key}:requests`) || [];
    return requests.filter(time => time >= start && time <= end);
  }

  addRequest(key, timestamp) {
    const requestsKey = `${key}:requests`;
    const requests = this.storage.get(requestsKey) || [];
    requests.push(timestamp);
    
    // Begränsa lagring (behåll endast senaste 1000)
    if (requests.length > 1000) {
      requests.splice(0, requests.length - 1000);
    }
    
    this.storage.set(requestsKey, requests);
  }

  cleanupOldEntries(keyPrefix, cutoff) {
    for (const [key, value] of this.storage.entries()) {
      if (key.startsWith(keyPrefix) && value.resetTime && value.resetTime < cutoff) {
        this.storage.delete(key);
      }
    }
  }

  logRateLimitHit(clientId, ip, limitType, result) {
    const logData = {
      timestamp: new Date().toISOString(),
      clientId,
      ip,
      limitType,
      retryAfter: result.retryAfter,
      reason: result.reason || 'rate_limit_exceeded'
    };

    // Använd befintligt logging system
    warn('Rate limit hit:', logData);
    
    // Spara till storage för analys
    const hitsKey = `rate_limit_hits:${ip}`;
    const hits = this.storage.get(hitsKey) || [];
    hits.push(logData);
    
    // Behåll endast senaste 100 hits per IP
    if (hits.length > 100) {
      hits.splice(0, hits.length - 100);
    }
    
    this.storage.set(hitsKey, hits);
  }

  detectSuspiciousActivity(ip, limitType) {
    const hitsKey = `rate_limit_hits:${ip}`;
    const hits = this.storage.get(hitsKey) || [];
    
    const recentHits = hits.filter(hit => 
      Date.now() - new Date(hit.timestamp).getTime() < 5 * 60 * 1000 // Senaste 5 minuterna
    );

    // Om fler än 10 rate limit hits på 5 minuter, markera som misstänkt
    if (recentHits.length >= 10) {
      this.suspiciousIPs.add(ip);
      logError('Suspicious activity detected:', { ip, hits: recentHits.length });
      
      // Ta bort efter 24 timmar
      setTimeout(() => {
        this.suspiciousIPs.delete(ip);
      }, 24 * 60 * 60 * 1000);
    }
  }

  // Admin funktioner
  whitelist(ip) {
    this.whitelistedIPs.add(ip);
  }

  blacklist(ip, duration = 24 * 60 * 60 * 1000) {
    this.suspiciousIPs.add(ip);
    setTimeout(() => {
      this.suspiciousIPs.delete(ip);
    }, duration);
  }

  clearLimits(clientId) {
    for (const [key] of this.storage.entries()) {
      if (key.includes(clientId)) {
        this.storage.delete(key);
      }
    }
  }

  getStats() {
    return {
      totalEntries: this.storage.size,
      suspiciousIPs: Array.from(this.suspiciousIPs),
      whitelistedIPs: Array.from(this.whitelistedIPs)
    };
  }
}

// Singleton instance
const rateLimiter = new EnhancedRateLimiter();

// Express middleware
export const createRateLimitMiddleware = (limitType, customConfig = null) => {
  return (req, res, next) => {
    const result = rateLimiter.checkLimit(req, limitType, customConfig);
    
    // Sätt headers
    res.set({
      'X-RateLimit-Limit': (customConfig || RATE_LIMIT_CONFIGS[limitType])?.requests || 0,
      'X-RateLimit-Remaining': result.remaining,
      'X-RateLimit-Reset': Math.ceil(result.resetTime / 1000),
      'X-RateLimit-Policy': limitType
    });

    if (!result.allowed) {
      res.set('Retry-After', result.retryAfter);
      return res.status(429).json({
        error: 'Rate limit exceeded',
        message: `Too many requests. Try again in ${result.retryAfter} seconds.`,
        retryAfter: result.retryAfter,
        type: limitType
      });
    }

    next();
  };
};

// React hook för frontend rate limiting
export const useRateLimit = (limitType = 'API_GENERAL') => {
  const checkLimit = () => {
    const mockRequest = {
      ip: '127.0.0.1',
      headers: { 'user-agent': navigator.userAgent },
      user: { uid: localStorage.getItem('userId') }
    };

    return rateLimiter.checkLimit(mockRequest, limitType);
  };

  return { checkLimit };
};

// Utility funktioner
export const getRateLimitConfig = (limitType) => {
  return RATE_LIMIT_CONFIGS[limitType];
};

export const setCustomRateLimit = (limitType, config) => {
  RATE_LIMIT_CONFIGS[limitType] = config;
};

// Export default rateLimiter instance och configs
export default {
  rateLimiter,
  RATE_LIMIT_CONFIGS,
  RATE_LIMIT_STRATEGIES,
  createRateLimitMiddleware,
  useRateLimit,
  getRateLimitConfig,
  setCustomRateLimit
}; 