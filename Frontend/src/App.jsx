import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
// import './styles/index.css';

// Core providers och layouts
import { AuthProvider } from './AuthProvider';
import { ToastProvider } from './context/ToastProvider';
import { KundvagnProvider } from './context/KundvagnContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import ScrollToTop from './components/ScrollToTop';
import ErrorBoundary from './components/ErrorBoundary';
import OfflineSessionIndicator from './components/OfflineSessionIndicator';
import { initializePWA } from './utils/pwaManager';

// Routing komponenter
import RouteWrapper from './components/routing/RouteWrapper';
import NotFound from './components/navigation/NotFound';
import MiniContract from './components/MiniContract';
import ClientContract from "./components/contracts/ClientContract";







// Loading komponenter
import { AuthLoader, CustomerLoader, CompanyLoader, AdminLoader, PaymentLoader } from './components/loading/PageLoader';

// Hooks
import usePerformanceMonitoring from './hooks/usePerformanceMonitoring';
import useGlobalErrorHandler from './hooks/useGlobalErrorHandler';

// Direktimporterade komponenter (inte lazy)
import HomePage from './pages/HomePage';
import LoginForm from './forms/LoginForm';
import RegisterForm from './forms/RegisterForm';
import Unauthorized from './pages/Unauthorized';
import SettingsPage from './pages/SettingsPage';
import LaggTillBetalkort from './pages/LaggTillBetalkort';
import Profil from './pages/Profil';
import AdminAllaForetag from './pages/AdminAllaForetag';
import ForetagKalender from './pages/ForetagKalender';
import KundKalender from './pages/KundKalender';
import AdminAllaKunder from './pages/AdminAllaKunder';
import ProfileSettings from './components/company/ProfileSettings';
import AdminBetalningar from './pages/AdminBetalningar';
import StripeOnboarding from './components/company/StripeOnboarding';
import { ForetagBetalningar } from './pages/CompanyDashboard';
import SearchPage from './pages/SearchPage';
import ForetagStripeOnboardingCallback from './pages/ForetagStripeOnboardingCallback';
import PaymentSuccessPage from './pages/PaymentSuccessPage';
import PaymentCancellation from './pages/PaymentCancellation';
import BottomNav from './components/BottomNav';
import { NavVisibilityProvider } from './context/NavVisibilityContext';

import { ResetPasswordPage } from './pages/ResetPasswordPage';





// Lazy loaded komponenter
import * as LazyComponents from './routing/lazyComponents';

// Global error display komponent
function GlobalErrorDisplay({ error, onRetry, retryCount }) {
  const isDevelopment = process.env.NODE_ENV === 'development';

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-gray-100 flex items-center justify-center p-4">
      <div className="text-center bg-white rounded-2xl shadow-xl max-w-md w-full mx-4 border border-red-200">
        <div className="text-6xl mb-6">🚨</div>
        <h1 className="text-2xl font-bold text-red-800 mb-4">
          Applikationsfel
        </h1>
        <p className="text-red-600 mb-6">
          Ett kritiskt fel uppstod. Klicka på "Försök igen" för att ladda om applikationen.
        </p>
        <div className="space-y-3">
          <button
            onClick={onRetry}
            className="w-full bg-red-600 text-white px-6 py-3 rounded-lg hover:bg-red-700 transition-colors font-semibold"
          >
            🔄 Försök igen ({retryCount})
          </button>
          <button
            onClick={() => window.location.href = '/'}
            className="w-full border-2 border-gray-300 text-gray-700 px-6 py-3 rounded-lg hover:bg-gray-50 transition-colors"
          >
            🏠 Gå till startsidan
          </button>
        </div>
        {isDevelopment && (
          <details className="mt-4 text-left">
            <summary className="cursor-pointer text-sm text-gray-500">
              Teknisk information
            </summary>
            <pre className="text-xs bg-gray-100 p-2 rounded mt-2 overflow-auto">
              {error.stack || error.message}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}

// Huvudkomponent
export default function App() {
  // Hooks för global funktionalitet
  const { performanceError } = usePerformanceMonitoring();
  const { globalError, retryCount, handleGlobalRetry } = useGlobalErrorHandler();

  // 📱 ENHANCED: Initialize PWA functionality
  useEffect(() => {
    const initApp = async () => {
      try {
        // Initialize PWA features
        await initializePWA();
        console.log('📱 PWA initialized successfully');
      } catch (error) {
        console.warn('📱 PWA initialization failed:', error);
      }
    };

    initApp();
  }, []);

  // Global error state
  if (globalError) {
    return (
      <GlobalErrorDisplay
        error={globalError}
        onRetry={handleGlobalRetry}
        retryCount={retryCount}
      />
    );
  }

  return (
    <AuthProvider>
      <ToastProvider>
        <KundvagnProvider>
          <ErrorBoundary
            title="Applikationsfel upptäckt"
            message="Ett oväntat fel uppstod i applikationen. Detta är en säkerhetsmekanism som förhindrar att hela appen kraschar."
            onError={(error, errorInfo) => {
              console.error('ErrorBoundary fångade fel:', error);
              console.error('ErrorInfo:', errorInfo);
              // Behåll befintlig error handling genom att inte interferera
            }}
          >
            <Router
              future={{
                v7_startTransition: true,
                v7_relativeSplatPath: true
              }}
            >
              <ScrollToTop />
              <OfflineSessionIndicator position="top-right" />
               <NavVisibilityProvider>
              <Layout>
                <Routes>
                  {/* PUBLIKA ROUTES */}
                 <Route
    path="/"
    element={
      <RouteWrapper title="Hem" retryKey={`home-${retryCount}`}>
        <HomePage />
      </RouteWrapper>
    }
  />




  <Route
    path="/login"
    element={
      <RouteWrapper title="Logga in" retryKey={`login-${retryCount}`}>
        <LoginForm />
      </RouteWrapper>
    }
  />
  <Route
    path="/register"
    element={
      <RouteWrapper title="Skapa konto" retryKey={`register-${retryCount}`}>
        <RegisterForm />
      </RouteWrapper>
    }
  />
  <Route path="/client-contract" element={<ClientContract />} />

  <Route
    path="/unauthorized"
    element={
      <RouteWrapper title="Åtkomst nekad" retryKey={`unauth-${retryCount}`}>
        <Unauthorized />
      </RouteWrapper>
    }
  />
  <Route
    path="/kontakt"
    element={
      <RouteWrapper title="Kontakta oss" retryKey={`kontakt-${retryCount}`}>
        <LazyComponents.ContactUs />
      </RouteWrapper>
    }
  />
{/* CONTRACT ROUTES */}
<Route
  path="/foretag-contract"
  element={
    <RouteWrapper title="Företagsvillkor" retryKey={`firma-contract-${retryCount}`}>
      <MiniContract userRole="company" />
    </RouteWrapper>
  }
/>

<Route
  path="/kund-contract"
  element={
    <RouteWrapper title="Kundvillkor" retryKey={`client-contract-${retryCount}`}>
      <MiniContract userRole="client" />
    </RouteWrapper>
  }
/>


  {/* Ruta pentru resetare parolă */}
  <Route
    path="/forgot-password"
    element={
      <RouteWrapper title="Reset Password" retryKey={`reset-${retryCount}`}>
        <ResetPasswordPage />
      </RouteWrapper>
    }
  />

                  {/* AUTH ROUTES */}
                  <Route
                    path="/verify"
                    element={
                      <RouteWrapper title="Verifiera konto" fallback={<AuthLoader />} retryKey={`verify-${retryCount}`}>
                        <LazyComponents.VerifyForm />
                      </RouteWrapper>
                    }
                  />
                  <Route
                    path="/kund-auth"
                    element={
                      <RouteWrapper title="Kundautentisering" fallback={<AuthLoader />} retryKey={`kund-auth-${retryCount}`}>
                        <LazyComponents.KundAuth />
                      </RouteWrapper>
                    }
                  />
                  <Route
                    path="/foretag-auth"
                    element={
                      <RouteWrapper title="Företagsautentisering" fallback={<AuthLoader />} retryKey={`foretag-auth-${retryCount}`}>
                        <LazyComponents.ForetagAuth />
                      </RouteWrapper>
                    }
                  />
                  <Route
                    path="/verify-account"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Väntar på verifiering" fallback={<CompanyLoader />} retryKey={`verify-account-${retryCount}`}>
                          <LazyComponents.VerifyAccount />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />

                  {/* KUNDROUTES */}
                  <Route
                    path="/katalog"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'admin']} allowGuests={true}>
                        <RouteWrapper title="Företagskatalog" fallback={<CustomerLoader />} retryKey={`katalog-${retryCount}`}>
                          <LazyComponents.CompanyDirectory />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/services"
                    element={
                      <ProtectedRoute allowedRoles={['kund']} allowGuests={true}>
                        <RouteWrapper title="Alla tjänster" fallback={<CustomerLoader />} retryKey={`services-${retryCount}`}>
                          <LazyComponents.ServicesPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/kundvagn"
                    element={
                      <ProtectedRoute allowedRoles={['kund']} allowGuests={true}>
                        <RouteWrapper title="Kundvagn" fallback={<CustomerLoader />} retryKey={`kundvagn-${retryCount}`}>
                          <LazyComponents.CartPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/checkout"
                    element={
                      <ProtectedRoute allowedRoles={['kund']}>
                        <RouteWrapper title="Kassan" fallback={<CustomerLoader />} retryKey={`checkout-${retryCount}`}>
                          <LazyComponents.Checkout />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/betalning"
                    element={
                      <ProtectedRoute allowedRoles={['kund']}>
                        <RouteWrapper title="Betalning" fallback={<PaymentLoader />} retryKey={`betalning-${retryCount}`}>
                          <LazyComponents.BetalningPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/tack"
                    element={
                      <ProtectedRoute allowedRoles={['kund']}>
                        <RouteWrapper title="Tack för din beställning" fallback={<CustomerLoader />} retryKey={`tack-${retryCount}`}>
                          <LazyComponents.ThankYouPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/boka/:tjanstId"
                    element={
                      <ProtectedRoute allowedRoles={['kund']} allowGuests={true}>
                        <RouteWrapper title="Boka tjänst" fallback={<CustomerLoader />} retryKey={`boka-${retryCount}`}>
                          <LazyComponents.BookingPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/bekrafta-bokning"
                    element={
                      <ProtectedRoute allowedRoles={['kund']}>
                        <RouteWrapper title="Bekräfta bokning" fallback={<CustomerLoader />} retryKey={`bekrafta-${retryCount}`}>
                          <LazyComponents.ConfirmBookingPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  
<Route
  path="/paymentsuccess"
  element={
    <ProtectedRoute allowedRoles={['kund']}>
      <RouteWrapper title="Betalningen lyckades" retryKey={`betalning-success-${retryCount}`}>
        <PaymentSuccessPage />
      </RouteWrapper>
    </ProtectedRoute>
  }
/>

<Route
  path="/paymentcanceled"
  element={
    <ProtectedRoute allowedRoles={['kund']}>
      <RouteWrapper title="Betalningen avbröts" retryKey={`betalning-cancel-${retryCount}`}>
        <PaymentCancellation />
      </RouteWrapper>
    </ProtectedRoute>
  }
/>




                  <Route
                    path="/confirm-booking"
                    element={
                      <ProtectedRoute allowedRoles={['kund']}>
                        <RouteWrapper title="Bekräfta bokning" fallback={<CustomerLoader />} retryKey={`confirm-booking-${retryCount}`}>
                          <LazyComponents.ConfirmBookingPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/konto"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'foretag', 'admin']}>
                        <RouteWrapper title="Mitt konto" fallback={<CustomerLoader />} retryKey={`konto-${retryCount}`}>
                          <LazyComponents.AccountPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/mina-bokningar"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'admin']}>
                        <RouteWrapper title="Mina bokningar" fallback={<CustomerLoader />} retryKey={`bokningar-${retryCount}`}>
                          <LazyComponents.MyBookingsPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/kundbokningar"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'admin']}>
                        <RouteWrapper title="Detaljerad bokningsvy" fallback={<CustomerLoader />} retryKey={`kundbokningar-${retryCount}`}>
                          <LazyComponents.CustomerBookingsPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/favoriter"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'admin']}>
                        <RouteWrapper title="Mina favoriter" fallback={<CustomerLoader />} retryKey={`favoriter-${retryCount}`}>
                          <LazyComponents.Favorites />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/meddelanden"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'admin']}>
                        <RouteWrapper title="Mina meddelanden" fallback={<CustomerLoader />} retryKey={`meddelanden-${retryCount}`}>
                          <LazyComponents.KundMeddelanden />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/erbjudanden"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'admin']} allowGuests={true}>
                        <RouteWrapper title="Erbjudanden" fallback={<CustomerLoader />} retryKey={`erbjudanden-${retryCount}`}>
                          <LazyComponents.OffersPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/faq"
                    element={
                      <RouteWrapper title="Vanliga frågor" retryKey={`faq-${retryCount}`}>
                        <LazyComponents.FAQ />
                      </RouteWrapper>
                    }
                  />
                  <Route
                    path="/foretag/:foretagsNamn"
                    element={
                      <RouteWrapper title="Företagsdetalj" retryKey={`foretag-detalj`}>
                        <LazyComponents.ForetagDetalj />
                      </RouteWrapper>
                    }
                  />
                  <Route
                    path="/foretag/:foretagsNamn/kalender"
                    element={
                      <RouteWrapper title="Boka tid" retryKey={`kalender-${retryCount}`}>
                        <KundKalender />
                      </RouteWrapper>
                    }
                  />
                  <Route
                    path="/betalmetoder/lagg-till"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'admin']}>
                        <RouteWrapper title="Lägg till betalkort">
                          <LaggTillBetalkort />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />

                  {/* FÖRETAGSROUTES */}
                  <Route
                    path="/foretag/panel"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Företagspanel" fallback={<CompanyLoader />} retryKey={`foretag-panel-${retryCount}`}>
                          <LazyComponents.CompanyDashboard />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/foretag/profil"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Redigera företagsprofil" fallback={<CompanyLoader />} retryKey={`foretag-profil-${retryCount}`}>
                          <LazyComponents.ForetagsprofilForm />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/foretag/tjanster"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Hantera tjänster" fallback={<CompanyLoader />} retryKey={`foretag-tjanster-${retryCount}`}>
                          <LazyComponents.ForetagstjansterForm />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/foretag/kalender"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Kalender" fallback={<CompanyLoader />} retryKey={`foretag-kalender-${retryCount}`}>
                          <ForetagKalender />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/foretag/anstallda"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Anställda" fallback={<CompanyLoader />} retryKey={`foretag-anstallda-${retryCount}`}>
                          <LazyComponents.ForetagAnstallda />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/foretag/meddelanden"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Meddelanden" fallback={<CompanyLoader />} retryKey={`foretag-meddelanden-${retryCount}`}>
                          <LazyComponents.ForetagMeddelanden />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/foretag/kundbokningar"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Kundbokningar" fallback={<CompanyLoader />} retryKey={`foretag-kundbokningar-${retryCount}`}>
                          <LazyComponents.ForetagKundbokningar />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/foretag/recensioner"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Recensioner" fallback={<CompanyLoader />} retryKey={`foretag-recensioner-${retryCount}`}>
                          <LazyComponents.ForetagRecensioner />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  
                  <Route
                    path="/foretag/notifikationer"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Notifikationer" fallback={<CompanyLoader />} retryKey={`foretag-notifikationer-${retryCount}`}>
                          <LazyComponents.ForetagNotifikationer />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/foretag/betalningar"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Mina betalningar" fallback={<CompanyLoader />} retryKey={`foretag-betalningar-${retryCount}`}>
                          <ForetagBetalningar />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/foretag/stripe-onboarding/callback"
                    element={
                      <ProtectedRoute allowedRoles={['foretag']}>
                        <RouteWrapper title="Stripe-återanslutning" fallback={<CompanyLoader />} retryKey={`stripe-callback-${retryCount}`}>
                          <ForetagStripeOnboardingCallback />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />

                  {/* ADMINROUTES */}
                  <Route
                    path="/admin/panel"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <RouteWrapper title="Adminpanel" fallback={<AdminLoader />} retryKey={`admin-panel-${retryCount}`}>
                          <LazyComponents.AdminPanel />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/kategorier"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <RouteWrapper title="Hantera kategorier" fallback={<AdminLoader />} retryKey={`admin-kategorier-${retryCount}`}>
                          <LazyComponents.AdminCategories />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/foretag"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <RouteWrapper title="Alla företag" fallback={<AdminLoader />} retryKey={`admin-foretag-${retryCount}`}>
                          <AdminAllaForetag />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/kunder"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <RouteWrapper title="Alla kunder" fallback={<AdminLoader />} retryKey={`admin-kunder-${retryCount}`}>
                          <AdminAllaKunder />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/betalningar"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <RouteWrapper title="Alla betalningar" fallback={<AdminLoader />} retryKey={`admin-betalningar-${retryCount}`}>
                          <AdminBetalningar />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/recensioner"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <RouteWrapper title="Hantera recensioner" fallback={<AdminLoader />} retryKey={`admin-recensioner-${retryCount}`}>
                          <LazyComponents.AdminRecensioner />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/stripe-onboarding"
                    element={
                      <ProtectedRoute allowedRoles={['admin']}>
                        <RouteWrapper title="Stripe-koppling" fallback={<AdminLoader />} retryKey={`admin-stripe-${retryCount}`}>
                          <StripeOnboarding />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />

                  {/* ÖVRIGA ROUTES */}
                  <Route
                    path="/installningar"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'foretag', 'admin']}>
                        <RouteWrapper title="Kontoinställningar">
                          <SettingsPage />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/profil"
                    element={
                      <ProtectedRoute allowedRoles={['kund', 'foretag', 'admin']}>
                        <RouteWrapper title="Min profil">
                          <Profil />
                        </RouteWrapper>
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/sok"
                    element={
                      <RouteWrapper title="Sök" retryKey={`sok-page`}>
                        <SearchPage />
                      </RouteWrapper>
                    }
                  />

                  {/* 404 & FALLBACK ROUTES */}
                  <Route
                    path="/404"
                    element={
                      <RouteWrapper title="Sida ej hittad" retryKey={`404-${retryCount}`}>
                        <NotFound />
                      </RouteWrapper>
                    }
                  />

                     

                  <Route path="*" element={<Navigate to="/404" replace />} />
                </Routes>
                <BottomNav />
              </Layout>
              </NavVisibilityProvider>
            </Router>
          </ErrorBoundary>
        </KundvagnProvider>
      </ToastProvider>
    </AuthProvider>
  );
} 

