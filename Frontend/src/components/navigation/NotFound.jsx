import React, { useEffect, useState, useCallback } from 'react';

// Konstanter
const MIN_SCREEN_HEIGHT = 'min-h-screen';
const ICON_SIZE_SMALL = 'text-8xl';

// 404 Not Found komponent
function NotFound() {
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    try {
      if (window.gtag) {
        window.gtag('event', 'page_not_found', {
          page_location: window.location.href,
          page_path: window.location.pathname,
          retry_count: retryCount
        });
      }
    } catch (error) {
      console.warn('Analytics tracking failed:', error);
    }
  }, [retryCount]);

  const handleGoHome = useCallback(() => {
    try {
      window.location.href = '/';
    } catch (error) {
      console.error('Navigation failed:', error);
      // Fallback navigation
      window.history.pushState({}, '', '/');
      window.location.reload();
    }
    return undefined;
  }, []);

  const handleGoBack = useCallback(() => {
    try {
      if (window.history.length > 1) {
        window.history.back();
      } else {
        handleGoHome();
      }
    } catch (error) {
      console.error('Back navigation failed:', error);
      handleGoHome();
    }
    return undefined;
  }, [handleGoHome]);

  const handleRetry = useCallback(() => {
    if (isRetrying) return undefined;
    setIsRetrying(true);
    setRetryCount(prev => prev + 1);
    try {
      window.location.reload();
    } catch (error) {
      console.error('Retry failed:', error);
      setIsRetrying(false);
    }
    return undefined;
  }, [isRetrying]);

  return (
    <div className={`${MIN_SCREEN_HEIGHT} bg-gradient-to-br from-blue-50 to-gray-100 flex items-center justify-center p-4`}>
      <div className="max-w-lg w-full text-center">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className={`${ICON_SIZE_SMALL} font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-4`}>
            404
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Sidan hittades inte
          </h1>
          <p className="text-gray-600 mb-8 text-lg">
            Sidan du letar efter finns inte eller har flyttats.
          </p>
          
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
            <h3 className="font-semibold text-blue-900 mb-2">Förslag:</h3>
            <ul className="text-sm text-blue-800 text-left space-y-1">
              <li>• Kontrollera att URL:en är korrekt</li>
              <li>• Gå tillbaka till föregående sida</li>
              <li>• Besök vår startsida</li>
              <li>• Ladda om sidan</li>
            </ul>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-4">
            <button
              onClick={handleGoHome}
              className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg disabled:opacity-50"
              disabled={isRetrying}
            >
              🏠 Startsida
            </button>
            <button
              onClick={handleGoBack}
              className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-all duration-200 font-semibold disabled:opacity-50"
              disabled={isRetrying}
            >
              ⬅️ Tillbaka
            </button>
            <button
              onClick={handleRetry}
              className="px-6 py-3 border-2 border-orange-300 text-orange-700 rounded-xl hover:bg-orange-50 transition-all duration-200 font-semibold disabled:opacity-50"
              disabled={isRetrying}
            >
              {isRetrying ? '🔄' : '🔄'} Ladda om
            </button>
          </div>
          
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-sm text-gray-500 mb-3">Behöver du hjälp?</p>
            <button
              onClick={() => {
                try {
                  window.location.href = '/kontakt';
                } catch (error) {
                  console.error('Contact navigation failed:', error);
                }
                return undefined;
              }}
              className="text-blue-600 hover:text-blue-700 font-medium text-sm underline"
            >
              Kontakta support
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default NotFound; 