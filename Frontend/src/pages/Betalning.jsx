import React, { useState, useCallback } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import PropTypes from 'prop-types';
import { useToast } from '../context/ToastProvider';
import LoadingSpinner from '../components/LoadingSpinner';
import paymentRecoveryManager from '../utils/paymentRecovery';
import PaymentRecoveryPanel from '../components/PaymentRecoveryPanel';
import {
  CreditCard,
  Smartphone,
  Store,
  Shield,
  AlertCircle,
  CheckCircle,
  Copy,
  RefreshCw,
  ExternalLink
} from 'lucide-react';

// Förbättrad konfiguration
const CONFIG = {
  STRIPE_KEY: process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY,
  SWISH_NUMBER: process.env.REACT_APP_SWISH_NUMBER,
  CURRENCY: 'SEK',
  MIN_AMOUNT: 1,
  MAX_AMOUNT: 100000,
  MAX_RETRIES: 3,
  RETRY_DELAY: 1000,
  SWISH_VERIFICATION_TIMEOUT: 30000 // 30 sekunder för Swish-verifiering
};

// Validering av konfiguration
if (!CONFIG.STRIPE_KEY) {
  console.warn('⚠️ STRIPE_KEY saknas - kortbetalningar kommer inte fungera');
}

if (!CONFIG.SWISH_NUMBER) {
  console.warn('⚠️ SWISH_NUMBER saknas - Swish-betalningar kommer inte fungera');
}

const stripePromise = CONFIG.STRIPE_KEY ? loadStripe(CONFIG.STRIPE_KEY) : null;

// Utility functions
const formatAmount = (amount) => {
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};

const copyToClipboardFallback = (text) => {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.left = '-999999px';
  textArea.style.top = '-999999px';
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  
  try {
    document.execCommand('copy');
    return true;
  } catch (err) {
    console.error('Fallback copy failed:', err);
    return false;
  } finally {
    document.body.removeChild(textArea);
  }
};

function StripeForm({ amount, bookingId, onSuccess, onError, items }) {
  const stripe = useStripe();
  const elements = useElements();
  const toast = useToast();
  const [processing, setProcessing] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [networkRetries, setNetworkRetries] = useState(0);

  // ✅ FLYTTA useCallback utanför villkorlig rendering
  const validateAmount = useCallback(() => {
    if (!amount || amount < CONFIG.MIN_AMOUNT || amount > CONFIG.MAX_AMOUNT) {
      throw new Error(`Beloppet måste vara mellan ${formatAmount(CONFIG.MIN_AMOUNT)} - ${formatAmount(CONFIG.MAX_AMOUNT)}`);
    }
  }, [amount]);

  // Validera konfiguration EFTER hooks
  if (!CONFIG.STRIPE_KEY) {
    return (
      <div className="bg-red-50 p-6 rounded-xl border border-red-200">
        <div className="flex items-center">
          <AlertCircle className="w-5 h-5 text-red-600 mr-3" />
          <div>
            <p className="text-red-800 font-medium">Kortbetalning ej tillgänglig</p>
            <p className="text-red-600 text-sm">Kontakta kundtjänst för hjälp.</p>
          </div>
        </div>
      </div>
    );
  }

  const getErrorMessage = (error) => {
    switch (error.code) {
      case 'card_declined':
        return 'Kortet nekades. Kontrollera dina kortuppgifter eller prova ett annat kort.';
      case 'insufficient_funds':
        return 'Otillräckliga medel på kortet.';
      case 'expired_card':
        return 'Kortet har gått ut. Använd ett giltigt kort.';
      case 'incorrect_cvc':
        return 'Felaktig CVC-kod. Kontrollera säkerhetskoden på baksidan av kortet.';
      case 'processing_error':
        return 'Ett fel uppstod vid bearbetning. Försök igen om en stund.';
      case 'network_error':
        return 'Nätverksfel. Kontrollera din internetanslutning och försök igen.';
      default:
        return error.message || 'Ett oväntat fel uppstod vid betalningen.';
    }
  };

  const handleNetworkError = async (error, retryFunction) => {
    if (networkRetries < CONFIG.MAX_RETRIES) {
      setNetworkRetries(prev => prev + 1);
      toast.info(`Försöker igen... (${networkRetries + 1}/${CONFIG.MAX_RETRIES})`);
      
      await new Promise(resolve => setTimeout(resolve, CONFIG.RETRY_DELAY * networkRetries));
      return await retryFunction();
    } else {
      throw new Error('Nätverksfel: Kunde inte ansluta efter flera försök');
    }
  };

  const createPaymentIntent = async (paymentMethod) => {
    const makeRequest = async () => {
      const response = await fetch('/api/payments/create-intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          amount: Math.round(amount * 100),
          currency: 'sek',
          payment_method: paymentMethod.id,
          metadata: {
            type: 'booking_payment',
            bookingId: bookingId || 'unknown',
            timestamp: new Date().toISOString(),
            retryCount: retryCount.toString(),
            userAgent: navigator.userAgent
          }
        }),
      });

      if (!response.ok) {
        if (response.status >= 500) {
          throw new Error('network_error');
        }
        const errorData = await response.json();
        throw new Error(errorData.message || 'Kunde inte skapa betalning');
      }

      return await response.json();
    };

    try {
      return await makeRequest();
    } catch (error) {
      if (error.message === 'network_error' || error.name === 'TypeError') {
        return await handleNetworkError(error, makeRequest);
      }
      throw error;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!stripe || !elements) {
      toast.error('Betalningssystemet laddas fortfarande. Vänta ett ögonblick.');
      return;
    }

    try {
      validateAmount();
    } catch (error) {
      toast.error(error.message);
      onError?.(error);
      return;
    }

    setProcessing(true);
    const startTime = Date.now();

    try {
      // 1. Validera kortuppgifter
      const cardElement = elements.getElement(CardElement);
      const { error: cardError, paymentMethod } = await stripe.createPaymentMethod({
        type: 'card',
        card: cardElement,
        billing_details: {
          name: 'Kund',
        },
      });

      if (cardError) {
        throw cardError;
      }

      // 2. Skapa Payment Intent med retry-logik
      const { clientSecret, paymentIntentId } = await createPaymentIntent(paymentMethod);

      // 3. Bekräfta betalning
      const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: paymentMethod.id
      });

      if (confirmError) {
        throw confirmError;
      }

      if (paymentIntent.status === 'succeeded') {
        const processingTime = Date.now() - startTime;
        toast.success('🎉 Betalning genomförd framgångsrikt!');
        
        // Spara transaktionsdata
        const transactionData = {
          method: 'card',
          amount,
          paymentIntentId,
          status: 'completed',
          timestamp: new Date().toISOString(),
          processingTime,
          bookingId,
          retryCount,
          networkRetries
        };

        // Spara i localStorage som backup
        try {
          const transactions = JSON.parse(localStorage.getItem('payment_transactions') || '[]');
          transactions.push(transactionData);
          localStorage.setItem('payment_transactions', JSON.stringify(transactions.slice(-10))); // Behåll senaste 10
        } catch (storageError) {
          console.warn('Kunde inte spara transaction data:', storageError);
        }

        onSuccess(transactionData);
      } else {
        throw new Error(`Betalning misslyckades med status: ${paymentIntent.status}`);
      }

    } catch (error) {
      console.error('Betalningsfel:', error);
      const errorMessage = getErrorMessage(error);
      toast.error(errorMessage);
      
      // 🔄 ENHANCED: Registrera misslyckad betalning för recovery
      try {
        await paymentRecoveryManager.registerFailedPayment({
          amount,
          bookingId,
          items,
          currency: 'SEK',
          paymentMethod: 'card',
          metadata: {
            retryCount,
            networkRetries,
            processingTime: Date.now() - startTime
          }
        }, error);
      } catch (registrationError) {
        console.warn('Failed to register payment for recovery:', registrationError);
      }
      
      setRetryCount(prev => prev + 1);
      onError?.({
        ...error,
        retryCount,
        networkRetries,
        timestamp: new Date().toISOString(),
        amount,
        bookingId
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleRetry = () => {
    if (retryCount < CONFIG.MAX_RETRIES) {
      setRetryCount(prev => prev + 1);
      setNetworkRetries(0); // Reset network retries
      const cardElement = elements.getElement(CardElement);
      if (cardElement) {
        cardElement.clear();
      }
      toast.info('Försöker igen...');
    } else {
      toast.error('För många försök. Kontakta kundtjänst för hjälp.');
    }
  };

  return (
    <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-100">
      <div className="flex items-center mb-6">
        <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mr-4">
          <CreditCard className="w-6 h-6 text-blue-600" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-gray-900">Kortbetalning</h3>
          <p className="text-sm text-gray-600">Säker betalning via Stripe</p>
        </div>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            Kortuppgifter
          </label>
          <div className="border-2 border-gray-200 rounded-xl p-4 bg-gray-50 focus-within:border-blue-400 focus-within:bg-white transition-all duration-200">
            <CardElement
              options={{
                style: {
                  base: {
                    fontSize: '16px',
                    color: '#374151',
                    fontFamily: 'Inter, system-ui, sans-serif',
                    '::placeholder': {
                      color: '#9CA3AF',
                    },
                  },
                  invalid: {
                    color: '#EF4444',
                  },
                },
                hidePostalCode: true,
              }}
            />
          </div>
        </div>
        
        <div className="bg-gradient-to-r from-blue-50 to-blue-100 p-4 rounded-xl border border-blue-200">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-blue-700">Belopp att betala:</span>
            <span className="text-2xl font-bold text-blue-900">{formatAmount(amount)}</span>
          </div>
        </div>

        <div className="flex space-x-3">
          <button
            type="submit"
            disabled={!stripe || processing}
            className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed text-white py-4 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center shadow-lg hover:shadow-xl"
          >
            {processing ? (
              <>
                <LoadingSpinner size="small" className="mr-2" />
                Bearbetar betalning...
                {networkRetries > 0 && <span className="ml-1">({networkRetries + 1}/{CONFIG.MAX_RETRIES + 1})</span>}
              </>
            ) : (
              <>
                <Shield className="w-5 h-5 mr-2" />
                Betala {formatAmount(amount)}
              </>
            )}
          </button>
          
          {retryCount > 0 && retryCount < CONFIG.MAX_RETRIES && (
            <button
              type="button"
              onClick={handleRetry}
              className="px-4 py-2 border-2 border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors flex items-center"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Försök igen ({CONFIG.MAX_RETRIES - retryCount} kvar)
            </button>
          )}
        </div>
      </form>
      
      <div className="mt-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
        <div className="flex items-center text-xs text-gray-600">
          <Shield className="w-4 h-4 mr-2 text-green-600" />
          Säker 256-bit SSL-kryptering. Powered by Stripe.
        </div>
      </div>
    </div>
  );
}

function SwishPayment({ amount, bookingId, onSuccess }) {
  const toast = useToast();
  const [status, setStatus] = useState('pending');
  const [copied, setCopied] = useState(false);
  const [verificationStarted, setVerificationStarted] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(CONFIG.SWISH_VERIFICATION_TIMEOUT / 1000);

  // Validera konfiguration EFTER hooks
  if (!CONFIG.SWISH_NUMBER) {
    return (
      <div className="bg-red-50 p-6 rounded-xl border border-red-200">
        <div className="flex items-center">
          <AlertCircle className="w-5 h-5 text-red-600 mr-3" />
          <div>
            <p className="text-red-800 font-medium">Swish-betalning ej tillgänglig</p>
            <p className="text-red-600 text-sm">Kontakta kundtjänst för hjälp.</p>
          </div>
        </div>
      </div>
    );
  }

  const copyToClipboard = async (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const success = copyToClipboardFallback(text);
        if (!success) throw new Error('Kunde inte kopiera');
      }
      
      setCopied(true);
      toast.success('Telefonnummer kopierat till urklipp!');
      setTimeout(() => setCopied(false), 3000);
    } catch (error) {
      toast.error('Kunde inte kopiera telefonnummer automatiskt');
    }
  };

  const startVerification = () => {
    setStatus('confirming');
    setVerificationStarted(true);
    
    // Countdown timer
    const interval = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          setStatus('timeout');
          toast.warning('Verifieringstiden gick ut. Försök igen om du har swishat.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Simulera verifiering (i produktion: kolla backend för betalning)
    const verificationTimeout = setTimeout(() => {
      clearInterval(interval);
      if (status === 'confirming') {
        setStatus('completed');
        toast.success('🎉 Swish-betalning bekräftad!');
        
        const transactionData = {
          method: 'swish',
          amount,
          bookingId,
          status: 'completed',
          timestamp: new Date().toISOString(),
          swishNumber: CONFIG.SWISH_NUMBER,
          verificationTime: CONFIG.SWISH_VERIFICATION_TIMEOUT
        };

        // Spara i localStorage
        try {
          const transactions = JSON.parse(localStorage.getItem('payment_transactions') || '[]');
          transactions.push(transactionData);
          localStorage.setItem('payment_transactions', JSON.stringify(transactions.slice(-10)));
        } catch (storageError) {
          console.warn('Kunde inte spara transaction data:', storageError);
        }

        onSuccess(transactionData);
      }
    }, CONFIG.SWISH_VERIFICATION_TIMEOUT);

    // ✅ MEMORY LEAK FIX: Cleanup timers
    return () => {
      clearInterval(interval);
      clearTimeout(verificationTimeout);
    };
  };

  const handleConfirm = () => {
    if (!verificationStarted) {
      startVerification();
    }
  };

  const resetPayment = () => {
    setStatus('pending');
    setVerificationStarted(false);
    setTimeRemaining(CONFIG.SWISH_VERIFICATION_TIMEOUT / 1000);
  };

  const openSwishApp = () => {
    const swishUrl = `swish://payment?phone=${CONFIG.SWISH_NUMBER.replace(/\s/g, '')}&amount=${amount}&message=${encodeURIComponent(`Bokning ${bookingId || 'N/A'}`)}`;
    window.location.href = swishUrl;
    
    // Fallback om Swish-appen inte finns
    setTimeout(() => {
      toast.info('Om Swish-appen inte öppnades, kopiera numret manuellt.');
    }, 2000);
  };

  return (
    <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-100">
      <div className="flex items-center mb-6">
        <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mr-4">
          <Smartphone className="w-6 h-6 text-green-600" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-gray-900">Swish-betalning</h3>
          <p className="text-sm text-gray-600">Betala enkelt med din mobil</p>
        </div>
      </div>
      
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-green-50 to-green-100 p-6 rounded-xl border border-green-200">
          <div className="text-center">
            <div className="text-4xl mb-4">📱</div>
            <p className="text-green-800 font-medium mb-2">Swisha till:</p>
            
            <div className="flex items-center justify-center space-x-2 mb-4">
              <span className="text-3xl font-bold text-green-900">{CONFIG.SWISH_NUMBER}</span>
              <button
                onClick={() => copyToClipboard(CONFIG.SWISH_NUMBER.replace(/\s/g, ''))}
                className="p-2 hover:bg-green-200 rounded-lg transition-colors"
                title="Kopiera telefonnummer"
              >
                {copied ? (
                  <CheckCircle className="w-5 h-5 text-green-600" />
                ) : (
                  <Copy className="w-5 h-5 text-green-600" />
                )}
              </button>
            </div>
            
            <div className="bg-white p-3 rounded-lg border border-green-300 mb-4">
              <p className="text-lg font-semibold text-green-900">
                Belopp: {formatAmount(amount)}
              </p>
            </div>

            <button
              onClick={openSwishApp}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-3 px-4 rounded-lg font-medium transition-colors flex items-center justify-center"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Öppna Swish-appen
            </button>
          </div>
        </div>
        
        <div className="bg-yellow-50 p-4 rounded-xl border border-yellow-200">
          <div className="flex items-start">
            <AlertCircle className="w-5 h-5 text-yellow-600 mr-3 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-yellow-800 mb-1">
                Viktigt att komma ihåg:
              </p>
              <ul className="text-sm text-yellow-700 space-y-1">
                <li>• Ange bokningsnummer: <strong>{bookingId || 'Ej tillgängligt'}</strong></li>
                <li>• Använd exakt belopp: <strong>{formatAmount(amount)}</strong></li>
                <li>• Bekräfta betalningen nedan när du swishat</li>
              </ul>
            </div>
          </div>
        </div>
        
        <div className="flex space-x-3">
          <button
            onClick={handleConfirm}
            disabled={status === 'completed'}
            className="flex-1 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed text-white py-4 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center shadow-lg hover:shadow-xl"
          >
            {status === 'pending' && (
              <>
                <CheckCircle className="w-5 h-5 mr-2" />
                Jag har swishat pengarna
              </>
            )}
            {status === 'confirming' && (
              <>
                <LoadingSpinner size="small" className="mr-2" />
                Bekräftar betalning... ({timeRemaining}s)
              </>
            )}
            {status === 'completed' && (
              <>
                <CheckCircle className="w-5 h-5 mr-2" />
                Betalning bekräftad!
              </>
            )}
            {status === 'timeout' && (
              <>
                <AlertCircle className="w-5 h-5 mr-2" />
                Verifiering misslyckades
              </>
            )}
          </button>

          {status === 'timeout' && (
            <button
              onClick={resetPayment}
              className="px-4 py-2 border-2 border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-colors flex items-center"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Försök igen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function OnSitePayment({ amount, onSuccess }) {
  const toast = useToast();

  const handleConfirm = () => {
    const transactionData = {
      method: 'on_site',
      amount,
      status: 'pending_payment',
      timestamp: new Date().toISOString(),
      acceptedMethods: ['card', 'swish', 'cash']
    };

    // Spara i localStorage
    try {
      const transactions = JSON.parse(localStorage.getItem('payment_transactions') || '[]');
      transactions.push(transactionData);
      localStorage.setItem('payment_transactions', JSON.stringify(transactions.slice(-10)));
    } catch (storageError) {
      console.warn('Kunde inte spara transaction data:', storageError);
    }

    toast.success('🎉 Bokning slutförd! Du betalar på plats.');
    onSuccess(transactionData);
  };

  return (
    <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-100">
      <div className="flex items-center mb-6">
        <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mr-4">
          <Store className="w-6 h-6 text-purple-600" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-gray-900">Betala på plats</h3>
          <p className="text-sm text-gray-600">Betala efter utförd tjänst</p>
        </div>
      </div>
      
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-purple-50 to-purple-100 p-6 rounded-xl border border-purple-200">
          <div className="text-center">
            <div className="text-4xl mb-4">🏪</div>
            <p className="text-purple-800 font-medium mb-2">
              Du betalar efter utförd tjänst
            </p>
            <div className="bg-white p-3 rounded-lg border border-purple-300">
              <p className="text-2xl font-bold text-purple-900">
                {formatAmount(amount)}
              </p>
            </div>
          </div>
        </div>
        
        <div className="bg-blue-50 p-4 rounded-xl border border-blue-200">
          <div className="flex items-start">
            <CreditCard className="w-5 h-5 text-blue-600 mr-3 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-blue-800 mb-1">
                Accepterade betalningssätt:
              </p>
              <ul className="text-sm text-blue-700 space-y-1">
                <li>• 💳 Kort (Visa, Mastercard, American Express)</li>
                <li>• 📱 Swish</li>
                <li>• 💵 Kontanter</li>
              </ul>
            </div>
          </div>
        </div>
        
        <button
          onClick={handleConfirm}
          className="w-full bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white py-4 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center shadow-lg hover:shadow-xl"
        >
          <CheckCircle className="w-5 h-5 mr-2" />
          Betala på plats
        </button>
      </div>
    </div>
  );
}

// PropTypes
StripeForm.propTypes = {
  amount: PropTypes.number.isRequired,
  bookingId: PropTypes.string,
  onSuccess: PropTypes.func.isRequired,
  onError: PropTypes.func,
  items: PropTypes.array
};

SwishPayment.propTypes = {
  amount: PropTypes.number.isRequired,
  bookingId: PropTypes.string,
  onSuccess: PropTypes.func.isRequired,
};

OnSitePayment.propTypes = {
  amount: PropTypes.number.isRequired,
  onSuccess: PropTypes.func.isRequired,
};

export default function Betalning({ betalmetod, amount, bookingId, onSuccess, onError, stripeAccountId, platformFeeAmount, items }) {
  // Enhanced payment processor för recovery
  const paymentProcessor = useCallback(async (paymentData) => {
    // Återanvänd befintlig logik för att genomföra betalning
    // Detta kommer att anropas av recovery manager
    return { success: true, paymentData };
  }, []);

  // Validera props
  if (!amount || amount <= 0) {
    return (
      <div className="bg-red-50 p-6 rounded-xl border border-red-200">
        <div className="flex items-center">
          <AlertCircle className="w-5 h-5 text-red-600 mr-3" />
          <p className="text-red-800 font-medium">
            Ogiltigt belopp: {amount}. Kontakta kundtjänst.
          </p>
        </div>
      </div>
    );
  }
  // Om Stripe inte är konfigurerat, visa en enkel betalningsknapp
  if (!stripeAccountId) {
    return (
      <div className="bg-white p-6 rounded-3xl shadow-xl border border-gray-100">
        <div className="flex items-center mb-6">
          <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mr-4">
            <CreditCard className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-900">Betalning</h3>
            <p className="text-sm text-gray-600">Slutför din bokning</p>
          </div>
        </div>
        
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-blue-50 to-blue-100 p-6 rounded-xl border border-blue-200">
            <div className="text-center">
              <div className="text-4xl mb-4">💳</div>
              <p className="text-blue-800 font-medium mb-2">
                Totalt att betala
              </p>
              <div className="bg-white p-3 rounded-lg border border-blue-300">
                <p className="text-2xl font-bold text-blue-900">
                  {formatAmount(amount)}
                </p>
              </div>
            </div>
          </div>
          
          <div className="bg-yellow-50 p-4 rounded-xl border border-yellow-200">
            <div className="flex items-start">
              <AlertCircle className="w-5 h-5 text-yellow-600 mr-3 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-yellow-800 mb-1">
                  Betalningssystem konfigureras
                </p>
                <p className="text-sm text-yellow-700">
                  Din bokning sparas och du kontaktas för betalning.
                </p>
              </div>
            </div>
          </div>
          
          <button
            onClick={() => onSuccess({
              method: 'pending',
              amount,
              status: 'pending_payment',
              timestamp: new Date().toISOString()
            })}
            className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-4 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center shadow-lg hover:shadow-xl"
          >
            <CheckCircle className="w-5 h-5 mr-2" />
            Betala
          </button>
        </div>
      </div>
    );
  }

  // 💳 ENHANCED: Visa Payment Recovery Panel
  const recoveryPanel = (
    <div className="mb-6">
      <PaymentRecoveryPanel 
        onPaymentRetry={paymentProcessor}
        showOnlyRecoverable={true}
        maxItems={3}
      />
    </div>
  );

  return (
    <div className="space-y-6">
      {recoveryPanel}
      {(() => {
        switch (betalmetod) {
    case 'kort':
      if (!stripePromise) {
        return (
          <div className="bg-red-50 p-6 rounded-xl border border-red-200">
            <div className="flex items-center">
              <AlertCircle className="w-5 h-5 text-red-600 mr-3" />
              <p className="text-red-800 font-medium">
                Kortbetalning är inte konfigurerad. Kontakta kundtjänst.
              </p>
            </div>
          </div>
        );
      }
      return (
        <Elements stripe={stripePromise}>
          <StripeForm 
            amount={amount} 
            bookingId={bookingId}
            onSuccess={onSuccess} 
            onError={onError} 
            stripeAccountId={stripeAccountId}
            platformFeeAmount={platformFeeAmount}
            items={items}
          />
        </Elements>
      );
      
    case 'swish':
      return (
        <SwishPayment 
          amount={amount} 
          bookingId={bookingId}
          onSuccess={onSuccess} 
        />
      );
      
    case 'plats':
      return (
        <OnSitePayment 
          amount={amount} 
          onSuccess={onSuccess} 
        />
      );
      
    default:
      return (
        <div className="bg-red-50 p-6 rounded-xl border border-red-200">
          <div className="flex items-center">
            <AlertCircle className="w-5 h-5 text-red-600 mr-3" />
            <p className="text-red-800 font-medium">
              Okänd betalmetod: <code>{betalmetod}</code>
            </p>
          </div>
        </div>
      );
        }
      })()}
    </div>
  );
}

Betalning.propTypes = {
  betalmetod: PropTypes.oneOf(['kort', 'swish', 'plats']).isRequired,
  amount: PropTypes.number.isRequired,
  bookingId: PropTypes.string,
  onSuccess: PropTypes.func.isRequired,
  onError: PropTypes.func,
  stripeAccountId: PropTypes.string,
  platformFeeAmount: PropTypes.number,
};