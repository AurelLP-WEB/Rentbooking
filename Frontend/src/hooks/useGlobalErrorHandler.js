import { useEffect, useState, useCallback, useRef } from 'react';
import { error as loggerError, warn as loggerWarn } from '../utils/logger';

// Global error handler hook
export function useGlobalErrorHandler() {
  const [globalError, setGlobalError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const retryTimeoutRef = useRef(null);

  // Global error handler med retry-logik
  useEffect(() => {
    const handleGlobalError = (event) => {
      const error = event.error || new Error(event.message || 'Unknown error');
      loggerError('GlobalErrorHandler', 'Global error', { error });
      
      // Set global error state för kritiska fel
      if (error.message?.includes('ChunkLoadError') || 
          error.message?.includes('Loading chunk') ||
          error.message?.includes('Failed to fetch')) {
        setGlobalError(error);
      }
      
      try {
        if (window.gtag) {
          window.gtag('event', 'exception', {
            description: error.message || 'Unknown error',
            fatal: false,
            retry_count: retryCount
          });
        }
      } catch (analyticsError) {
        console.warn('Analytics error reporting failed:', analyticsError);
      }
    };

    const handleUnhandledRejection = (event) => {
      const error = event.reason instanceof Error 
        ? event.reason 
        : new Error(`Promise rejection: ${event.reason}`);
      
      loggerError('GlobalErrorHandler', 'Unhandled promise rejection', { error });
      
      try {
        if (window.gtag) {
          window.gtag('event', 'exception', {
            description: error.message,
            fatal: false,
            retry_count: retryCount
          });
        }
      } catch (analyticsError) {
        console.warn('Analytics error reporting failed:', analyticsError);
      }
    };

    window.addEventListener('error', handleGlobalError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleGlobalError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, [retryCount]);

  // Global retry handler
  const handleGlobalRetry = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }

    setRetryCount(prev => prev + 1);
    setGlobalError(null);
    
    // Reload after a short delay
    retryTimeoutRef.current = setTimeout(() => {
      try {
        window.location.reload();
      } catch (error) {
        console.error('Reload failed:', error);
        // Fallback: navigate to home
        window.location.href = '/';
      }
    }, 1000);
  }, []);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, []);

  return {
    globalError,
    retryCount,
    handleGlobalRetry,
    clearGlobalError: () => setGlobalError(null)
  };
}

export default useGlobalErrorHandler; 