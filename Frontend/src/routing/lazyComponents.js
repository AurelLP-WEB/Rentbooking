import { lazy } from 'react';

// Helper function för lazy loading med felhantering
const createLazyComponent = (importFunc, fallbackName) => {
  return lazy(() => 
    importFunc().catch(error => {
      console.error(`Failed to load component ${fallbackName}:`, error);
      
      // Return a fallback component that shows an error message
      return {
        default: ({ children, ...props }) => (
          <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6 text-center">
              <div className="text-6xl text-red-500 mb-4">⚠️</div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Kunde inte ladda sidan
              </h2>
              <p className="text-gray-600 mb-4">
                Det uppstod ett fel när sidan skulle laddas. Försök igen senare.
              </p>
              <button
                onClick={() => window.location.reload()}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Ladda om sidan
              </button>
            </div>
          </div>
        )
      };
    })
  );
};

// Auth & Verifiering
export const VerifyForm = createLazyComponent(
  () => import('../pages/VerifyForm'),
  'VerifyForm'
);

export const KundAuth = createLazyComponent(
  () => import('../pages/KundAuth'),
  'KundAuth'
);

export const ForetagAuth = createLazyComponent(
  () => import('../pages/ForetagAuth'),
  'ForetagAuth'
);

export const ContactUs = createLazyComponent(
  () => import('../pages/ContactUs'),
  'ContactUs'
);

export const VerifyAccount = createLazyComponent(
  () => import('../pages/VerifyAccount'),
  'VerifyAccount'
);

// Kundrelaterade sidor
export const CompanyDirectory = createLazyComponent(
  () => import('../components/CompanyDirectory'),
  'CompanyDirectory'
);

export const ServicesPage = createLazyComponent(
  () => import('../pages/ServicesPage'),
  'ServicesPage'
);

export const CartPage = createLazyComponent(
  () => import('../pages/CartPage'),
  'CartPage'
);

export const Checkout = createLazyComponent(
  () => import('../pages/Checkout'),
  'Checkout'
);

export const BetalningPage = createLazyComponent(
  () => import('../pages/BetalningPage'),
  'BetalningPage'
);

export const ThankYouPage = createLazyComponent(
  () => import('../pages/ThankYouPage'),
  'ThankYouPage'
);

export const BookingPage = createLazyComponent(
  () => import('../pages/BookingPage'),
  'BookingPage'
);

export const ConfirmBookingPage = createLazyComponent(
  () => import('../pages/ConfirmBookingPage'),
  'ConfirmBookingPage'
);

export const AccountPage = createLazyComponent(
  () => import('../pages/AccountPage'),
  'AccountPage'
);

export const MyBookingsPage = createLazyComponent(
  () => import('../pages/MyBookingsPage'),
  'MyBookingsPage'
);

export const CustomerBookingsPage = createLazyComponent(
  () => import('../pages/CustomerBookingsPage'),
  'CustomerBookingsPage'
);

export const Favorites = createLazyComponent(
  () => import('../components/Favorites'),
  'Favorites'
);

export const KundMeddelanden = createLazyComponent(
  () => import('../pages/KundMeddelanden'),
  'KundMeddelanden'
);

export const OffersPage = createLazyComponent(
  () => import('../pages/OffersPage'),
  'OffersPage'
);

export const FAQ = createLazyComponent(
  () => import('../pages/FAQ'),
  'FAQ'
);

export const AdminRecensioner = createLazyComponent(
  () => import('../pages/AdminRecensioner'),
  'AdminRecensioner'
);

export const ForetagRecensioner = createLazyComponent(
  () => import('../pages/ForetagRecensioner'),
  'ForetagRecensioner'
);

// Företagsrelaterade sidor
export const CompanyDashboard = createLazyComponent(
  () => import('../pages/CompanyDashboard'),
  'CompanyDashboard'
);

export const ForetagsprofilForm = createLazyComponent(
  () => import('../forms/ForetagsprofilForm'),
  'ForetagsprofilForm'
);

export const ForetagstjansterForm = createLazyComponent(
  () => import('../forms/ForetagstjansterForm'),
  'ForetagstjansterForm'
);

export const ForetagNotifikationer = createLazyComponent(
  () => import('../pages/ForetagNotifikationer'),
  'ForetagNotifikationer'
);

export const ForetagMeddelanden = createLazyComponent(
  () => import('../pages/ForetagMeddelanden'),
  'ForetagMeddelanden'
);

export const ForetagKundbokningar = createLazyComponent(
  () => import('../pages/ForetagKundbokningar'),
  'ForetagKundbokningar'
);

export const ForetagDetalj = createLazyComponent(
  () => import('../pages/ForetagDetalj'),
  'ForetagDetalj'
);

// Admin sidor
export const AdminPanel = createLazyComponent(
  () => import('../pages/AdminPanel'),
  'AdminPanel'
);

export const AdminCategories = createLazyComponent(
  () => import('../pages/AdminCategories'),
  'AdminCategories'
);

export const ForetagAnstallda = createLazyComponent(
  () => import('../pages/ForetagAnstallda'),
  'ForetagAnstallda'
);

export default createLazyComponent; 