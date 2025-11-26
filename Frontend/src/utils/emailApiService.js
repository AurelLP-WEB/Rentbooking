// 🔐 SÄKER EMAIL API SERVICE
// Ersätter EmailJS med säkra backend-endpoints

import { auth } from '../firebase';
import { debug, warn, error as logError, info } from './logger';

// ✅ SÄKERHET: Backend API-konfiguration
const API_CONFIG = {
  baseUrl: process.env.REACT_APP_API_URL || 'http://localhost:5000',
  endpoints: {
    otp: '/api/emails/send-otp',
    booking: '/api/emails/send-booking-confirmation', 
    contact: '/api/emails/send-contact',
    receipt: '/api/emails/send-receipt'
  },
  timeout: 30000, // 30 sekunder
  retries: 2
};

// ✅ SÄKERHET: HTTP-klient med authentication
const createAuthenticatedRequest = async (endpoint, data, requireAuth = true) => {
  const url = `${API_CONFIG.baseUrl}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json'
  };
  
  // Lägg till authentication token om krävs
  if (requireAuth) {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Användaren måste vara inloggad för denna operation');
    }
    
    try {
      const token = await user.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch (error) {
      logError('Failed to get auth token:', error);
      throw new Error('Kunde inte hämta authentication token');
    }
  }
  
  debug('Making API request:', { url, hasAuth: requireAuth, dataKeys: Object.keys(data) });
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.timeout);
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(data),
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    const result = await response.json();
    
    if (!response.ok) {
      throw new Error(result.error || `HTTP ${response.status}`);
    }
    
    info('Email API success:', { endpoint, status: response.status });
    return result;
    
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error.name === 'AbortError') {
      throw new Error('Request timeout - försök igen');
    }
    
    logError('Email API error:', { endpoint, error: error.message });
    throw error;
  }
};

// ✅ FÖRBÄTTRAT: Retry-logik för email-operationer
const withRetry = async (operation, maxRetries = API_CONFIG.retries) => {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    try {
      debug(`Email operation attempt ${attempt}/${maxRetries + 1}`);
      return await operation();
    } catch (error) {
      lastError = error;
      
      // Retry inte för vissa fel-typer
      if (error.message.includes('Validering misslyckades') || 
          error.message.includes('Ingen behörighet') ||
          error.message.includes('SPAM_DETECTED') ||
          error.message.includes('RATE_LIMIT_EXCEEDED')) {
        throw error;
      }
      
      if (attempt <= maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
        warn(`Email attempt ${attempt} failed, retrying in ${delay}ms:`, error.message);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError;
};

// 🔐 OTP Email (Ersätter skickaOtpMail)
export const sendOtpEmail = async (toEmail, verificationCode, userName = '') => {
  if (!toEmail || !verificationCode) {
    throw new Error('Email och verifieringskod krävs');
  }
  
  // Validera OTP-format
  if (!/^\d{6}$/.test(verificationCode.toString())) {
    throw new Error('Verifieringskod måste vara 6 siffror');
  }
  
  const data = {
    to_email: toEmail,
    verification_code: verificationCode.toString(),
    user_name: userName || toEmail.split('@')[0]
  };
  
  return withRetry(() => 
    createAuthenticatedRequest(API_CONFIG.endpoints.otp, data, false)
  );
};

// 🔐 Booking Confirmation (Ersätter skickaBokningsmail)
export const sendBookingConfirmation = async (bookingData) => {
  const {
    to_email,
    customer_name,
    booking_id,
    service_name,
    company_name,
    booking_date,
    booking_time,
    total_price,
    booking_details,
    company_phone,
    company_email
  } = bookingData;
  
  if (!to_email || !booking_id || !service_name || !customer_name) {
    throw new Error('Obligatoriska fält saknas för bokningsbekräftelse');
  }
  
  const data = {
    to_email,
    customer_name,
    booking_id,
    service_name,
    company_name: company_name || 'BokaRent',
    booking_date: booking_date || 'Kommer att bekräftas',
    booking_time: booking_time || 'Kommer att bekräftas', 
    total_price: total_price ? `${total_price.toLocaleString('sv-SE')} kr` : 'Enligt offert',
    booking_details: booking_details || '',
    company_phone: company_phone || '',
    company_email: company_email || ''
  };
  
  return withRetry(() => 
    createAuthenticatedRequest(API_CONFIG.endpoints.booking, data, true)
  );
};

// 🔐 Contact Form (Ersätter sendContactEmail)
export const sendContactForm = async (contactData) => {
  const {
    from_name,
    from_email,
    subject,
    message,
    phone,
    company
  } = contactData;
  
  if (!from_name || !from_email || !message) {
    throw new Error('Namn, email och meddelande krävs');
  }
  
  if (message.length < 10) {
    throw new Error('Meddelandet måste vara minst 10 tecken');
  }
  
  if (message.length > 2000) {
    throw new Error('Meddelandet får vara max 2000 tecken');
  }
  
  const data = {
    from_name,
    from_email,
    subject: subject || 'Kontaktförfrågan från BokaRent',
    message,
    phone: phone || '',
    company: company || ''
  };
  
  return withRetry(() => 
    createAuthenticatedRequest(API_CONFIG.endpoints.contact, data, false)
  );
};

// 🔐 Receipt Email (Ny funktionalitet)
export const sendReceipt = async (receiptData) => {
  const {
    to_email,
    customer_name,
    booking_id,
    items,
    total_amount,
    payment_method,
    transaction_id
  } = receiptData;
  
  if (!to_email || !booking_id || !items || !Array.isArray(items)) {
    throw new Error('Obligatoriska fält saknas för kvitto');
  }
  
  const data = {
    to_email,
    customer_name: customer_name || 'Kund',
    booking_id,
    items,
    total_amount: total_amount || 0,
    payment_method: payment_method || 'Kort',
    transaction_id: transaction_id || ''
  };
  
  return withRetry(() => 
    createAuthenticatedRequest(API_CONFIG.endpoints.receipt, data, true)
  );
};

// ✅ KOMPATIBILITET: Legacy-support för befintlig kod
// Dessa funktioner mappar till de nya säkra API:erna

// Ersätter emailService.skickaOtpMail
export const skickaOtpMail = sendOtpEmail;

// Ersätter emailService.skickaBokningsmail  
export const skickaBokningsmail = sendBookingConfirmation;

// Ersätter emailService.sendContactEmail
export const sendContactEmail = sendContactForm;

// ✅ KONFIGURATION: API status och diagnostik
export const getApiStatus = async () => {
  try {
    const response = await fetch(`${API_CONFIG.baseUrl}/api/health`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' }
    });
    
    return {
      available: response.ok,
      status: response.status,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    return {
      available: false,
      error: error.message,
      timestamp: new Date().toISOString()
    };
  }
};

// ✅ MIGRATION: Testfunktion för att verifiera API-integration
export const testEmailApi = async () => {
  try {
    info('🧪 Testar email API-integration...');
    
    const apiStatus = await getApiStatus();
    if (!apiStatus.available) {
      throw new Error(`API inte tillgängligt: ${apiStatus.error || 'Unknown error'}`);
    }
    
    info('✅ Email API-test lyckades');
    return {
      success: true,
      message: 'Email API är tillgängligt och redo',
      apiStatus,
      endpoints: Object.keys(API_CONFIG.endpoints),
      config: {
        baseUrl: API_CONFIG.baseUrl,
        timeout: API_CONFIG.timeout,
        retries: API_CONFIG.retries
      }
    };
    
  } catch (error) {
    logError('❌ Email API-test misslyckades:', error);
    return {
      success: false,
      error: error.message,
      recommendation: 'Kontrollera att backend-servern körs och API_URL är korrekt konfigurerad'
    };
  }
};

// ✅ EXPORT: Huvudexport för den nya säkra email-servicen
export default {
  // Nya säkra funktioner
  sendOtpEmail,
  sendBookingConfirmation,
  sendContactForm,
  sendReceipt,
  
  // Legacy-kompatibilitet
  skickaOtpMail,
  skickaBokningsmail,
  sendContactEmail,
  
  // Diagnostik
  getApiStatus,
  testEmailApi,
  
  // Konfiguration
  config: API_CONFIG
}; 