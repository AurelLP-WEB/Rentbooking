// 💳 PAYMENT RECOVERY PANEL
// Komponent för att visa och hantera misslyckade betalningar

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import paymentRecoveryManager, { RECOVERY_STATES } from '../utils/paymentRecovery';
import { 
  CreditCard, 
  AlertTriangle, 
  RefreshCw, 
  Clock, 
  CheckCircle, 
  X,
  Info,
  Zap,
  Calendar,
  DollarSign
} from 'lucide-react';

const PaymentRecoveryPanel = ({ 
  onPaymentRetry,
  className = '',
  showOnlyRecoverable = false,
  maxItems = 5 
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  
  const [recoveries, setRecoveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(new Set());
  const [isExpanded, setIsExpanded] = useState(false);

  // Ladda recoveries
  const loadRecoveries = useCallback(async () => {
    try {
      if (!paymentRecoveryManager.initialized) {
        await paymentRecoveryManager.initialize();
      }

      const allRecoveries = paymentRecoveryManager.getPendingRecoveries();
      const filtered = showOnlyRecoverable 
        ? paymentRecoveryManager.getRecoverablePayments()
        : allRecoveries;
      
      setRecoveries(filtered.slice(0, maxItems));
    } catch (error) {
      console.error('Failed to load payment recoveries:', error);
    } finally {
      setLoading(false);
    }
  }, [showOnlyRecoverable, maxItems]);

  // Initial load och polling
  useEffect(() => {
    if (user) {
      loadRecoveries();
      
      // Poll for updates varje 30 sekunder
      const interval = setInterval(loadRecoveries, 30000);
      return () => clearInterval(interval);
    }
  }, [user, loadRecoveries]);

  // Hantera payment retry
  const handleRetry = useCallback(async (recovery) => {
    if (!onPaymentRetry) {
      showToast('Retry-funktion är inte tillgänglig', 'error');
      return;
    }

    try {
      setRetrying(prev => new Set(prev).add(recovery.id));
      
      showToast('Försöker genomföra betalning igen...', 'info');
      
      const result = await paymentRecoveryManager.attemptRecovery(
        recovery.id,
        onPaymentRetry,
        true // Force retry
      );

      if (result.success) {
        showToast('✅ Betalning genomförd framgångsrikt!', 'success');
        loadRecoveries(); // Refresh list
      } else {
        const errorMsg = getErrorMessage(result.error);
        showToast(errorMsg, 'error');
      }
    } catch (error) {
      const errorMsg = getErrorMessage(error);
      showToast(errorMsg, 'error');
    } finally {
      setRetrying(prev => {
        const newSet = new Set(prev);
        newSet.delete(recovery.id);
        return newSet;
      });
    }
  }, [onPaymentRetry, showToast, loadRecoveries]);

  // Ta bort recovery
  const handleRemove = useCallback(async (recoveryId) => {
    try {
      await paymentRecoveryManager.removeRecovery(recoveryId);
      showToast('Misslyckad betalning borttagen', 'info');
      loadRecoveries();
    } catch (error) {
      showToast('Kunde inte ta bort misslyckad betalning', 'error');
    }
  }, [showToast, loadRecoveries]);

  // Formatera felmeddelanden
  const getErrorMessage = (error) => {
    if (!error) return 'Okänt fel';
    
    const code = error.code || error.originalError?.code;
    
    switch (code) {
      case 'network_error':
        return 'Nätverksfel - kontrollera internetanslutningen och försök igen';
      case 'card_declined':
        return 'Kortet nekades - kontrollera kortuppgifter eller använd ett annat kort';
      case 'insufficient_funds':
        return 'Otillräckliga medel på kortet';
      case 'expired_card':
        return 'Kortet har gått ut - använd ett giltigt kort';
      case 'processing_error':
        return 'Bearbetningsfel - försök igen om en stund';
      case 'rate_limit':
        return 'För många försök - vänta en stund innan du försöker igen';
      case 'server_error':
        return 'Serverfel - försök igen senare';
      default:
        return error.message || 'Ett oväntat fel uppstod';
    }
  };

  // Formatera tid
  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleString('sv-SE', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Formatera belopp
  const formatAmount = (amount) => {
    return new Intl.NumberFormat('sv-SE', {
      style: 'currency',
      currency: 'SEK'
    }).format(amount);
  };

  // Få status info
  const getStatusInfo = (recovery) => {
    switch (recovery.recoveryState) {
      case RECOVERY_STATES.PENDING:
        return {
          icon: Clock,
          color: 'yellow',
          text: 'Väntar',
          description: 'Betalning väntar på återförsök'
        };
      case RECOVERY_STATES.RETRYING:
        return {
          icon: RefreshCw,
          color: 'blue',
          text: 'Försöker igen',
          description: 'Betalning pågår'
        };
      case RECOVERY_STATES.RECOVERABLE:
        return {
          icon: Zap,
          color: 'green',
          text: 'Kan försöka igen',
          description: 'Klicka för att försöka igen'
        };
      case RECOVERY_STATES.FAILED:
        return {
          icon: X,
          color: 'red',
          text: 'Misslyckades',
          description: 'Betalning kunde inte genomföras'
        };
      default:
        return {
          icon: AlertTriangle,
          color: 'gray',
          text: 'Okänd status',
          description: ''
        };
    }
  };

  if (loading) {
    return (
      <div className={`bg-white rounded-lg shadow-md p-4 ${className}`}>
        <div className="flex items-center justify-center py-8">
          <RefreshCw className="w-6 h-6 animate-spin text-blue-500" />
          <span className="ml-2 text-gray-600">Laddar misslyckade betalningar...</span>
        </div>
      </div>
    );
  }

  if (recoveries.length === 0) {
    return null; // Visa inget om inga recoveries finns
  }

  return (
    <div className={`bg-white rounded-lg shadow-md border-l-4 border-orange-500 ${className}`}>
      {/* Header */}
      <div 
        className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div className="p-2 bg-orange-100 rounded-full mr-3">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">
                Misslyckade betalningar ({recoveries.length})
              </h3>
              <p className="text-sm text-gray-600">
                {recoveries.filter(r => r.isRecoverable).length} kan försökas igen
              </p>
            </div>
          </div>
          
          <div className="flex items-center">
            <button
              onClick={(e) => {
                e.stopPropagation();
                loadRecoveries();
              }}
              className="p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
              title="Uppdatera"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            
            <div className={`ml-2 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <div className="border-t border-gray-100">
          <div className="p-4 space-y-4">
            {recoveries.map((recovery) => {
              const statusInfo = getStatusInfo(recovery);
              const StatusIcon = statusInfo.icon;
              const isRetryInProgress = retrying.has(recovery.id);
              
              return (
                <div 
                  key={recovery.id}
                  className="bg-gray-50 rounded-lg p-4 space-y-3"
                >
                  {/* Recovery header */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3">
                      <div className={`
                        p-2 rounded-full
                        ${statusInfo.color === 'yellow' ? 'bg-yellow-100' : ''}
                        ${statusInfo.color === 'blue' ? 'bg-blue-100' : ''}
                        ${statusInfo.color === 'green' ? 'bg-green-100' : ''}
                        ${statusInfo.color === 'red' ? 'bg-red-100' : ''}
                        ${statusInfo.color === 'gray' ? 'bg-gray-100' : ''}
                      `}>
                        <StatusIcon className={`
                          w-4 h-4
                          ${statusInfo.color === 'yellow' ? 'text-yellow-600' : ''}
                          ${statusInfo.color === 'blue' ? 'text-blue-600' : ''}
                          ${statusInfo.color === 'green' ? 'text-green-600' : ''}
                          ${statusInfo.color === 'red' ? 'text-red-600' : ''}
                          ${statusInfo.color === 'gray' ? 'text-gray-600' : ''}
                          ${isRetryInProgress ? 'animate-spin' : ''}
                        `} />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-gray-900">
                            {formatAmount(recovery.paymentData.amount)}
                          </span>
                          <span className={`
                            px-2 py-1 text-xs font-medium rounded-full
                            ${statusInfo.color === 'yellow' ? 'bg-yellow-100 text-yellow-800' : ''}
                            ${statusInfo.color === 'blue' ? 'bg-blue-100 text-blue-800' : ''}
                            ${statusInfo.color === 'green' ? 'bg-green-100 text-green-800' : ''}
                            ${statusInfo.color === 'red' ? 'bg-red-100 text-red-800' : ''}
                            ${statusInfo.color === 'gray' ? 'bg-gray-100 text-gray-800' : ''}
                          `}>
                            {statusInfo.text}
                          </span>
                        </div>
                        
                        <p className="text-sm text-gray-600 mt-1">
                          {getErrorMessage(recovery.error)}
                        </p>
                        
                        <div className="flex items-center text-xs text-gray-500 mt-2 space-x-4">
                          <div className="flex items-center">
                            <Calendar className="w-3 h-3 mr-1" />
                            {formatTime(recovery.createdAt)}
                          </div>
                          <div className="flex items-center">
                            <Info className="w-3 h-3 mr-1" />
                            Försök: {recovery.attemptCount}/5
                          </div>
                          {recovery.paymentData.bookingId && (
                            <div className="flex items-center">
                              <DollarSign className="w-3 h-3 mr-1" />
                              {recovery.paymentData.bookingId}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleRemove(recovery.id)}
                      className="p-1 text-gray-400 hover:text-red-600 rounded"
                      title="Ta bort"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Actions */}
                  {recovery.isRecoverable && (
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleRetry(recovery)}
                        disabled={isRetryInProgress}
                        className={`
                          flex-1 px-4 py-2 text-sm font-medium rounded-lg
                          transition-colors duration-200
                          ${isRetryInProgress 
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }
                        `}
                      >
                        {isRetryInProgress ? (
                          <>
                            <RefreshCw className="w-4 h-4 inline mr-2 animate-spin" />
                            Försöker...
                          </>
                        ) : (
                          <>
                            <RefreshCw className="w-4 h-4 inline mr-2" />
                            Försök igen
                          </>
                        )}
                      </button>
                      
                      {recovery.autoRetryEnabled && (
                        <button
                          className="px-4 py-2 text-sm text-blue-700 bg-blue-100 rounded-lg hover:bg-blue-200 transition-colors"
                          title="Auto-retry är aktiverat"
                        >
                          <Zap className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                  
                  {!recovery.isRecoverable && (
                    <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
                      ⚠️ Denna betalning kan inte försökas igen automatiskt. 
                      Kontakta support för hjälp.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentRecoveryPanel; 