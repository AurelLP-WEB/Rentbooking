import React from 'react';
import LoadingSpinner from '../LoadingSpinner';

// Konstanter
const MAX_RETRIES = 3;
const LOADING_DOTS_INTERVAL_MS = 500;
const MIN_SCREEN_HEIGHT = 'min-h-screen';
const MAX_WIDTH = 'max-w-md';
const ICON_SIZE_LARGE = 'text-6xl';
const ICON_SIZE_MEDIUM = 'text-4xl';

// Huvud PageLoader komponent
function PageLoader({ message = "Laddar sida...", type = "default", error = null, onRetry = null }) {
  const [dots, setDots] = React.useState('');
  
  React.useEffect(() => {
    if (error) return;
    
    const interval = setInterval(() => {
      setDots(prev => prev.length >= MAX_RETRIES ? '' : prev + '.');
    }, LOADING_DOTS_INTERVAL_MS);
    
    return () => clearInterval(interval);
  }, [error]);

  const getIcon = () => {
    if (error) return '❌';
    switch(type) {
      case 'auth': return '🔐';
      case 'customer': return '👤';
      case 'company': return '🏢';
      case 'admin': return '⚙️';
      case 'payment': return '💳';
      default: return '🔄';
    }
  };

  if (error) {
    return (
      <div className={`${MIN_SCREEN_HEIGHT} bg-gradient-to-br from-red-50 to-gray-100 flex items-center justify-center`}>
        <div className={`text-center bg-white rounded-2xl p-8 shadow-xl ${MAX_WIDTH} w-full mx-4 border border-red-200`}>
          <div className={`${ICON_SIZE_MEDIUM} mb-4`}>{getIcon()}</div>
          <h2 className="text-xl font-semibold text-red-800 mb-4">
            Fel vid laddning
          </h2>
          <p className="text-red-600 mb-6 text-sm">
            {error.message || 'Ett oväntat fel uppstod'}
          </p>
          {onRetry && (
            <button
              onClick={onRetry}
              className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
            >
              Försök igen
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`${MIN_SCREEN_HEIGHT} bg-gradient-to-br from-blue-50 to-gray-100 flex items-center justify-center`}>
      <div className={`text-center bg-white rounded-2xl p-8 shadow-xl ${MAX_WIDTH} w-full mx-4`}>
        <div className={`${ICON_SIZE_MEDIUM} mb-4 animate-bounce`}>{getIcon()}</div>
        <LoadingSpinner size="large" />
        <h2 className="text-xl font-semibold mt-4 text-gray-800">
          {message}{dots}
        </h2>
        <div className="mt-4 bg-gray-200 rounded-full h-2 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full animate-pulse w-3/4"></div>
        </div>
      </div>
    </div>
  );
}

// Specialiserade loading komponenter
export const AuthLoader = ({ error, onRetry }) => (
  <PageLoader message="Autentiserar användare" type="auth" error={error} onRetry={onRetry} />
);

export const CustomerLoader = ({ error, onRetry }) => (
  <PageLoader message="Laddar kundområde" type="customer" error={error} onRetry={onRetry} />
);

export const CompanyLoader = ({ error, onRetry }) => (
  <PageLoader message="Laddar företagsområde" type="company" error={error} onRetry={onRetry} />
);

export const AdminLoader = ({ error, onRetry }) => (
  <PageLoader message="Laddar adminpanel" type="admin" error={error} onRetry={onRetry} />
);

export const PaymentLoader = ({ error, onRetry }) => (
  <PageLoader message="Förbereder betalning" type="payment" error={error} onRetry={onRetry} />
);

export default PageLoader; 