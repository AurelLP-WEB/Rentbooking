import React, { useState, useEffect } from 'react';
import { X, Settings, Check, AlertCircle } from 'lucide-react';

const CookieBanner = () => {
  const [isVisible, setIsVisible] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [preferences, setPreferences] = useState({
    necessary: true, // Alltid true, kan inte stängas av
    functional: false,
    analytics: false,
    marketing: false
  });

  // Kontrollera om användaren redan har valt cookie-preferenser
  useEffect(() => {
    const cookieConsent = localStorage.getItem('cookieConsent');
    if (!cookieConsent) {
      setIsVisible(true);
    } else {
      const savedPreferences = JSON.parse(cookieConsent);
      setPreferences(savedPreferences);
      // Ladda cookies baserat på sparade preferenser
      loadCookies(savedPreferences);
    }
  }, []);

  // Ladda cookies baserat på preferenser
  const loadCookies = (prefs) => {
    // Nödvändiga cookies laddas alltid
    
    // Funktionella cookies
    if (prefs.functional) {
      // Ladda funktionella cookies här
      console.log('Funktionella cookies aktiverade');
    }

    // Analytics cookies (Google Analytics)
    if (prefs.analytics) {
      // Ladda Google Analytics
      if (typeof gtag !== 'undefined') {
        gtag('consent', 'update', {
          'analytics_storage': 'granted'
        });
      }
      console.log('Analytics cookies aktiverade');
    }

    // Marknadsföring cookies
    if (prefs.marketing) {
      // Ladda marknadsföringscookies här
      console.log('Marknadsföringscookies aktiverade');
    }
  };

  // Spara cookie-preferenser
  const savePreferences = (newPrefs) => {
    localStorage.setItem('cookieConsent', JSON.stringify(newPrefs));
    localStorage.setItem('cookieConsentDate', new Date().toISOString());
    setPreferences(newPrefs);
    loadCookies(newPrefs);
    setIsVisible(false);
    setShowSettings(false);
  };

  // Acceptera alla cookies
  const acceptAll = () => {
    const allAccepted = {
      necessary: true,
      functional: true,
      analytics: true,
      marketing: true
    };
    savePreferences(allAccepted);
  };

  // Acceptera endast nödvändiga cookies
  const acceptNecessary = () => {
    const necessaryOnly = {
      necessary: true,
      functional: false,
      analytics: false,
      marketing: false
    };
    savePreferences(necessaryOnly);
  };

  // Hantera ändring av individuella preferenser
  const handlePreferenceChange = (type) => {
    if (type === 'necessary') return; // Kan inte ändras
    
    setPreferences(prev => ({
      ...prev,
      [type]: !prev[type]
    }));
  };

  // Spara anpassade preferenser
  const saveCustomPreferences = () => {
    savePreferences(preferences);
  };

  if (!isVisible) return null;

  return (
    <>
      {/* Cookie Banner */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            
            {/* Text och ikon */}
            <div className="flex items-start space-x-3 flex-1">
              <div className="flex-shrink-0">
                <AlertCircle className="h-6 w-6 text-blue-600 mt-1" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Vi använder cookies
                </h3>
                <p className="text-gray-600 text-sm">
                  Vi använder cookies för att förbättra din upplevelse, analysera trafik och visa relevant innehåll. 
                  Vissa cookies är nödvändiga för att webbplatsen ska fungera korrekt.
                </p>
                <p className="text-gray-600 text-sm mt-1">
                  Läs mer i vår{' '}
                  <a href="/integritetspolicy" className="text-blue-600 hover:underline">
                    integritetspolicy
                  </a>
                  .
                </p>
              </div>
            </div>

            {/* Knappar */}
            <div className="flex flex-col sm:flex-row gap-2 lg:flex-shrink-0">
              <button
                onClick={() => setShowSettings(true)}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                <Settings className="w-4 h-4 inline mr-2" />
                Anpassa
              </button>
              <button
                onClick={acceptNecessary}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                Endast nödvändiga
              </button>
              <button
                onClick={acceptAll}
                className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm font-medium"
              >
                Acceptera alla
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Cookie Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-60 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                Cookie-inställningar
              </h2>
              <button
                onClick={() => setShowSettings(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              
              <p className="text-gray-600">
                Hantera dina cookie-preferenser. Du kan ändra dessa inställningar när som helst.
              </p>

              {/* Nödvändiga cookies */}
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-medium text-gray-900">
                    Nödvändiga cookies
                  </h3>
                  <div className="flex items-center">
                    <Check className="w-5 h-5 text-green-600 mr-2" />
                    <span className="text-sm text-green-600 font-medium">Alltid aktiva</span>
                  </div>
                </div>
                <p className="text-gray-600 text-sm">
                  Dessa cookies är nödvändiga för att webbplatsen ska fungera och kan inte stängas av. 
                  De används för inloggning, säkerhet och grundläggande funktionalitet.
                </p>
                <div className="mt-3">
                  <span className="inline-block bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs">
                    Exempel: session-cookies, CSRF-skydd
                  </span>
                </div>
              </div>

              {/* Funktionella cookies */}
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-medium text-gray-900">
                    Funktionella cookies
                  </h3>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.functional}
                      onChange={() => handlePreferenceChange('functional')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                <p className="text-gray-600 text-sm">
                  Dessa cookies gör det möjligt för webbplatsen att komma ihåg dina val och ge dig 
                  förbättrade, mer personliga funktioner.
                </p>
                <div className="mt-3">
                  <span className="inline-block bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs">
                    Exempel: språkpreferenser, tema-inställningar
                  </span>
                </div>
              </div>

              {/* Analytics cookies */}
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-medium text-gray-900">
                    Analytics cookies
                  </h3>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.analytics}
                      onChange={() => handlePreferenceChange('analytics')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                <p className="text-gray-600 text-sm">
                  Dessa cookies hjälper oss att förstå hur besökare använder webbplatsen genom att 
                  samla in anonymiserad information om trafik och användning.
                </p>
                <div className="mt-3">
                  <span className="inline-block bg-yellow-100 text-yellow-700 px-2 py-1 rounded text-xs">
                    Exempel: Google Analytics, sidvisningar
                  </span>
                </div>
              </div>

              {/* Marknadsföring cookies */}
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-medium text-gray-900">
                    Marknadsföring cookies
                  </h3>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.marketing}
                      onChange={() => handlePreferenceChange('marketing')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
                <p className="text-gray-600 text-sm">
                  Dessa cookies används för att visa relevanta annonser och mäta effektiviteten av 
                  våra marknadsföringskampanjer.
                </p>
                <div className="mt-3">
                  <span className="inline-block bg-purple-100 text-purple-700 px-2 py-1 rounded text-xs">
                    Exempel: Facebook Pixel, Google Ads
                  </span>
                </div>
              </div>

            </div>

            {/* Footer */}
            <div className="flex flex-col sm:flex-row gap-3 p-6 border-t border-gray-200">
              <button
                onClick={acceptNecessary}
                className="flex-1 px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors text-sm font-medium"
              >
                Endast nödvändiga
              </button>
              <button
                onClick={saveCustomPreferences}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm font-medium"
              >
                Spara inställningar
              </button>
              <button
                onClick={acceptAll}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-sm font-medium"
              >
                Acceptera alla
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
};

export default CookieBanner; 