// src/pages/HomePage.jsx
import React, { useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import useNotifications from '../hooks/useNotifications';

import LoadingSpinner from '../components/LoadingSpinner';
import { warn } from '../utils/logger';
import {
  Home,
  User,
  Building2,
  Settings,
  BookOpen,
  Calendar,
  BarChart3,
  Wrench,
  CheckCircle,
  UserCheck,
  Shield,
  Zap,
  Award,
  Lock,
  RefreshCw // ✅ TILLAGD för retry-funktionalitet
} from 'lucide-react';

/**
 * Startsida för BokaRent
 * Innehåller knappar för kund-, företag- och adminautentisering
 * Med förbättrad säkerhet, UX och performance
 */
export default function HomePage() {
  const { user, userProfile, loading, error } = useAuth();
  const { error: notificationError } = useNotifications();



  // ✅ FÖRBÄTTRAT: Hantera notifikationsfel tyst
  useEffect(() => {
    if (notificationError) {
      warn('HomePage', 'Notification error (handled gracefully)', { error: notificationError });
    }
  }, [notificationError]);

  // ✅ FÖRBÄTTRAT: Memoized analytics tracking
  const trackUserChoice = useCallback((choice) => {
    if (window.gtag) {
      window.gtag('event', 'user_choice', {
        choice_type: choice,
        timestamp: new Date().toISOString(),
        user_role: user?.roll || 'guest',
        session_id: sessionStorage.getItem('session_id') || 'unknown'
      });
    }
  }, [user?.roll]);

  // Analytics tracking
  useEffect(() => {
    if (window.gtag) {
      window.gtag('event', 'page_view', {
        page_title: 'Startsida',
        page_location: window.location.href,
        user_type: user?.roll || 'guest',
        is_returning_user: !!user
      });
    }
  }, [user]);

  // ✅ FÖRBÄTTRAT: Enhanced error handling
  const handleRetry = useCallback(() => {
    if (window.gtag) {
      window.gtag('event', 'error_retry', {
        error_type: 'page_load_error',
        page: 'startsida'
      });
    }
    window.location.reload();
  }, []);

  // Loading state - oförändrat
  if (loading) {
    return (
      <div className="page-container center-container">
        <div className="bg-white rounded-2xl p-8 shadow-xl text-center">
          <LoadingSpinner size="large" />
          <p className="mt-4 text-gray-600 font-medium">Laddar BokaRent...</p>
          <p className="text-sm text-gray-500 mt-2">Detta tar bara några sekunder</p>
        </div>
      </div>
    );
  }

  // ✅ FÖRBÄTTRAT: Enhanced error state
  if (error) {
    return (
      <div className="page-container-red center-container p-4">
        <div className="bg-white rounded-2xl p-8 shadow-xl text-center max-w-md w-full">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Shield className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-red-800 mb-2">Något gick fel</h2>
          <p className="text-red-600 mb-6 leading-relaxed">{typeof error === 'string' ? error : error?.message || JSON.stringify(error)}</p>
          <div className="flex flex-col gap-3">
            <button
              onClick={handleRetry}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors font-semibold"
            >
              <RefreshCw className="w-4 h-4" />
              Försök igen
            </button>
            <Link
              to="/"
              className="text-gray-600 hover:text-gray-800 transition-colors text-sm"
            >
              Eller gå till startsidan
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Memoized user role checks
  const isAdmin = userProfile?.roll === 'admin';
  const isCompany = userProfile?.roll === 'foretag';
  const isCustomer = userProfile?.roll === 'kund';

  // Fallback för inloggade användare
  if (user) {
    return (
      <div className="page-container-purple center-container-col">
        <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-2xl p-10 max-w-2xl w-full text-center border border-gray-100">
          <h1 className="text-3xl font-bold mb-4 text-gradient">
            Välkommen tillbaka, {userProfile?.namn || userProfile?.displayName || user.displayName || user.email}!
          </h1>
          <p className="text-lg text-gray-600 mb-6">Du är inloggad som <b>{userProfile?.roll || 'användare'}</b>.</p>
          {isCompany && (
            <Link to="/foretag/panel" className="px-6 py-3 bg-emerald-600 text-white rounded-xl font-semibold shadow hover:bg-emerald-700 transition-all">Gå till företagspanel</Link>
          )}
          {isCustomer && (
            <Link to="/konto" className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold shadow hover:bg-blue-700 transition-all">Gå till mitt konto</Link>
          )}
          {isAdmin && (
            <Link to="/admin/panel" className="px-6 py-3 bg-red-600 text-white rounded-xl font-semibold shadow hover:bg-red-700 transition-all">Gå till adminpanel</Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative page-container-purple">
      {/* Inloggningsval för icke-inloggade */}
      {!user && (
        <div className="center-container-col min-h-screen p-8">
          <div className="bg-white/80 backdrop-blur-sm rounded-3xl shadow-2xl p-10 max-w-4xl w-full text-center border border-gray-100">
            <div className="mb-8">
              <h1 className="text-4xl font-bold mb-4 text-gradient">
                Välkommen till BokaRent
              </h1>
              <p className="text-xl text-gray-600 mb-2">Din plattform för tjänster och bokning</p>
              <p className="text-gray-500">Välj hur du vill logga in för att komma igång</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-3xl mx-auto">
              <Link
                to="/kund-auth"
                className="group btn-hero-customer"
              >
                <div className="btn-hero-overlay"></div>
                <div className="relative z-10 flex flex-col items-center">
                  <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mb-4 group-hover:bg-white/30 transition-colors duration-300">
                    <User className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="text-2xl font-bold mb-2">Jag är kund</h3>
                  <p className="text-blue-100 opacity-90 text-sm leading-relaxed">
                    Hitta och boka produkter från våra verifierade företag
                  </p>
                </div>
                <div className="btn-hero-underline-blue"></div>
              </Link>

              <Link
                to="/foretag-auth"
                className="group btn-hero-company"
              >
                <div className="btn-hero-overlay"></div>
                <div className="relative z-10 flex flex-col items-center">
                  <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mb-4 group-hover:bg-white/30 transition-colors duration-300">
                    <Building2 className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="text-2xl font-bold mb-2">Jag är företag</h3>
                  <p className="text-emerald-100 opacity-90 text-sm leading-relaxed">
                    Hantera dina produkter och ta emot bokningar från kunder
                  </p>
                </div>
                <div className="btn-hero-underline-green"></div>
              </Link>
            </div>

            <div className="mt-8 text-center">
              <p className="text-gray-500 text-sm">
                Har du inget konto? Registrera dig när du klickar på knappen ovan
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Admin snabbvalskort */}
      {isAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-10 max-w-4xl mx-auto w-full">
          {/* Adminpanel */}
          <Link
            to="/admin/panel"
            className="group btn-small-red"
          >
            <Settings className="w-8 h-8 mb-2" />
            <h3 className="text-lg font-bold mb-1">Adminpanel</h3>
            <p className="text-sm opacity-80">Översikt & systeminställningar</p>
          </Link>
          {/* Företagsgodkännande */}
          {/* <Link
            to="/admin/godkann-foretag"
            className="group bg-gradient-to-br from-blue-500 to-blue-700 text-white p-6 rounded-2xl shadow-lg hover:scale-105 transition-all duration-200 flex flex-col items-center"
          >
            <CheckCircle className="w-8 h-8 mb-2" />
            <h3 className="text-lg font-bold mb-1">Företagsgodkännande</h3>
            <p className="text-sm opacity-80">Godkänn eller avvisa företag</p>
          </Link> */}
          {/* Kontoinställningar */}
          <Link
            to="/installningar"
            className="group btn-small-gray"
          >
            <UserCheck className="w-8 h-8 mb-2" />
            <h3 className="text-2xl sm:text-3xl font-bold mb-1">Kontoinställningar</h3>
            <p className="text-sm opacity-80">Hantera ditt adminkonto</p>
          </Link>
        </div>
      )}
    </div>
  );
}