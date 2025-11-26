import React, { useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import {
  Shield,
  AlertTriangle,
  User,
  Building2,
  Settings,
  LogOut,
  ArrowLeft,
  Home,
  Lock,
  RefreshCw,
  HelpCircle
} from 'lucide-react';

/**
 * Unauthorized Access Page
 * Visar när användare försöker komma åt sidor de inte har behörighet till
 * Med förbättrad UX, analytics och felhantering
 */
export default function Unauthorized() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logOut } = useAuth();
  const toast = useToast();
  const toastShown = useRef(false);

  // Anpassat meddelande för företag som inte är godkända
  const isNotApprovedCompany = user?.roll === 'foretag' && location.state && (location.state.reason === 'not-approved-calendar' || location.state.reason === 'not-approved-tjanster');

  // ✅ FÖRBÄTTRAT: Analytics tracking för säkerhetsändamål
  useEffect(() => {
    // Spåra unauthorized access för säkerhetsanalys
    if (window.gtag) {
      window.gtag('event', 'unauthorized_access', {
        attempted_page: location.pathname,
        user_role: user?.roll || 'unauthenticated',
        user_email: user?.email || 'anonymous',
        timestamp: new Date().toISOString(),
        referrer: document.referrer || 'direct'
      });
    }

    if (toastShown.current) return;
    toastShown.current = true;
    if (user) {
      toast.error(`Åtkomst nekad för ${location.pathname}`);
    } else {
      toast.warning('Du måste logga in för att komma åt denna sida');
    }
  }, [location.pathname, user, toast]);

  // ✅ FÖRBÄTTRAT: Memoized navigation handler
  const handleGoBack = useCallback(() => {
    let destination = '/';
    
    // Rollbaserad navigation
    if (user?.roll === 'kund') {
      destination = '/katalog';
    } else if (user?.roll === 'foretag') {
      destination = '/foretag/panel';
    } else if (user?.roll === 'admin') {
      destination = '/admin/panel';
    }
    
    // Analytics
    if (window.gtag) {
      window.gtag('event', 'unauthorized_redirect', {
        from_page: location.pathname,
        to_page: destination,
        user_role: user?.roll || 'guest'
      });
    }
    
    navigate(destination);
  }, [user?.roll, navigate, location.pathname]);

  // ✅ FÖRBÄTTRAT: Enhanced logout handler med felhantering
  const handleLogout = useCallback(async () => {
    try {
      await logOut();
      toast.success('Du har loggats ut');
      
      // Analytics
      if (window.gtag) {
        window.gtag('event', 'unauthorized_logout', {
          from_page: location.pathname,
          user_role: user?.roll || 'unknown'
        });
      }
      
      navigate('/');
    } catch (error) {
      console.error('Utloggning misslyckades:', error);
      toast.error('Kunde inte logga ut. Försök igen.');
      
      // Error analytics
      if (window.gtag) {
        window.gtag('event', 'logout_error', {
          error_message: error.message,
          from_page: location.pathname
        });
      }
    }
  }, [logOut, navigate, toast, location.pathname, user?.roll]);

  // ✅ FÖRBÄTTRAT: Contact support handler
  const handleContactSupport = useCallback(() => {
    if (window.gtag) {
      window.gtag('event', 'support_contact_request', {
        reason: 'unauthorized_access',
        page: location.pathname,
        user_role: user?.roll || 'anonymous'
      });
    }
    
    // Öppna support (kan anpassas till din support-lösning)
    const subject = encodeURIComponent('Åtkomstproblem - BokaRent');
    const body = encodeURIComponent(`Hej,\n\nJag har problem med åtkomst till sidan: ${location.pathname}\n\nMin användarroll: ${user?.roll || 'Inte inloggad'}\nE-post: ${user?.email || 'Inte tillgänglig'}\n\nBeskrivning av problemet:\n\n`);
    window.open(`mailto:support@bokarent.se?subject=${subject}&body=${body}`);
  }, [location.pathname, user]);

  // ✅ FÖRBÄTTRAT: Retry handler
  const handleRetry = useCallback(() => {
    if (window.gtag) {
      window.gtag('event', 'unauthorized_retry', {
        page: location.pathname,
        user_role: user?.roll || 'anonymous'
      });
    }
    
    // Ladda om sidan för att försöka igen
    window.location.reload();
  }, [location.pathname, user?.roll]);

  // ✅ FÖRBÄTTRAT: Get role info with icons
  const getRoleInfo = useCallback(() => {
    if (!user?.roll) return null;
    
    const roleConfig = {
      kund: {
        icon: User,
        label: 'Kund',
        color: 'bg-blue-100 text-blue-800 border-blue-200'
      },
      foretag: {
        icon: Building2,
        label: 'Företag',
        color: 'bg-green-100 text-green-800 border-green-200'
      },
      admin: {
        icon: Settings,
        label: 'Admin',
        color: 'bg-red-100 text-red-800 border-red-200'
      }
    };
    
    return roleConfig[user.roll] || {
      icon: User,
      label: 'Okänd',
      color: 'bg-gray-100 text-gray-800 border-gray-200'
    };
  }, [user?.roll]);

  const roleInfo = getRoleInfo();

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-gray-100">
      <div className="container mx-auto p-6 flex items-center justify-center min-h-[calc(100vh-80px)]">
        <div className="max-w-lg w-full">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 text-center">
            
            {/* Hero Icon */}
            <div className="w-20 h-20 bg-gradient-to-br from-red-500 to-orange-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
              <Shield className="w-10 h-10 text-white" />
            </div>
            
            {/* Title */}
            <h1 className="text-3xl font-bold bg-gradient-to-r from-red-600 to-orange-600 bg-clip-text text-transparent mb-4">
              Obehörig åtkomst
            </h1>
            
            {/* Description */}
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
              <div className="flex items-center justify-center gap-2 mb-2">
                <AlertTriangle className="w-5 h-5 text-red-600" />
                <span className="font-semibold text-red-800">Åtkomst nekad</span>
              </div>
              {isNotApprovedCompany ? (
                <p className="text-red-700 text-sm leading-relaxed">
                  Ditt företag måste vara godkänt av en administratör innan du kan börja använda kalendern och lägga till tjänster.<br />
                  Kontakta support om du har frågor.
                </p>
              ) : (
                <p className="text-red-700 text-sm leading-relaxed">
                  Du har inte behörighet att se den här sidan. Kontrollera att du är inloggad med rätt konto eller kontakta support om du tror detta är ett fel.
                </p>
              )}
            </div>

            {/* User Info */}
            {user ? (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 mb-6">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <User className="w-5 h-5 text-gray-600" />
                  <span className="text-sm font-medium text-gray-700">Inloggad som:</span>
                </div>
                <p className="font-semibold text-gray-800 mb-3">{user.email}</p>
                {roleInfo && (
                  <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border ${roleInfo.color}`}>
                    <roleInfo.icon className="w-4 h-4" />
                    {roleInfo.label}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6 mb-6">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Lock className="w-5 h-5 text-yellow-600" />
                  <span className="font-semibold text-yellow-800">Inte inloggad</span>
                </div>
                <p className="text-yellow-700 text-sm">
                  Du måste logga in för att komma åt denna sida.
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-3 mb-6">
              {user ? (
                <>
                  <button
                    onClick={handleGoBack}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg transform hover:scale-105"
                    aria-label="Gå tillbaka till din startsida"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Tillbaka till min startsida
                  </button>
                  
                  <button
                    onClick={handleRetry}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg"
                    aria-label="Försök komma åt sidan igen"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Försök igen
                  </button>
                  
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg"
                    aria-label="Logga ut från kontot"
                  >
                    <LogOut className="w-4 h-4" />
                    Logga ut
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => navigate('/login')}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg transform hover:scale-105"
                    aria-label="Gå till inloggningssidan"
                  >
                    <User className="w-4 h-4" />
                    Logga in
                  </button>
                  
                  <button
                    onClick={() => navigate('/')}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-all duration-200 font-semibold shadow-md hover:shadow-lg"
                    aria-label="Gå till startsidan"
                  >
                    <Home className="w-4 h-4" />
                    Tillbaka till startsidan
                  </button>
                </>
              )}
            </div>

            {/* Support Section */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <div className="flex items-center justify-center gap-2 mb-2">
                <HelpCircle className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-medium text-blue-800">Behöver du hjälp?</span>
              </div>
              <p className="text-xs text-blue-700 mb-3 leading-relaxed">
                Om du tror att detta är ett fel eller behöver hjälp med din åtkomst
              </p>
              <button
                onClick={handleContactSupport}
                className="text-blue-600 hover:text-blue-700 font-medium text-sm transition-colors underline"
                aria-label="Kontakta support för hjälp"
              >
                Kontakta support
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
