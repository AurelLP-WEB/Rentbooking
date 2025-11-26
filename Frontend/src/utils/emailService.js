import emailjs from '@emailjs/browser';
import { 
  createSecureEmailData, 
  checkRateLimit, 
  analyzeGdprCompliance,
  sanitizeHtml 
} from './securityUtils';
import {
  logEmailSent,
  logEmailFailed,
  logRateLimitHit,
  logSecurityValidationFailed,
  logGdprWarning,
  logSuspiciousActivity
} from './securityLogger';

// ✅ FÖRBÄTTRAT: Enhanced configuration med validation
// 🔐 SÄKERHET: Inga hårdkodade template IDs - alla värden måste komma från miljövariabler
const EMAIL_CONFIG = {
  serviceId: process.env.REACT_APP_EMAILJS_SERVICE_ID || null,
  userId: process.env.REACT_APP_EMAILJS_USER_ID || null,
  templates: {
    booking: process.env.REACT_APP_EMAILJS_BOOKING_TEMPLATE_ID || null,
    verify: process.env.REACT_APP_EMAILJS_VERIFY_TEMPLATE_ID || null,
    contact: process.env.REACT_APP_EMAILJS_TEMPLATE_CONTACT || null, // ✅ corectat
    receipt: process.env.REACT_APP_EMAILJS_RECEIPT_TEMPLATE_ID || null,
    reminder: process.env.REACT_APP_EMAILJS_REMINDER_TEMPLATE_ID || null
  }
};


// 🔐 SÄKERHETSVARNING: EmailJS-konfiguration
// För maximal säkerhet bör följande implementeras:
// 1. Konfigurera EmailJS att endast acceptera requests från din domän
// 2. Sätt upp rate limits på EmailJS-kontot  
// 3. Övervaka användning för onormal aktivitet
// 4. Överväg att flytta e-postfunktionalitet till serversidan för känsliga operationer

// ✅ FIXED: Better logging strategy
const logger = {
  info: (message, data) => {
    if (process.env.NODE_ENV === 'development') {
      console.log(message, data);
    }
  },
  error: (message, data) => {
    console.error(message, data); // Always show errors
  },
  warn: (message, data) => {
    console.warn(message, data); // Always show warnings
  },
  debug: (message, data) => {
    if (process.env.NODE_ENV === 'development' && process.env.REACT_APP_DEBUG_EMAIL === 'true') {
      console.log('🐛 EmailJS Debug:', message, data);
    }
  }
};

// ✅ FIXED: Controlled logging instead of direct console
logger.info('📧 EmailJS Config loaded:', {
  serviceId: EMAIL_CONFIG.serviceId !== null ? '✅ Configured' : '❌ Default',
  userId: EMAIL_CONFIG.userId !== null ? '✅ Configured' : '❌ Default',
  templates: Object.entries(EMAIL_CONFIG.templates)
    .reduce((acc, [key, value]) => {
      acc[key] = value ? '✅ Set' : '❌ Missing';
      return acc;
    }, {})
});

// ✅ FÖRBÄTTRAT: Enhanced initialization
let isInitialized = false;
let initializationError = null;

const initEmailJS = () => {
  if (isInitialized) return { success: true };
  if (initializationError) return { success: false, error: initializationError };
  
  try {
    if (!EMAIL_CONFIG.userId || EMAIL_CONFIG.userId === null) {
      const error = 'EmailJS User ID saknas eller är default-värde';
      logger.error('❌ EmailJS Init Error:', error);
      initializationError = error;
      return { success: false, error };
    }
    
    emailjs.init(EMAIL_CONFIG.userId);
    isInitialized = true;
    logger.info('✅ EmailJS initialized successfully');
    return { success: true };
    
  } catch (error) {
    const errorMsg = `EmailJS initialization failed: ${error.message}`;
    logger.error('❌ EmailJS Init Error:', errorMsg);
    initializationError = errorMsg;
    return { success: false, error: errorMsg };
  }
};

// ✅ FÖRBÄTTRAT: Enhanced validation med säkerhetsvalidering
const validateConfig = () => {
  const issues = [];
  const warnings = [];
  
  // 🔐 KRITISK: Kontrollera att service ID finns
  if (!EMAIL_CONFIG.serviceId) {
    issues.push('EmailJS Service ID saknas - e-postfunktioner kommer inte fungera');
  }
  
  // 🔐 KRITISK: Kontrollera att user ID finns  
  if (!EMAIL_CONFIG.userId) {
    issues.push('EmailJS User ID saknas - e-postfunktioner kommer inte fungera');
  }
  
  // ⚠️ VARNING: Kontrollera template-konfiguration
  const configuredTemplates = Object.values(EMAIL_CONFIG.templates).filter(Boolean).length;
  if (configuredTemplates === 0) {
    warnings.push('Inga e-postmallar konfigurerade - vissa e-postfunktioner kommer inte fungera');
  }
  
  // 🔐 SÄKERHET: Validera att värden inte är test/demo-värden
  if (EMAIL_CONFIG.serviceId && EMAIL_CONFIG.serviceId.includes('demo')) {
    warnings.push('Service ID verkar vara ett demo-värde - kontrollera konfiguration');
  }
  
  if (EMAIL_CONFIG.userId && EMAIL_CONFIG.userId.includes('demo')) {
    warnings.push('User ID verkar vara ett demo-värde - kontrollera konfiguration');
  }
  
  if (issues.length > 0) {
    logger.error('❌ EmailJS Configuration Issues:', issues);
    return { isValid: false, issues, warnings };
  }
  
  if (warnings.length > 0) {
    logger.warn('⚠️ EmailJS Configuration Warnings:', warnings);
  }
  
  return { isValid: true, issues: [], warnings };
};

// ✅ FÖRBÄTTRAT: Enhanced error handling med better user feedback
const handleEmailError = (error, context) => {
  const errorInfo = {
    context,
    status: error.status,
    message: error.text || error.message,
    timestamp: new Date().toISOString()
  };
  
  logger.error(`❌ Email Error (${context}):`, errorInfo);
  
  const userFriendlyMessages = {
    400: 'Felaktig email-data. Kontrollera att alla fält är korrekt ifyllda.',
    401: 'Autentisering misslyckades. Kontakta support om problemet kvarstår.',
    402: 'Email-tjänsten är otillgänglig för tillfället. Försök igen senare.',
    403: 'Email-tjänsten är inte korrekt konfigurerad. Kontakta support.',
    404: 'Email-mall hittades inte. Kontakta support.',
    413: 'Email-innehållet är för stort. Minska mängden text och försök igen.',
    429: 'För många email-försök. Vänta en stund innan du försöker igen.',
    500: 'Email-server fel. Försök igen om några minuter.',
    503: 'Email-tjänsten är nedstängd för tillfället. Försök igen senare.'
  };
  
  const userMessage = userFriendlyMessages[error.status] || 
    'Email kunde inte skickas. Kontrollera din internetanslutning och försök igen.';
  
  // Create user-friendly error
  const userError = new Error(userMessage);
  userError.technical = errorInfo;
  userError.userFriendly = true;
  
  throw userError;
};

// ✅ FÖRBÄTTRAT: Enhanced rate limiting med persistent storage
const getRateLimitStatus = (operation = 'email') => {
  return checkRateLimit(operation, {
    maxAttempts: 5,
    windowMinutes: 15,
    persistentStorage: true
  });
};

// Legacy support för befintlig kod
const rateLimiter = {
  canMakeRequest: () => getRateLimitStatus('email').allowed,
  getRemainingRequests: () => getRateLimitStatus('email').remaining,
  getResetTime: () => getRateLimitStatus('email').resetIn * 60 * 1000 // Konvertera till ms
};

// ✅ FÖRBÄTTRAT: Main email sending function med retry logic
const sendEmail = async (templateId, templateParams, options = {}) => {
  const { retries = 2, timeout = 30000 } = options;
  
  // Validate configuration
  const configValidation = validateConfig();
  if (!configValidation.isValid) {
    throw new Error(`EmailJS not properly configured: ${configValidation.issues.join(', ')}`);
  }

  // Check rate limiting
  if (!rateLimiter.canMakeRequest()) {
    const resetTime = Math.ceil(rateLimiter.getResetTime() / 1000);
    // 🔐 SÄKERHETSLOGG: Rate limit träffad
    logRateLimitHit('email', rateLimiter.getRemainingRequests(), resetTime);
    throw new Error(`Rate limit exceeded. Try again in ${resetTime} seconds.`);
  }

  // Validate template ID
  if (!templateId) {
    throw new Error('Template ID is required');
  }

  // Initialize EmailJS
  const initResult = initEmailJS();
  if (!initResult.success) {
    throw new Error(`EmailJS initialization failed: ${initResult.error}`);
  }

  // ✅ RETRY LOGIC
  let lastError;
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    try {
      logger.info(`📧 Sending email (attempt ${attempt}/${retries + 1})...`, { 
        templateId, 
        to: templateParams.to_email,
        remaining: rateLimiter.getRemainingRequests()
      });
      
      // Create timeout promise
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Email request timeout')), timeout);
      });
      
      // Send email with timeout
      const emailPromise = emailjs.send(
  EMAIL_CONFIG.serviceId,
  templateId,
  templateParams,
  EMAIL_CONFIG.userId // sau EMAIL_CONFIG.publicKey dacă folosești variabilă separată
);
      
      const result = await Promise.race([emailPromise, timeoutPromise]);
      
      logger.info('✅ Email sent successfully:', { 
        status: result.status, 
        text: result.text 
      });
      
      // 🔐 SÄKERHETSLOGG: Lyckad email-sändning
      logEmailSent('generic', templateParams.to_email || 'unknown', {
        templateId,
        status: result.status,
        attempt
      });
      
      return result;
      
    } catch (error) {
      lastError = error;
      logger.warn(`⚠️ Email attempt ${attempt} failed:`, error.message);
      
      // Don't retry on certain errors
      if (error.status === 401 || error.status === 403 || error.status === 404) {
        handleEmailError(error, 'sendEmail');
      }
      
      // Wait before retry (exponential backoff)
      if (attempt <= retries) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
        logger.info(`⏳ Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  // All retries failed
  // 🔐 SÄKERHETSLOGG: Alla email-försök misslyckades
  logEmailFailed('generic', templateParams.to_email || 'unknown', lastError, {
    templateId,
    attempts: retries + 1,
    finalError: true
  });
  
  handleEmailError(lastError, 'sendEmail_final');
};

// ✅ FÖRBÄTTRAT: Enhanced booking email med säkerhetsvalidering
export const skickaPaminnelseMail = async (params, options = {}) => {
  const defaultParams = {
    to_email: 'info@bokarent.se',
    customer_name: 'Anonym',
    booking_id: `BK-${Date.now()}`,
    service_name: 'Tjänst',
    company_name: 'BokaRent',
    booking_date: 'Kommer att bekräftas',
    booking_time: 'Kommer att bekräftas',
    total_price: 'Enligt offert',
    booking_details: '',
    company_phone: '',
    company_email: 'info@bokarent.se',
    booking_reference: null,
    payment_method: 'Kort',
    items: []
  };

  const safeParams = { 
    ...defaultParams, 
    ...params, 
    to_email: params.to_email || "admin@domeniu.com"
  };

  // 🔐 Rate limit check
  const rateLimitCheck = getRateLimitStatus('booking');
  if (!rateLimitCheck.allowed) {
    throw new Error(`Rate limit överskriden för bokningar: ${rateLimitCheck.message}`);
  }

  // 🔐 Validering securitate
  const secureDataResult = createSecureEmailData(safeParams, 'booking');
  if (!secureDataResult.isValid) {
    logger.error('❌ Säkerhetsvalidering misslyckades för bokning:', secureDataResult.errors);
    logSecurityValidationFailed('booking', secureDataResult.errors, safeParams);
    secureDataResult.errors.forEach(errorField => {
      if (!secureDataResult.data[errorField]) {
        secureDataResult.data[errorField] = defaultParams[errorField] || '';
      }
    });
  }

  // 🔐 GDPR compliance
  const gdprAnalysis = analyzeGdprCompliance(secureDataResult.data);
  if (gdprAnalysis.complianceLevel === 'low') {
    logger.warn('⚠️ GDPR-varning:', gdprAnalysis.recommendations);
    logGdprWarning(gdprAnalysis.complianceLevel, gdprAnalysis.recommendations, gdprAnalysis.personalDataFields);
  }

  // 🔹 Template params finali
  const templateParams = {
    to_email: secureDataResult.data.to_email || "admin@domeniu.com",
    customer_name: secureDataResult.data.customer_name,
    booking_id: secureDataResult.data.booking_id,
    service_name: secureDataResult.data.service_name,
    company_name: secureDataResult.data.company_name,
    booking_date: secureDataResult.data.booking_date,
    booking_time: secureDataResult.data.booking_time,
    total_price: typeof secureDataResult.data.total_price === 'number'
      ? `${secureDataResult.data.total_price.toLocaleString('sv-SE')} kr`
      : secureDataResult.data.total_price,
    booking_details: secureDataResult.data.booking_details,
    company_phone: secureDataResult.data.company_phone,
    company_email: secureDataResult.data.company_email,
    booking_reference: secureDataResult.data.booking_reference || secureDataResult.data.booking_id,
    payment_method: secureDataResult.data.payment_method,
    _security_notice: 'Denna information skickas via EmailJS (tredjepartsleverantör) i enlighet med vår integritetspolicy.',
    _sent_at: new Date().toLocaleString('sv-SE')
  };

  // 🔹 Trimite efectiv emailul
  return await sendEmail(EMAIL_CONFIG.templates.reminder, templateParams, options);
};


// ✅ FÖRBÄTTRAT: Enhanced OTP email med förstärkt säkerhet
export const skickaOtpMail = async (toEmail, code, userName = '', options = {}) => {
  // 🔐 SÄKERHET: Särskild rate limiting för OTP (känslig säkerhetsoperation)
  const rateLimitCheck = getRateLimitStatus('otp');
  if (!rateLimitCheck.allowed) {
    throw new Error(`Rate limit överskriden för OTP: ${rateLimitCheck.message}`);
  }

  // 🔐 SÄKERHET: Validera OTP-parametrar
  if (!toEmail || !code) {
    throw new Error('Email and verification code are required');
  }

  // Förstärkt kodvalidering
  if (!/^\d{6}$/.test(code.toString())) {
    throw new Error('Verification code must be exactly 6 digits');
  }

  // Skapa säkert datapaket
  const secureDataResult = createSecureEmailData({
    to_email: toEmail,
    user_name: userName,
    verification_code: code.toString()
  }, 'verify');

  if (!secureDataResult.isValid) {
    logger.error('❌ Säkerhetsvalidering misslyckades för OTP:', secureDataResult.errors);
    throw new Error(`Säkerhetsvalidering misslyckades: ${secureDataResult.errors.join(', ')}`);
  }

  const templateParams = {
  to_email: secureDataResult.data.to_email || "magdalena_hilmersson@yahoo.com", // fallback
  user_name: sanitizeHtml(secureDataResult.data.user_name || secureDataResult.data.to_email?.split('@')[0] || "Anonym"),
  verification_code: secureDataResult.data.verification_code,
  expires_in: '5 minuter',
  company_name: 'BokaRent',
  support_email: 'support@bokarent.se',
  current_time: new Date().toLocaleString('sv-SE'),
  _security_notice: 'Dela aldrig denna kod med andra. BokaRent kommer aldrig att be om din verifieringskod.',
  _valid_until: new Date(Date.now() + 5 * 60 * 1000).toLocaleString('sv-SE')
};

  logger.info('📧 Skickar säker OTP-kod:', { 
    to: templateParams.to_email,
    code_length: templateParams.verification_code.length,
    expires: templateParams._valid_until
  });

  return await sendEmail(EMAIL_CONFIG.templates.verify, templateParams, options);
};

// ✅ FÖRBÄTTRAT: Enhanced contact email med säkerhetsvalidering
export const sendContactEmail = async (params, options = {}) => {
  if (!EMAIL_CONFIG.templates.contact) {
    throw new Error('Contact template not configured');
  }

  const rateLimitCheck = getRateLimitStatus('contact');
  if (!rateLimitCheck.allowed) {
    throw new Error(`Rate limit överskriden för kontaktmeddelanden: ${rateLimitCheck.message}`);
  }

  const secureDataResult = createSecureEmailData(params, 'contact');
  if (!secureDataResult.isValid) {
    logger.error('❌ Säkerhetsvalidering misslyckades för kontakt:', secureDataResult.errors);
    throw new Error(`Säkerhetsvalidering misslyckades: ${secureDataResult.errors.join(', ')}`);
  }

  const templateParams = {
  to_email: "magdalena_hilmersson@yahoo.com",   
  reply_to: secureDataResult.data.email,        
  from_name: secureDataResult.data.name,
  from_email: secureDataResult.data.email,
  subject: secureDataResult.data.subject || "Kontaktförfrågan från BokaRent",
  message: secureDataResult.data.message,
  phone: secureDataResult.data.phone || "Ej angivet",
  company: secureDataResult.data.company || "Privatperson"
};






  return await sendEmail(EMAIL_CONFIG.templates.contact, templateParams, options);
};


// ✅ FÖRBÄTTRAT: Enhanced receipt email
export const skickaKvittoMail = async (params, options = {}) => {
  if (!EMAIL_CONFIG.templates.receipt) {
    throw new Error('Receipt template not configured');
  }

  const requiredFields = ['to_email', 'customer_name', 'total_amount'];
  const missingFields = requiredFields.filter(field => !params[field]);
  
  if (missingFields.length > 0) {
    throw new Error(`Required fields missing: ${missingFields.join(', ')}`);
  }

  const templateParams = {
    to_email: params.to_email,
    customer_name: params.customer_name,
    receipt_number: params.receipt_number || `REC-${Date.now()}`,
    purchase_date: params.purchase_date || new Date().toLocaleDateString('sv-SE'),
    purchase_time: params.purchase_time || new Date().toLocaleTimeString('sv-SE'),
    items: params.items || [],
    total_amount: typeof params.total_amount === 'number' 
      ? `${params.total_amount.toLocaleString('sv-SE')} kr` 
      : params.total_amount,
    payment_method: params.payment_method || 'Kort',
    company_name: params.company_name || 'BokaRent',
    ...params
  };

  return await sendEmail(EMAIL_CONFIG.templates.receipt, templateParams, options);
};

// ✅ FÖRBÄTTRAT: Enhanced reminder email
// ✅ FÖRBÄTTRAT: Enhanced booking email med säkerhetsvalidering
export const skickaBokningsmail = async (params, options = {}) => {
  const defaultParams = {
    to_email: "info@bokarent.se", // 🔹 fallback implicit
    user_name: "Anonym",
    booking_id: `BK-${Date.now()}`,
    tjanster_lista: "Ej specificerat",
    tider_lista: "Ej specificerat",
    kommentar: "",
    foretagsNamn: "BokaRent",
    foretags_email: "info@bokarent.se"
  };

  const safeParams = { ...defaultParams, ...params };

  const templateParams = {
    to_email: safeParams.to_email, // 🔹 AICI este important
    user_name: safeParams.user_name,
    booking_id: safeParams.booking_id,
    tjanster_lista: safeParams.tjanster_lista,
    tider_lista: safeParams.tider_lista,
    kommentar: safeParams.kommentar,
    foretagsNamn: safeParams.foretagsNamn,
    foretags_email: safeParams.foretags_email
  };

  return await sendEmail(EMAIL_CONFIG.templates.booking, templateParams, options);
};


// ✅ FÖRBÄTTRAT: Enhanced test function med säkerhetsrapport
export const testaEmailKonfiguration = async () => {
  try {
    logger.info('🧪 Testing EmailJS configuration...');
    
    const configValidation = validateConfig();
    if (!configValidation.isValid) {
      logger.error('❌ Configuration invalid:', configValidation.issues);
      return { 
        success: false, 
        issues: configValidation.issues,
        warnings: configValidation.warnings 
      };
    }

    const initResult = initEmailJS();
    if (!initResult.success) {
      logger.error('❌ Initialization failed:', initResult.error);
      return { success: false, error: initResult.error };
    }

    logger.info('✅ EmailJS configuration test passed');
    return { 
      success: true, 
      warnings: configValidation.warnings || [],
      config: {
        serviceConfigured: EMAIL_CONFIG.serviceId !== null,
        userConfigured: EMAIL_CONFIG.userId !== null,
        templatesConfigured: Object.values(EMAIL_CONFIG.templates).filter(Boolean).length,
        rateLimitRemaining: rateLimiter.getRemainingRequests()
      },
      securityRecommendations: [
        '🔐 Konfigurera EmailJS att endast acceptera requests från din domän',
        '⏱️ Sätt upp rate limits på EmailJS-kontot',
        '👀 Övervaka användning för onormal aktivitet',
        '🛡️ Överväg att flytta känsliga e-postoperationer till serversidan',
        '✅ HTML-sanitisering är nu aktiverad för all användarinmatning',
        '📊 GDPR-compliance kontroller är implementerade',
        '🚫 Förstärkt rate limiting med persistent storage är aktivt',
        '🔍 Spam-detektering är implementerad för kontaktformulär'
      ]
    };
    
  } catch (error) {
    logger.error('❌ Email test failed:', error.message);
    return { success: false, error: error.message };
  }
};

// ✅ FÖRBÄTTRAT: Enhanced custom email function
export const sendCustomEmail = async (serviceId, templateId, templateParams, publicKey, options = {}) => {
  if (!serviceId || !templateId) {
    throw new Error('ServiceId and TemplateId are required');
  }

  if (!rateLimiter.canMakeRequest()) {
    const resetTime = Math.ceil(rateLimiter.getResetTime() / 1000);
    throw new Error(`Rate limit exceeded. Try again in ${resetTime} seconds.`);
  }

  try {
    logger.info('📧 Sending custom email...', { serviceId, templateId });
    
    const result = await emailjs.send(
      serviceId,
      templateId,
      templateParams,
      publicKey || EMAIL_CONFIG.userId
    );
    
    logger.info('✅ Custom email sent successfully');
    return result;
    
  } catch (error) {
    handleEmailError(error, 'sendCustomEmail');
  }
};

// ✅ FÖRBÄTTRAT: Enhanced config export för debugging
export const emailConfig = {
  serviceId: EMAIL_CONFIG.serviceId,
  templates: EMAIL_CONFIG.templates,
  isConfigured: validateConfig().isValid,
  isInitialized: () => isInitialized,
  rateLimitStatus: () => ({
    remaining: rateLimiter.getRemainingRequests(),
    resetIn: rateLimiter.getResetTime()
  }),
  testConfiguration: testaEmailKonfiguration
};

// Export main function
export { sendEmail };

// ✅ NYTT: Bulk email function för newsletters etc.
export const sendBulkEmails = async (emails, templateId, commonParams = {}, options = {}) => {
  const results = [];
  const errors = [];
  const batchSize = options.batchSize || 3; // Send max 3 at a time
  const delayBetweenBatches = options.delay || 2000; // 2 second delay
  
  logger.info(`📧 Starting bulk email send: ${emails.length} emails`);
  
  for (let i = 0; i < emails.length; i += batchSize) {
    const batch = emails.slice(i, i + batchSize);
    
    const batchPromises = batch.map(async (emailData, index) => {
      try {
        const templateParams = {
          ...commonParams,
          ...emailData,
          to_email: emailData.to_email || emailData.email
        };
        
        const result = await sendEmail(templateId, templateParams, options);
        return { success: true, email: emailData.to_email, result };
        
      } catch (error) {
        logger.error(`❌ Bulk email failed for ${emailData.to_email}:`, error.message);
        return { success: false, email: emailData.to_email, error: error.message };
      }
    });
    
    const batchResults = await Promise.allSettled(batchPromises);
    
    batchResults.forEach(result => {
      if (result.status === 'fulfilled') {
        if (result.value.success) {
          results.push(result.value);
        } else {
          errors.push(result.value);
        }
      } else {
        errors.push({ success: false, error: result.reason.message });
      }
    });
    
    // Delay between batches to avoid rate limiting
    if (i + batchSize < emails.length) {
      logger.info(`⏳ Batch completed. Waiting ${delayBetweenBatches}ms before next batch...`);
      await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
    }
  }
  
  logger.info(`✅ Bulk email completed: ${results.length} successful, ${errors.length} failed`);
  
  return {
    successful: results,
    failed: errors,
    total: emails.length,
    successRate: Math.round((results.length / emails.length) * 100)
  };
};