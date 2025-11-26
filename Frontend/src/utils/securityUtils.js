// src/utils/securityUtils.js
// 🔐 SÄKERHETSUTILITIES för EmailJS och användarinmatning

/**
 * HTML-sanitisering för att förhindra XSS och skadliga skript
 * @param {string} input - Användarinmatning som ska sanitiseras
 * @param {object} options - Konfigurationsalternativ
 * @returns {string} - Sanitiserad sträng
 */
export const sanitizeHtml = (input, options = {}) => {
  if (!input || typeof input !== 'string') return '';
  
  const {
    allowBasicFormatting = false,
    maxLength = 10000,
    preserveNewlines = true
  } = options;

  let sanitized = input
    // Ta bort potentiellt skadliga HTML-taggar
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi, '')
    .replace(/<link\b[^<]*\/?>/gi, '')
    .replace(/<meta\b[^<]*\/?>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    
    // Ta bort JavaScript-händelser
    .replace(/\s*on\w+\s*=\s*["\'][^"\']*["\']/gi, '')
    .replace(/\s*on\w+\s*=\s*[^>\s]+/gi, '')
    
    // Ta bort JavaScript: protokoll
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/data\s*:/gi, '');

  if (!allowBasicFormatting) {
    // Ta bort alla HTML-taggar om grundläggande formatering inte tillåts
    sanitized = sanitized.replace(/<[^>]*>/g, '');
  } else {
    // Behåll endast säkra formateringstaggar
    const allowedTags = ['b', 'i', 'u', 'strong', 'em', 'br'];
    sanitized = sanitized.replace(/<(?!\/?(?:b|i|u|strong|em|br)\b)[^>]*>/gi, '');
  }
  
  // Hantera radbrytningar
  if (preserveNewlines) {
    sanitized = sanitized.replace(/\n/g, '<br>');
  }
  
  // Begränsa längd
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength) + '...';
  }
  
  // Ta bort överflödig whitespace
  sanitized = sanitized.trim().replace(/\s{2,}/g, ' ');
  
  return sanitized;
};

/**
 * Förbättrad e-postvalidering med säkerhetskontroller
 * @param {string} email - E-postadress att validera
 * @returns {object} - Valideringsresultat
 */
export const validateEmailSecurity = (email) => {
  if (!email || typeof email !== 'string') {
    return { isValid: false, error: 'E-post är obligatorisk' };
  }
  
  const trimmedEmail = email.trim().toLowerCase();
  
  // Grundläggande format-validering
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
  
  if (!emailRegex.test(trimmedEmail)) {
    return { isValid: false, error: 'Ogiltig e-postadress format' };
  }
  
  // Längdkontroll
  if (trimmedEmail.length > 254) {
    return { isValid: false, error: 'E-postadress är för lång' };
  }
  
  // Kontrollera för potentiellt skadliga tecken
  const dangerousChars = /[<>'"&\(\)\[\]{}|\\]/;
  if (dangerousChars.test(trimmedEmail)) {
    return { isValid: false, error: 'E-postadress innehåller ogiltiga tecken' };
  }
  
  // Kontrollera för känd disposable e-postleverantörer
  const disposableDomains = [
    '10minutemail.com', 'tempmail.org', 'guerrillamail.com', 
    'mailinator.com', 'yopmail.com', 'temp-mail.org'
  ];
  
  const domain = trimmedEmail.split('@')[1];
  const isDisposable = disposableDomains.some(d => domain.includes(d));
  
  return {
    isValid: true,
    email: trimmedEmail,
    warnings: isDisposable ? ['Engångs e-postadress upptäckt'] : []
  };
};

/**
 * Säker textvalidering för meddelanden och kommentarer
 * @param {string} text - Text att validera
 * @param {object} options - Valideringsalternativ
 * @returns {object} - Valideringsresultat
 */
export const validateTextSecurity = (text, options = {}) => {
  const {
    minLength = 1,
    maxLength = 5000,
    allowHtml = false,
    requireContent = true
  } = options;
  
  if (!text || typeof text !== 'string') {
    return { isValid: false, error: 'Text är obligatorisk' };
  }
  
  const trimmedText = text.trim();
  
  if (requireContent && trimmedText.length === 0) {
    return { isValid: false, error: 'Text får inte vara tom' };
  }
  
  if (trimmedText.length < minLength) {
    return { isValid: false, error: `Text måste vara minst ${minLength} tecken` };
  }
  
  if (trimmedText.length > maxLength) {
    return { isValid: false, error: `Text får vara max ${maxLength} tecken` };
  }
  
  // Kontrollera för potentiellt skadligt innehåll
  const suspiciousPatterns = [
    /<script/i,
    /javascript:/i,
    /vbscript:/i,
    /on\w+\s*=/i,
    /<iframe/i,
    /<object/i,
    /<embed/i
  ];
  
  const hasSuspiciousContent = suspiciousPatterns.some(pattern => pattern.test(trimmedText));
  
  if (hasSuspiciousContent && !allowHtml) {
    return { isValid: false, error: 'Text innehåller otillåtet innehåll' };
  }
  
  // Kontrollera för repetitiv text (möjlig spam)
  const words = trimmedText.toLowerCase().split(/\s+/);
  const wordCount = {};
  let maxRepeats = 0;
  
  words.forEach(word => {
    if (word.length > 3) {
      wordCount[word] = (wordCount[word] || 0) + 1;
      maxRepeats = Math.max(maxRepeats, wordCount[word]);
    }
  });
  
  const warnings = [];
  if (maxRepeats > 5) {
    warnings.push('Text innehåller mycket repetitiva ord');
  }
  
  return {
    isValid: true,
    text: trimmedText,
    warnings
  };
};

/**
 * Säkert datapaket för EmailJS med sanitisering
 * @param {object} data - Rå data från formulär
 * @param {string} type - Typ av email (booking, contact, etc.)
 * @returns {object} - Sanitiserat datapaket
 */
export const createSecureEmailData = (data, type = 'generic') => {
  const secureData = {};
  const warnings = [];
  const errors = [];
  
  // Grundläggande sanitisering för alla datatyper
  Object.keys(data).forEach(key => {
    const value = data[key];
    
    if (typeof value === 'string') {
      if (key.toLowerCase().includes('email')) {
        const emailValidation = validateEmailSecurity(value);
        if (emailValidation.isValid) {
          secureData[key] = emailValidation.email;
          if (emailValidation.warnings) {
            warnings.push(...emailValidation.warnings);
          }
        } else {
          errors.push(`${key}: ${emailValidation.error}`);
        }
      } else if (key.toLowerCase().includes('message') || key.toLowerCase().includes('comment')) {
        const textValidation = validateTextSecurity(value, { maxLength: 2000 });
        if (textValidation.isValid) {
          secureData[key] = sanitizeHtml(textValidation.text, { preserveNewlines: true });
          if (textValidation.warnings) {
            warnings.push(...textValidation.warnings);
          }
        } else {
          errors.push(`${key}: ${textValidation.error}`);
        }
      } else {
        // Standardsanitisering för andra textfält
        secureData[key] = sanitizeHtml(value, { allowBasicFormatting: false });
      }
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      secureData[key] = value;
    } else if (value === null || value === undefined) {
      secureData[key] = '';
    } else {
      // Konvertera objekt/arrayer till säker strängrepresentation
      secureData[key] = sanitizeHtml(JSON.stringify(value));
    }
  });
  
  // Typspecifik validering
  switch (type) {
    case 'booking':
      if (!secureData.customer_name || !secureData.to_email) {
        errors.push('Obligatoriska bokningsfält saknas');
      }
      break;
    case 'contact':
      if (!secureData.name || !secureData.email || !secureData.message) {
        errors.push('Obligatoriska kontaktfält saknas');
      }
      break;
    case 'verify':
      if (!secureData.to_email || !secureData.verification_code) {
        errors.push('Obligatoriska verifieringsfält saknas');
      }
      break;
  }
  
  // Lägg till säkerhetsmetadata
  secureData._security = {
    sanitized: true,
    timestamp: new Date().toISOString(),
    type,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.substring(0, 200) : 'Unknown'
  };
  
  return {
    data: secureData,
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

/**
 * Rate limiting med localStorage för persistent kontroll
 * @param {string} key - Unik nyckel för rate limiting
 * @param {object} options - Rate limiting alternativ
 * @returns {object} - Rate limiting status
 */
export const checkRateLimit = (key, options = {}) => {
  const {
    maxAttempts = 5,
    windowMinutes = 15,
    persistentStorage = true
  } = options;
  
  try {
    const storageKey = `rateLimit_${key}`;
    const now = Date.now();
    const windowMs = windowMinutes * 60 * 1000;
    
    let attempts = [];
    
    if (persistentStorage && typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        attempts = JSON.parse(stored);
      }
    }
    
    // Rensa gamla försök
    attempts = attempts.filter(timestamp => now - timestamp < windowMs);
    
    // Kontrollera om limit är nådd
    if (attempts.length >= maxAttempts) {
      const oldestAttempt = Math.min(...attempts);
      const resetTime = oldestAttempt + windowMs;
      const minutesLeft = Math.ceil((resetTime - now) / (60 * 1000));
      
      return {
        allowed: false,
        remaining: 0,
        resetIn: minutesLeft,
        message: `För många försök. Försök igen om ${minutesLeft} minuter.`
      };
    }
    
    // Lägg till nuvarande försök
    attempts.push(now);
    
    if (persistentStorage && typeof localStorage !== 'undefined') {
      localStorage.setItem(storageKey, JSON.stringify(attempts));
    }
    
    return {
      allowed: true,
      remaining: maxAttempts - attempts.length,
      resetIn: 0,
      message: `${maxAttempts - attempts.length} försök kvar`
    };
    
  } catch (error) {
          // Tyst fel - rate limiting är sekundärt
    // Vid fel, tillåt fortsättning för att inte bryta funktionalitet
    return {
      allowed: true,
      remaining: 1,
      resetIn: 0,
      message: 'Rate limiting otillgänglig'
    };
  }
};

/**
 * GDPR-compliance kontroller för EmailJS
 * @param {object} data - Data som ska skickas
 * @returns {object} - GDPR-analys
 */
export const analyzeGdprCompliance = (data) => {
  const personalDataFields = [];
  const sensitiveFields = [];
  const recommendations = [];
  
  Object.keys(data).forEach(key => {
    const lowerKey = key.toLowerCase();
    const value = data[key];
    
    if (lowerKey.includes('email') || lowerKey.includes('name') || lowerKey.includes('phone')) {
      personalDataFields.push(key);
    }
    
    if (lowerKey.includes('payment') || lowerKey.includes('price') || lowerKey.includes('booking')) {
      sensitiveFields.push(key);
    }
  });
  
  if (personalDataFields.length > 0) {
    recommendations.push('Informera användaren om att personuppgifter skickas via EmailJS (tredjepartsleverantör)');
  }
  
  if (sensitiveFields.length > 0) {
    recommendations.push('Överväg att flytta känslig information till server-side lösning');
  }
  
  return {
    hasPersonalData: personalDataFields.length > 0,
    hasSensitiveData: sensitiveFields.length > 0,
    personalDataFields,
    sensitiveFields,
    recommendations,
    complianceLevel: personalDataFields.length === 0 ? 'high' : sensitiveFields.length === 0 ? 'medium' : 'low'
  };
};

export default {
  sanitizeHtml,
  validateEmailSecurity,
  validateTextSecurity,
  createSecureEmailData,
  checkRateLimit,
  analyzeGdprCompliance
}; 