// ✅ SPECIALISERADE ERROR BOUNDARIES för olika delar av applikationen
import React from 'react';
import ErrorBoundary, { withErrorBoundary } from './ErrorBoundary';
import { 
  CreditCard, 
  FileText, 
  Shield, 
  Calendar, 
  ShoppingCart, 
  Users, 
  Settings,
  AlertTriangle,
  RefreshCw,
  Home
} from 'lucide-react';

// 📧 FORM ERROR BOUNDARY - För formulär och användarinmatning
export const FormErrorBoundary = ({ children, formName = 'formulär' }) => (
  <ErrorBoundary
    context={`form-${formName}`}
    level="section"
    title={`Problem med ${formName}`}
    message="Ett fel uppstod i formuläret. Vissa fält kanske inte fungerar korrekt."
    maxRetries={2}
    isolateError={true}
    fallback={(error, retry, retryCount) => (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-center">
        <FileText className="w-8 h-8 mx-auto mb-2 text-yellow-600" />
        <h3 className="font-medium text-yellow-800 mb-2">Formulärfel</h3>
        <p className="text-sm text-yellow-700 mb-3">
          {error.message.includes('validation') ? 
            'Validering av formuläret misslyckades. Kontrollera dina inmatningar.' :
            'Ett tekniskt fel uppstod i formuläret.'
          }
        </p>
        <button
          onClick={retry}
          disabled={retryCount >= 2}
          className="px-4 py-2 bg-yellow-600 text-white rounded hover:bg-yellow-700 transition-colors disabled:bg-gray-400"
        >
          <RefreshCw className="w-4 h-4 mr-1 inline" />
          Återställ formulär
        </button>
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);

// 💳 PAYMENT ERROR BOUNDARY - För betalningsrelaterade komponenter
export const PaymentErrorBoundary = ({ children }) => (
  <ErrorBoundary
    context="payment-processing"
    level="page"
    title="Betalningsfel upptäckt"
    message="Ett fel uppstod under betalningsprocessen. Din betalning har inte genomförts."
    maxRetries={1}
    showSupport={true}
    fallback={(error, retry, retryCount) => (
      <div className="min-h-screen bg-red-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6 text-center">
          <CreditCard className="w-16 h-16 mx-auto mb-4 text-red-500" />
          <h2 className="text-xl font-bold text-red-800 mb-2">Betalningsfel</h2>
          <p className="text-red-600 mb-4">
            {error.message.includes('network') ? 
              'Nätverksfel - kontrollera din internetanslutning.' :
              'Ett tekniskt fel uppstod under betalningen. Ingen betalning har genomförts.'
            }
          </p>
          
          <div className="space-y-3">
            <button
              onClick={retry}
              disabled={retryCount >= 1}
              className="w-full px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors disabled:bg-gray-400"
            >
              Försök igen
            </button>
            
            <button
              onClick={() => window.location.href = '/kundvagn'}
              className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition-colors"
            >
              Tillbaka till kundvagn
            </button>
            
            <a
              href="mailto:support@bokarent.se?subject=Betalningsfel&body=Ett fel uppstod under betalningsprocessen."
              className="block w-full px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 transition-colors"
            >
              Kontakta support omedelbart
            </a>
          </div>
          
          <p className="text-xs text-gray-500 mt-4">
            Om du blir debiterad trots detta fel, kontakta oss omedelbart.
          </p>
        </div>
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);

// 🛡️ ADMIN ERROR BOUNDARY - För adminpanelen
export const AdminErrorBoundary = ({ children, section = 'admin' }) => (
  <ErrorBoundary
    context={`admin-${section}`}
    level="section"
    title="Administrationsfel"
    message="Ett fel uppstod i adminpanelen. Vissa administrativa funktioner kanske inte fungerar."
    maxRetries={3}
    showSupport={true}
    fallback={(error, retry, retryCount) => (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <Shield className="w-12 h-12 mx-auto mb-4 text-red-500" />
        <h3 className="text-lg font-semibold text-red-800 mb-2">
          Administrationsfel i {section}
        </h3>
        <p className="text-red-600 mb-4">
          {error.message.includes('permission') ? 
            'Behörighetsfel - du kanske inte har tillgång till denna funktion.' :
            error.message.includes('network') ?
            'Nätverksfel - kontrollera internetanslutningen.' :
            'Ett tekniskt fel uppstod i administrationssystemet.'
          }
        </p>
        
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={retry}
            disabled={retryCount >= 3}
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors disabled:bg-gray-400"
          >
            Försök igen ({retryCount}/3)
          </button>
          
          <button
            onClick={() => window.location.href = '/admin/panel'}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition-colors"
          >
            Tillbaka till adminpanel
          </button>
        </div>
        
        {retryCount >= 2 && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
            <p className="text-sm text-yellow-700">
              Felet upprepas. Kontakta systemadministratören om problemet kvarstår.
            </p>
          </div>
        )}
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);

// 📅 CALENDAR ERROR BOUNDARY - För kalender och bokningskomponenter
export const CalendarErrorBoundary = ({ children }) => (
  <ErrorBoundary
    context="calendar-booking"
    level="section"
    title="Kalenderfel"
    message="Ett fel uppstod i kalenderfunktionen. Bokningar kanske inte visas korrekt."
    maxRetries={2}
    isolateError={true}
    fallback={(error, retry, retryCount) => (
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
        <Calendar className="w-8 h-8 mx-auto mb-2 text-blue-600" />
        <h3 className="font-medium text-blue-800 mb-2">Kalenderfel</h3>
        <p className="text-sm text-blue-700 mb-3">
          Kalendern kunde inte laddas. Detta kan påverka visning av lediga tider.
        </p>
        <div className="space-y-2">
          <button
            onClick={retry}
            disabled={retryCount >= 2}
            className="w-full px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors disabled:bg-gray-400"
          >
            Ladda om kalender
          </button>
          <button
            onClick={() => window.location.reload()}
            className="w-full px-3 py-2 border border-blue-300 text-blue-700 rounded hover:bg-blue-50 transition-colors"
          >
            Ladda om hela sidan
          </button>
        </div>
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);

// 🛒 CART ERROR BOUNDARY - För kundvagn och shopping
export const CartErrorBoundary = ({ children }) => (
  <ErrorBoundary
    context="shopping-cart"
    level="section"
    title="Kundvagnsfel"
    message="Ett fel uppstod i kundvagnen. Dina artiklar är fortfarande sparade."
    maxRetries={2}
    isolateError={false}
    fallback={(error, retry, retryCount) => (
      <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 text-center">
        <ShoppingCart className="w-8 h-8 mx-auto mb-2 text-orange-600" />
        <h3 className="font-medium text-orange-800 mb-2">Kundvagnsfel</h3>
        <p className="text-sm text-orange-700 mb-3">
          {error.message.includes('storage') ? 
            'Problem med att spara kundvagnsdata. Dina artiklar kanske försvinner.' :
            'Kundvagnen fungerar inte som förväntat. Dina artiklar är fortfarande sparade.'
          }
        </p>
        <div className="flex gap-2 justify-center">
          <button
            onClick={retry}
            disabled={retryCount >= 2}
            className="px-3 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 transition-colors disabled:bg-gray-400"
          >
            Återställ kundvagn
          </button>
          <button
            onClick={() => window.location.href = '/katalog'}
            className="px-3 py-2 border border-orange-300 text-orange-700 rounded hover:bg-orange-50 transition-colors"
          >
            Fortsätt handla
          </button>
        </div>
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);

// 👥 COMPANY ERROR BOUNDARY - För företagsrelaterade komponenter
export const CompanyErrorBoundary = ({ children, section = 'company' }) => (
  <ErrorBoundary
    context={`company-${section}`}
    level="section"
    title="Företagsfel"
    message="Ett fel uppstod i företagsfunktionerna."
    maxRetries={2}
    showSupport={true}
    fallback={(error, retry, retryCount) => (
      <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-center">
        <Users className="w-8 h-8 mx-auto mb-2 text-purple-600" />
        <h3 className="font-medium text-purple-800 mb-2">Företagsfel</h3>
        <p className="text-sm text-purple-700 mb-3">
          {error.message.includes('authentication') ? 
            'Behörighetsfel - logga in på nytt som företagsanvändare.' :
            error.message.includes('data') ?
            'Problem med att hämta företagsdata.' :
            'Ett tekniskt fel uppstod i företagssystemet.'
          }
        </p>
        <div className="space-y-2">
          <button
            onClick={retry}
            disabled={retryCount >= 2}
            className="w-full px-3 py-2 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors disabled:bg-gray-400"
          >
            Försök igen
          </button>
          {error.message.includes('authentication') && (
            <button
              onClick={() => window.location.href = '/foretag-auth'}
              className="w-full px-3 py-2 border border-purple-300 text-purple-700 rounded hover:bg-purple-50 transition-colors"
            >
              Logga in igen
            </button>
          )}
        </div>
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);

// ⚙️ SETTINGS ERROR BOUNDARY - För inställningar och konfiguration
export const SettingsErrorBoundary = ({ children }) => (
  <ErrorBoundary
    context="user-settings"
    level="section"
    title="Inställningsfel"
    message="Ett fel uppstod i inställningarna. Ändringar kanske inte sparas."
    maxRetries={1}
    isolateError={true}
    fallback={(error, retry, retryCount) => (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
        <Settings className="w-8 h-8 mx-auto mb-2 text-gray-600" />
        <h3 className="font-medium text-gray-800 mb-2">Inställningsfel</h3>
        <p className="text-sm text-gray-700 mb-3">
          {error.message.includes('save') ? 
            'Kunde inte spara inställningar. Försök igen.' :
            'Ett fel uppstod när inställningarna skulle laddas.'
          }
        </p>
        <button
          onClick={retry}
          className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors"
        >
          Ladda om inställningar
        </button>
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);

// 🔌 API ERROR BOUNDARY - För API-anrop och externa tjänster
export const ApiErrorBoundary = ({ children, apiName = 'API' }) => (
  <ErrorBoundary
    context={`api-${apiName.toLowerCase()}`}
    level="component"
    title={`${apiName} anslutningsfel`}
    message="Problem med att ansluta till externa tjänster."
    maxRetries={3}
    isolateError={true}
    fallback={(error, retry, retryCount) => (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
        <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-red-600" />
        <h3 className="font-medium text-red-800 mb-2">{apiName} Anslutningsfel</h3>
        <p className="text-sm text-red-700 mb-3">
          {error.message.includes('network') || error.message.includes('fetch') ? 
            'Nätverksfel - kontrollera din internetanslutning.' :
            error.message.includes('timeout') ?
            'Anslutningen tog för lång tid.' :
            'Problem med att ansluta till externa tjänster.'
          }
        </p>
        <div className="space-y-2">
          <button
            onClick={retry}
            disabled={retryCount >= 3}
            className="w-full px-3 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors disabled:bg-gray-400"
          >
            Försök ansluta igen ({retryCount}/3)
          </button>
          {retryCount >= 2 && (
            <p className="text-xs text-red-600">
              Om problemet kvarstår kan det vara ett temporärt fel med {apiName}.
            </p>
          )}
        </div>
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);

// 📱 ROUTE ERROR BOUNDARY - För routing och navigering
export const RouteErrorBoundary = ({ children, routeName = 'sida' }) => (
  <ErrorBoundary
    context={`route-${routeName}`}
    level="page"
    title="Sidan kunde inte laddas"
    message="Ett fel uppstod när sidan skulle laddas."
    maxRetries={2}
    showSupport={false}
    fallback={(error, retry, retryCount) => (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6 text-center">
          <div className="text-6xl mb-4">🚧</div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">
            Sidan kunde inte laddas
          </h2>
          <p className="text-gray-600 mb-4">
            {error.message.includes('ChunkLoadError') ? 
              'Det finns en ny version av sidan tillgänglig. Ladda om för att få den senaste versionen.' :
              'Ett tekniskt fel uppstod när sidan skulle laddas.'
            }
          </p>
          
          <div className="space-y-3">
            <button
              onClick={() => window.location.reload()}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              <RefreshCw className="w-4 h-4 mr-2 inline" />
              Ladda om sidan
            </button>
            
            <button
              onClick={() => window.location.href = '/'}
              className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50 transition-colors"
            >
              <Home className="w-4 h-4 mr-2 inline" />
              Gå till startsidan
            </button>
          </div>
          
          {error.message.includes('ChunkLoadError') && (
            <p className="text-xs text-blue-600 mt-4">
              Detta är vanligtvis inte ett allvarligt fel och löses genom att ladda om sidan.
            </p>
          )}
        </div>
      </div>
    )}
  >
    {children}
  </ErrorBoundary>
);

// 🏗️ HOC CREATORS - För att enkelt skapa wrappade komponenter
export const createFormErrorBoundary = (formName) => (Component) =>
  withErrorBoundary(Component, {
    context: `form-${formName}`,
    level: 'section',
    isolateError: true,
    maxRetries: 2,
  });

export const createApiErrorBoundary = (apiName) => (Component) =>
  withErrorBoundary(Component, {
    context: `api-${apiName}`,
    level: 'component', 
    isolateError: true,
    maxRetries: 3,
  });

export const createSectionErrorBoundary = (sectionName) => (Component) =>
  withErrorBoundary(Component, {
    context: `section-${sectionName}`,
    level: 'section',
    isolateError: false,
    maxRetries: 2,
  });

// 📊 UTILITY FUNCTIONS
export const errorBoundaryUtils = {
  // Test function för att trigga errors (endast development)
  triggerTestError: (errorType = 'generic') => {
    if (process.env.NODE_ENV !== 'development') return;
    
    const errors = {
      generic: () => { throw new Error('Test error från ErrorBoundary utils'); },
      chunk: () => { throw new Error('ChunkLoadError: Test chunk loading error'); },
      network: () => { throw new Error('Network Error: Test network error'); },
      permission: () => { throw new Error('Permission denied: Test permission error'); },
      validation: () => { throw new Error('Validation error: Test form validation error'); },
      timeout: () => { throw new Error('Request timeout: Test API timeout error'); },
    };
    
    const errorFunction = errors[errorType] || errors.generic;
    errorFunction();
  },
  
  // Wrap en komponent med lämplig error boundary baserat på typ
  wrapWithAppropriateErrorBoundary: (Component, type, options = {}) => {
    const boundaries = {
      form: FormErrorBoundary,
      payment: PaymentErrorBoundary,
      admin: AdminErrorBoundary,
      calendar: CalendarErrorBoundary,
      cart: CartErrorBoundary,
      company: CompanyErrorBoundary,
      settings: SettingsErrorBoundary,
      api: ApiErrorBoundary,
      route: RouteErrorBoundary,
    };
    
    const BoundaryComponent = boundaries[type] || ErrorBoundary;
    
    return React.forwardRef((props, ref) => (
      <BoundaryComponent {...options}>
        <Component {...props} ref={ref} />
      </BoundaryComponent>
    ));
  }
};

// Standard exports
export {
  FormErrorBoundary as Form,
  PaymentErrorBoundary as Payment,
  AdminErrorBoundary as Admin,
  CalendarErrorBoundary as Calendar,
  CartErrorBoundary as Cart,
  CompanyErrorBoundary as Company,
  SettingsErrorBoundary as Settings,
  ApiErrorBoundary as Api,
  RouteErrorBoundary as Route,
}; 