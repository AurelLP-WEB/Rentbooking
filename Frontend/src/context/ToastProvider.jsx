import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import Toast from '../components/Toast';

const ToastContext = createContext();

// Constants för toast management
const MAX_TOASTS = 5; // Max antal samtidiga toasts
const DEFAULT_DURATIONS = {
  success: 3000,
  error: 5000,   // Längre för error messages
  warning: 4000,
  info: 3000
};

export function ToastProvider({ children, maxToasts = MAX_TOASTS }) {
  const [toasts, setToasts] = useState([]);

  // Enhanced addToast med mer funktionalitet
  const addToast = useCallback((message, type = 'info', options = {}) => {
    if (!message || typeof message !== 'string' || message.trim() === '') {
      // Visa ingen toast om meddelandet är tomt
      return;
    }
    const {
      duration = DEFAULT_DURATIONS[type] || 3000,
      position = 'top-right',
      actions = [],
      persistent = false,
      id: customId
    } = options;

    // Generate unique ID
    const id = customId || `toast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const newToast = {
      id,
      message,
      type,
      duration: persistent ? 0 : duration, // 0 = no auto-dismiss
      position,
      actions,
      persistent,
      createdAt: new Date().toISOString(),
      priority: type === 'error' ? 1 : type === 'warning' ? 2 : 3 // Higher priority = shown first
    };

    setToasts(prev => {
      // Remove oldest toasts if at limit
      let updatedToasts = [...prev, newToast];
      
      // Sort by priority then by creation time
      updatedToasts.sort((a, b) => {
        if (a.priority !== b.priority) return a.priority - b.priority;
        return new Date(a.createdAt) - new Date(b.createdAt);
      });
      
      // Keep only maxToasts
      if (updatedToasts.length > maxToasts) {
        // Remove non-persistent toasts first
        const persistent = updatedToasts.filter(t => t.persistent);
        const nonPersistent = updatedToasts.filter(t => !t.persistent);
        
        if (nonPersistent.length > maxToasts) {
          updatedToasts = [...persistent, ...nonPersistent.slice(-maxToasts + persistent.length)];
        } else {
          updatedToasts = updatedToasts.slice(-maxToasts);
        }
      }
      
      return updatedToasts;
    });

    return id; // Return ID för att kunna dismisss specific toast
  }, [maxToasts]);

  // Enhanced removeToast
  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  }, []);

  // Clear all toasts
  const clearAllToasts = useCallback(() => {
    setToasts([]);
  }, []);

  // Update toast (för dynamic content)
  const updateToast = useCallback((id, updates) => {
    setToasts(prev => prev.map(toast => 
      toast.id === id 
        ? { ...toast, ...updates, updatedAt: new Date().toISOString() }
        : toast
    ));
  }, []);

  // Skapa toast-objektet direkt
  const toast = useMemo(() => ({
    addToast, // Lägg till addToast direkt
    showToast: addToast, // Alias för bakåtkompatibilitet
    success: (message, options = {}) => addToast(message, 'success', options),
    error: (message, options = {}) => addToast(message, 'error', options),
    warning: (message, options = {}) => addToast(message, 'warning', options),
    info: (message, options = {}) => addToast(message, 'info', options),
    booking: {
      confirmed: (bookingId) => addToast(
        'Bokning bekräftad! Du får bekräftelse via email.',
        'success',
        {
          duration: 5000,
          actions: [
            { label: 'Visa bokning', onClick: () => window.location.href = `/bokningar/${bookingId}` }
          ]
        }
      ),
      cancelled: () => addToast('Bokning avbruten', 'warning', { duration: 3000 }),
      failed: (reason) => addToast(`Bokningen misslyckades: ${reason}`, 'error', { duration: 6000 })
    },
    payment: {
      success: (amount) => addToast(
        `Betalning på ${amount} kr genomförd!`,
        'success',
        {
          duration: 4000,
          actions: [ { label: 'Visa kvitto', onClick: () => console.log('Show receipt') } ]
        }
      ),
      failed: (reason) => addToast(
        `Betalningen misslyckades: ${reason}`,
        'error',
        {
          duration: 0,
          persistent: true,
          actions: [ { label: 'Försök igen', onClick: () => console.log('Retry payment') } ]
        }
      ),
      processing: () => addToast('Bearbetar betalning...', 'info', { id: 'payment-processing', persistent: true })
    },
    form: {
      validation: (field) => addToast(`Fyll i ${field} korrekt`, 'warning', { duration: 3000 }),
      saved: () => addToast('Ändringar sparade', 'success', { duration: 2000 })
    },
    system: {
      maintenance: () => addToast('Systemunderhåll pågår. Vissa funktioner kan vara begränsade.', 'warning', { persistent: true, position: 'top-center' }),
      newFeature: (feature) => addToast(`Ny funktion tillgänglig: ${feature}`, 'info', { duration: 5000, actions: [ { label: 'Läs mer', onClick: () => console.log('Show feature info') } ] })
    },
    dismiss: removeToast,
    dismissAll: clearAllToasts,
    update: updateToast,
    promise: async (promise, messages) => {
      const { loading, success, error } = messages;
      const loadingId = addToast(loading, 'info', { persistent: true });
      try {
        const result = await promise;
        removeToast(loadingId);
        addToast(success, 'success');
        return result;
      } catch (err) {
        removeToast(loadingId);
        addToast(error || err.message, 'error');
        throw err;
      }
    }
  }), [addToast, removeToast, clearAllToasts, updateToast]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* Render toasts */}
      <div className="fixed inset-0 pointer-events-none z-50">
        {toasts.map(toast => (
          <Toast
            key={toast.id}
            message={toast.message}
            type={toast.type}
            duration={toast.duration}
            actions={toast.actions}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// Enhanced useToast hook med extra utilities
export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return toast;
}

// Specialized hooks för specific use cases
export function useBookingToast() {
  const { booking } = useToast();
  return booking;
}

export function usePaymentToast() {
  const { payment } = useToast();
  return payment;
}

export function useFormToast() {
  const { form } = useToast();
  return form;
}

// HOC för automatic error handling
export function withToastErrorHandling(Component) {
  return function ToastErrorWrapper(props) {
    const toast = useToast();
    
    const handleError = useCallback((error) => {
      toast.error(error.message || 'Ett oväntat fel inträffade');
    }, [toast]);
    
    return <Component {...props} onError={handleError} />;
  };
}

// Utility för toast testing
export const toastUtils = {
  // Mock för testing
  createMockToast: (overrides = {}) => ({
    id: 'test-toast',
    message: 'Test message',
    type: 'info',
    duration: 3000,
    position: 'top-right',
    actions: [],
    persistent: false,
    createdAt: new Date().toISOString(),
    priority: 3,
    ...overrides
  })
};

export default ToastContext;