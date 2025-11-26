import React, { Suspense, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import PageLoader from '../loading/PageLoader';

// RouteAnnouncer för accessibility
function RouteAnnouncer() {
  const location = useLocation();
  const [announcement, setAnnouncement] = React.useState('');
  const [error, setError] = React.useState(null);

  React.useEffect(() => {
    try {
      const routeNames = {
        '/': 'Startsida',
        '/katalog': 'Företagskatalog',
        '/konto': 'Mitt konto',
        '/mina-bokningar': 'Mina bokningar',
        '/kundvagn': 'Kundvagn',
        '/foretag/panel': 'Företagspanel',
        '/admin/panel': 'Adminpanel'
      };

      const pageName = routeNames[location.pathname] || 'Ny sida';
      setAnnouncement(`Navigerade till ${pageName}`);
      setError(null);

      const timeout = setTimeout(() => {
        setAnnouncement('');
      }, 3000);

      return () => clearTimeout(timeout);
    } catch (err) {
      console.error('Route announcer error:', err);
      setError(err);
      setAnnouncement('');
    }
  }, [location.pathname]);

  if (error) {
    return null; // Fail silently for accessibility component
  }

  return (
    <div 
      aria-live="polite" 
      aria-atomic="true"
      className="sr-only"
    >
      {announcement}
    </div>
  );
}

// RouteWrapper komponent
function RouteWrapper({ children, title, fallback = <PageLoader />, retryKey = null }) {
  const [error, setError] = React.useState(null);
  const [retryCount, setRetryCount] = React.useState(0);
  const retryKeyRef = React.useRef(retryKey);

  React.useEffect(() => {
    try {
      if (title) {
        const baseTitle = 'BokaRent - Hitta & Boka Tjänster';
        document.title = title === 'Hem' ? baseTitle : `${title} | ${baseTitle}`;
      }
    } catch (err) {
      console.error('Title update failed:', err);
    }
  }, [title]);

  // Reset error when retryKey changes
  React.useEffect(() => {
    if (retryKey !== retryKeyRef.current) {
      setError(null);
      setRetryCount(0);
      retryKeyRef.current = retryKey;
    }
  }, [retryKey]);

  const handleRetry = React.useCallback(() => {
    setError(null);
    setRetryCount(prev => prev + 1);
  }, []);

  const handleError = React.useCallback((error, errorInfo) => {
    console.error('Route wrapper error:', error, errorInfo);
    setError(error);
  }, []);

  if (error) {
    return React.cloneElement(fallback, { error, onRetry: handleRetry });
  }

  return (
    <>
      <RouteAnnouncer />
      <Suspense fallback={fallback}>
        {children}
      </Suspense>
    </>
  );
}

export default RouteWrapper;
export { RouteAnnouncer }; 