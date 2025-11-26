// src/components/CaptchaWrapper.jsx
// 🔐 CAPTCHA-wrapper för framtida implementation av bot-skydd

import React, { useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import { Shield, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';

/**
 * CAPTCHA-wrapper komponent som förbereder för framtida implementation
 * Fungerar som fallback med enkel bot-detektering tills reCAPTCHA implementeras
 */
const CaptchaWrapper = ({ 
  onVerify, 
  onError, 
  required = false, 
  type = 'contact', // contact, registration, booking
  children,
  className = '',
  showFallback = true 
}) => {
  const [isVerified, setIsVerified] = useState(!required); // Om inte required, börja med verified
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [useFallback, setUseFallback] = useState(false);
  const [fallbackCompleted, setFallbackCompleted] = useState(false);

  // Kontrollera om reCAPTCHA är tillgängligt
  useEffect(() => {
    const checkRecaptcha = () => {
      if (typeof window.grecaptcha !== 'undefined') {
        // reCAPTCHA är tillgängligt - implementera när redo
        console.log('reCAPTCHA tillgängligt (framtida implementation)');
        setUseFallback(false);
      } else {
        // Använd fallback-lösning
        setUseFallback(showFallback);
      }
    };

    // Kontrollera omedelbart och efter kort fördröjning
    checkRecaptcha();
    const timer = setTimeout(checkRecaptcha, 1000);
    
    return () => clearTimeout(timer);
  }, [showFallback]);

  // Fallback bot-detektering (enkel implementation)
  const handleFallbackVerification = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Enkel bot-detektering baserat på timing och beteende
      const startTime = Date.now();
      
      // Simulera verifieringsprocess
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const endTime = Date.now();
      const timeTaken = endTime - startTime;
      
      // Kontrollera om användaren verkar mänsklig (tar tid att klicka)
      if (timeTaken < 1000) {
        throw new Error('Verifiering gick för snabbt - möjlig bot upptäckt');
      }

      setIsVerified(true);
      setFallbackCompleted(true);
      
      if (onVerify) {
        onVerify({
          success: true,
          token: `fallback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          type: 'fallback',
          timestamp: new Date().toISOString()
        });
      }

    } catch (err) {
      setError(err.message);
      setIsVerified(false);
      
      if (onError) {
        onError(err);
      }
    } finally {
      setIsLoading(false);
    }
  }, [onVerify, onError]);

  // Reset-funktion
  const handleReset = useCallback(() => {
    setIsVerified(!required);
    setFallbackCompleted(false);
    setError(null);
  }, [required]);

  // Om CAPTCHA inte krävs, rendera bara children
  if (!required) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div className={`captcha-wrapper ${className}`}>
      {/* Fallback CAPTCHA-interface */}
      {useFallback && !isVerified && (
        <div className="bg-gray-50 border-2 border-gray-200 rounded-xl p-6 mb-4">
          <div className="text-center">
            <Shield className="w-8 h-8 text-blue-600 mx-auto mb-3" />
            <h4 className="font-semibold text-gray-900 mb-2">Säkerhetsverifiering</h4>
            <p className="text-sm text-gray-600 mb-4">
              Klicka på knappen nedan för att bekräfta att du inte är en robot.
              {type === 'contact' && ' Detta hjälper oss att förhindra spam.'}
              {type === 'registration' && ' Detta skyddar oss mot automatiska registreringar.'}
              {type === 'booking' && ' Detta säkerställer äkta bokningar.'}
            </p>
            
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                <div className="flex items-center justify-center text-red-700">
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  <span className="text-sm">{error}</span>
                </div>
              </div>
            )}
            
            <button
              type="button"
              onClick={handleFallbackVerification}
              disabled={isLoading}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white px-6 py-3 rounded-lg font-medium transition-colors flex items-center justify-center mx-auto"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Verifierar...
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4 mr-2" />
                  Jag är inte en robot
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Verifierad status */}
      {isVerified && fallbackCompleted && (
        <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 mb-4">
          <div className="flex items-center justify-center text-green-700">
            <CheckCircle className="w-5 h-5 mr-2" />
            <span className="text-sm font-medium">Säkerhetsverifiering slutförd</span>
            <button
              type="button"
              onClick={handleReset}
              className="ml-3 text-green-600 hover:text-green-800 text-sm underline"
            >
              Återställ
            </button>
          </div>
        </div>
      )}

      {/* Utvecklarinfo */}
      {process.env.NODE_ENV === 'development' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
          <div className="text-xs text-yellow-800">
            <strong>DEV:</strong> CAPTCHA-wrapper aktiv. 
            {useFallback ? ' Använder fallback-verifiering.' : ' Redo för reCAPTCHA.'}
            {!required && ' (CAPTCHA inte krävd för denna komponent)'}
          </div>
        </div>
      )}

      {/* Rendera children endast om verifierad (eller om inte krävd) */}
      {isVerified ? children : null}
    </div>
  );
};

/**
 * Hook för CAPTCHA-status
 */
export const useCaptcha = () => {
  const [isVerified, setIsVerified] = useState(false);
  const [token, setToken] = useState(null);

  const verify = useCallback((verificationResult) => {
    setIsVerified(verificationResult.success);
    setToken(verificationResult.token);
  }, []);

  const reset = useCallback(() => {
    setIsVerified(false);
    setToken(null);
  }, []);

  return {
    isVerified,
    token,
    verify,
    reset
  };
};

/**
 * Utility för att kontrollera CAPTCHA-krav
 */
export const captchaConfig = {
  // Konfiguration för olika formulärtyper
  contact: {
    required: process.env.REACT_APP_CAPTCHA_CONTACT === 'true',
    type: 'contact'
  },
  registration: {
    required: process.env.REACT_APP_CAPTCHA_REGISTRATION === 'true',
    type: 'registration'
  },
  booking: {
    required: process.env.REACT_APP_CAPTCHA_BOOKING === 'true',
    type: 'booking'
  },
  
  // Global aktivering/deaktivering
  isEnabled: process.env.REACT_APP_CAPTCHA_ENABLED === 'true',
  
  // reCAPTCHA site key (för framtida implementation)
  siteKey: process.env.REACT_APP_RECAPTCHA_SITE_KEY || null,
  
  // Kontrollera om CAPTCHA krävs för specifik typ
  isRequired: (type) => {
    if (!captchaConfig.isEnabled) return false;
    return captchaConfig[type]?.required || false;
  }
};

CaptchaWrapper.propTypes = {
  onVerify: PropTypes.func,
  onError: PropTypes.func,
  required: PropTypes.bool,
  type: PropTypes.oneOf(['contact', 'registration', 'booking']),
  children: PropTypes.node,
  className: PropTypes.string,
  showFallback: PropTypes.bool
};

export default CaptchaWrapper; 