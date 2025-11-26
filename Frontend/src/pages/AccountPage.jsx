// src/pages/Konto.jsx
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { auth } from '../firebase';
import { useAuth } from '../AuthProvider';
import { useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { doc, getDoc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastProvider';
import { updateDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";




import {
  User,
  Mail,
  Building2,
  LogOut,
  Shield,
  Settings,
  BarChart3,
  Wrench,
  ShoppingCart,
  BookOpen,
  HelpCircle,
  ArrowRight,
  Crown,
  Calendar,
  MessageSquare,
  Phone,
  AlertCircle,
  CheckCircle,
  CreditCard,
  ChevronRight,
  Plus
} from 'lucide-react';

// ===============================================
// 🧮 UTILITY FUNCTIONS
// ===============================================
const getUserTypeInfo = (userRole) => {
  if (userRole === 'foretag') {
    return {
      label: 'Företag',
      icon: Building2,
      color: 'text-blue-800',
      bg: 'bg-blue-100',
      border: 'border-blue-200'
    };
  }
  if (userRole === 'admin') {
    return {
      label: 'Admin',
      icon: Shield,
      color: 'text-red-800',
      bg: 'bg-red-100',
      border: 'border-red-200'
    };
  }
  return {
    label: 'Kund',
    icon: User,
    color: 'text-green-800',
    bg: 'bg-green-100',
    border: 'border-green-200'
  };
};

// ===============================================
// 🔗 QUICK ACTION COMPONENT
// ===============================================
function QuickActionCard({ 
  title, 
  description, 
  icon: Icon, 
  onClick, 
  bgColor = 'bg-white', 
  hoverColor = 'hover:bg-gray-50',
  textColor = 'text-gray-800',
  borderColor = 'border-gray-200'
}) {
  return (
    <button
      onClick={onClick}
      className={`${bgColor} ${hoverColor} border ${borderColor} rounded-xl p-4 text-center transition-all duration-200 transform hover:scale-105 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2`}
      aria-label={`Gå till ${title}`}
    >
      <div className={`w-12 h-12 ${bgColor === 'bg-white' ? 'bg-gray-100' : 'bg-white bg-opacity-50'} rounded-xl flex items-center justify-center mx-auto mb-3`}>
        <Icon className={`w-6 h-6 ${textColor}`} />
      </div>
      <div className={`font-semibold ${textColor} mb-1`}>{title}</div>
      {description && (
        <div className={`text-xs ${textColor} opacity-75`}>{description}</div>
      )}
    </button>
  );
}

// ===============================================
// 💳 PAYMENT METHOD CARD COMPONENT
// ===============================================
function PaymentMethodCard({ type, lastDigits, isDefault, status, onClick }) {
  const getCardIcon = () => {
    switch (type?.toLowerCase()) {
      case 'visa':
        return '💳';
      case 'mastercard':
        return '💳';
      case 'amex':
        return '💳';
      default:
        return '💳';
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'active':
        return { bg: 'bg-green-100', text: 'text-green-800', dot: 'bg-green-500' };
      case 'expired':
        return { bg: 'bg-red-100', text: 'text-red-800', dot: 'bg-red-500' };
      case 'pending':
        return { bg: 'bg-yellow-100', text: 'text-yellow-800', dot: 'bg-yellow-500' };
      default:
        return { bg: 'bg-gray-100', text: 'text-gray-800', dot: 'bg-gray-500' };
    }
  };

  const statusColor = getStatusColor();

  return (
    <button 
      onClick={onClick}
      className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors w-full text-left"
    >
      <div className="flex items-center gap-4">
        <div className="w-12 h-8 bg-gray-100 rounded-lg flex items-center justify-center text-lg">
          {getCardIcon()}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-900">
              {type || 'Betalkort'}
            </span>
            {isDefault && (
              <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full font-medium">
                Standard
              </span>
            )}
          </div>
          <div className="text-sm text-gray-600">
            •••• •••• •••• {lastDigits || '****'}
          </div>
          <div className="flex items-center gap-2 mt-1">
            <div className={`w-2 h-2 rounded-full ${statusColor.dot}`}></div>
            <span className={`text-xs font-medium px-2 py-1 rounded-full ${statusColor.bg} ${statusColor.text}`}>
              {status === 'active' ? 'Aktiv' : status === 'expired' ? 'Utgången' : 'Pending'}
            </span>
          </div>
        </div>
      </div>
      <ChevronRight className="w-5 h-5 text-gray-400" />
    </button>
  );
}

// ===============================================
// 📊 USER STATS COMPONENT
// ===============================================
function UserStats({ user, userProfile }) {
  const accountAge = useMemo(() => {
    if (!user?.metadata?.creationTime) return 'Okänt';
    const created = new Date(user.metadata.creationTime);
    const now = new Date();
    const diffMs = now - created;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Idag';
    if (diffDays === 1) return 'Igår';
    if (diffDays < 30) return `${diffDays} dagar sedan`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} månader sedan`;
    return `${Math.floor(diffDays / 365)} år sedan`;
  }, [user?.metadata?.creationTime]);

  const isVerified = user?.emailVerified;
  const userTypeInfo = getUserTypeInfo(userProfile?.roll);

  return (
    <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-xl p-6 mb-6">
      <div className="flex items-center gap-4 mb-4">
        <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-purple-100 rounded-2xl flex items-center justify-center">
          <User className="w-8 h-8 text-blue-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-800">
            {user?.displayName || 'Användare'}
          </h2>
          <p className="text-gray-600">Välkommen till ditt konto</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-2">
            <Mail className="w-4 h-4 text-blue-600" />
            <span className="text-sm font-medium text-gray-700">E-post</span>
          </div>
          <div className="text-gray-800 font-medium">{user?.email}</div>
          <div className="flex items-center gap-1 mt-1">
            {isVerified ? (
              <>
                <CheckCircle className="w-3 h-3 text-green-600" />
                <span className="text-xs text-green-600">Verifierad</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-3 h-3 text-orange-600" />
                <span className="text-xs text-orange-600">Inte verifierad</span>
              </>
            )}
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-2">
            <userTypeInfo.icon className="w-4 h-4 text-purple-600" />
            <span className="text-sm font-medium text-gray-700">Kontotyp</span>
          </div>
          <div className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${userTypeInfo.bg} ${userTypeInfo.color} ${userTypeInfo.border} border`}>
            <userTypeInfo.icon className="w-3 h-3" />
            {userTypeInfo.label}
          </div>
        </div>

        <div className="bg-white rounded-lg p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="w-4 h-4 text-green-600" />
            <span className="text-sm font-medium text-gray-700">Medlem sedan</span>
          </div>
          <div className="text-gray-800 font-medium">{accountAge}</div>
        </div>
      </div>
    </div>
  );
}

// ===============================================
// 🏠 MAIN COMPONENT
// ===============================================
export default function AccountPage() {
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loadingPaymentMethods, setLoadingPaymentMethods] = useState(true);

  // Hämta betalmetoder från Firestore
  useEffect(() => {
    if (!user?.uid) {
      setLoadingPaymentMethods(false);
      return;
    }

    const fetchPaymentMethods = async () => {
      try {
        // Hämta sparade betalkort från Firestore
        const userPaymentMethodsRef = collection(db, 'paymentMethods');
        const q = query(userPaymentMethodsRef, where('userId', '==', user.uid));
        
        const unsubscribe = onSnapshot(q, (snapshot) => {
          const methods = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
          setPaymentMethods(methods);
          setLoadingPaymentMethods(false);
        }, (error) => {
          console.error('Error fetching payment methods:', error);
          setLoadingPaymentMethods(false);
          showToast('Kunde inte hämta betalmetoder', 'error');
        });

        return unsubscribe;
      } catch (error) {
        console.error('Error setting up payment methods listener:', error);
        setLoadingPaymentMethods(false);
        showToast('Fel vid hämtning av betalmetoder', 'error');
      }
    };

    const unsubscribe = fetchPaymentMethods();
    return () => {
      if (unsubscribe && typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, [user?.uid, showToast]);

const handleLogout = useCallback(async () => {
  if (loading) return;
  setLoading(true);

  try {
    let uidToUpdate = user?.uid;

    // 🧠 Dacă user este NULL (uneori se întâmplă) → îl luăm valid DIN AUTH STATE
    if (!uidToUpdate) {
      await new Promise((resolve) => {
        const unsub = onAuthStateChanged(auth, (usr) => {
          if (usr) uidToUpdate = usr.uid;
          unsub(); // IMPORTANT: oprim listenerul!
          resolve();
        });
      });
    }

    console.log("UID pentru updateDoc:", uidToUpdate);

    // ⚠️ DACA după tot NU AVEM UID → NU FACEM LOGOUT!
    if (!uidToUpdate) {
      showToast("Eroare la resetarea termenilor (UID lipsă).", "error");
      setLoading(false);
      return;
    }

    // 🔥 RESETEAZĂ TERMENII ÎNAINTE de signOut
    await updateDoc(doc(db, "users", uidToUpdate), {
      termsAccepted: false
    });
    console.log("✔ termsAccepted resetați!");

    // 🧹 Ștergem orice localStorage
    localStorage.removeItem("lastUid");

    // 🔐 ACUM DECONECTĂM USERUL!
    await signOut(auth);

    showToast("Du har loggats ut", "success");
    navigate("/");

  } catch (err) {
    console.error("Logout error:", err);
    showToast("Fel vid utloggning.", "error");
  } finally {
    setLoading(false);
  }
}, [loading, user, navigate, showToast]);




  // Navigation handlers
  const navigateTo = useCallback((path) => {
    navigate(path);
  }, [navigate]);

  // Redirect om ej inloggad
  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-gray-100">
        <div className="container mx-auto p-6 flex items-center justify-center min-h-[calc(100vh-80px)]">
          <div className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Shield className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">
              Åtkomst nekad
            </h2>
            <p className="text-red-600 mb-6">
              Du måste vara inloggad för att komma åt ditt konto
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => navigate('/login')}
                className="px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors font-semibold transform hover:scale-105"
              >
                Logga in
              </button>
              <button
                onClick={() => navigate('/')}
                className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-semibold"
              >
                Hem
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <div className="container mx-auto p-4 md:p-6">
        <div className="max-w-4xl mx-auto">
          
          {/* User Stats */}
          <UserStats user={user} userProfile={userProfile} />

          {/* Företagsverktyg */}
          {userProfile?.roll === 'foretag' && (
            <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 mb-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-800">Företagsverktyg</h3>
                  <p className="text-gray-600">Hantera ditt företag och tjänster</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <QuickActionCard
                  title="Dashboard"
                  description="Översikt & bokningar"
                  icon={BarChart3}
                  onClick={() => navigateTo('/foretag-dashboard')}
                  bgColor="bg-blue-50"
                  hoverColor="hover:bg-blue-100"
                  textColor="text-blue-800"
                  borderColor="border-blue-200"
                />
                <QuickActionCard
                  title="Tjänster"
                  description="Hantera erbjudanden"
                  icon={Wrench}
                  onClick={() => navigateTo('/foretag/tjanster')}
                  bgColor="bg-green-50"
                  hoverColor="hover:bg-green-100"
                  textColor="text-green-800"
                  borderColor="border-green-200"
                />
                <QuickActionCard
                  title="Kalender"
                  description="Tidsbokningar"
                  icon={Calendar}
                  onClick={() => navigateTo('/foretag/kalender')}
                  bgColor="bg-purple-50"
                  hoverColor="hover:bg-purple-100"
                  textColor="text-purple-800"
                  borderColor="border-purple-200"
                />
                <QuickActionCard
                  title="Recensioner"
                  description="Kundfeedback"
                  icon={MessageSquare}
                  onClick={() => navigateTo('/foretag/recensioner')}
                  bgColor="bg-orange-50"
                  hoverColor="hover:bg-orange-100"
                  textColor="text-orange-800"
                  borderColor="border-orange-200"
                />
              </div>
            </div>
          )}

          {/* Snabblänkar */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 mb-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                <Crown className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-800">Snabblänkar</h3>
                <p className="text-gray-600">Kom snabbt åt populära funktioner</p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <QuickActionCard
                title="Katalog"
                description="Bläddra i tjänster"
                icon={BookOpen}
                onClick={() => navigateTo('/katalog')}
                bgColor="bg-indigo-50"
                hoverColor="hover:bg-indigo-100"
                textColor="text-indigo-800"
                borderColor="border-indigo-200"
              />
              <QuickActionCard
                title="Kundvagn"
                description="Dina val"
                icon={ShoppingCart}
                onClick={() => navigateTo('/kundvagn')}
                bgColor="bg-emerald-50"
                hoverColor="hover:bg-emerald-100"
                textColor="text-emerald-800"
                borderColor="border-emerald-200"
              />
              <QuickActionCard
                title="Inställningar"
                description="Kontoinställningar"
                icon={Settings}
                onClick={() => navigateTo('/installningar')}
                bgColor="bg-gray-50"
                hoverColor="hover:bg-gray-100"
                textColor="text-gray-800"
                borderColor="border-gray-200"
              />
              <QuickActionCard
                title="Support"
                description="Få hjälp"
                icon={HelpCircle}
                onClick={() => navigateTo('/kontakt')}
                bgColor="bg-teal-50"
                hoverColor="hover:bg-teal-100"
                textColor="text-teal-800"
                borderColor="border-teal-200"
              />
            </div>
          </div>

          {/* Mina betalmetoder */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 mb-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                  <CreditCard className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-800">Mina betalmetoder</h3>
                  <p className="text-gray-600">Hantera dina sparade betalkort</p>
                </div>
              </div>
              <button
                onClick={() => navigateTo('/betalmetoder/lagg-till')}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                <Plus className="w-4 h-4" />
                Lägg till kort
              </button>
            </div>
            
            <div className="space-y-3">
              {loadingPaymentMethods ? (
                <div className="text-center py-8">
                  <LoadingSpinner size="medium" />
                  <p className="text-gray-600 mt-4">Hämtar dina betalmetoder...</p>
                </div>
              ) : paymentMethods.length > 0 ? (
                paymentMethods.map((method) => (
                  <PaymentMethodCard
                    key={method.id}
                    type={method.brand || method.type}
                    lastDigits={method.last4 || method.lastDigits}
                    isDefault={method.isDefault}
                    status={method.status}
                    onClick={() => navigateTo(`/betalmetoder/${method.id}`)}
                  />
                ))
              ) : (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <CreditCard className="w-8 h-8 text-gray-400" />
                  </div>
                  <h4 className="font-medium text-gray-800 mb-2">Inga betalmetoder</h4>
                  <p className="text-gray-600 mb-4">Lägg till ett betalkort för säkrare och snabbare betalning</p>
                  <button
                    onClick={() => navigateTo('/betalmetoder/lagg-till')}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                  >
                    <Plus className="w-4 h-4" />
                    Lägg till ditt första kort
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Kontoinställningar */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 mb-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
                <Settings className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-800">Kontoinställningar</h3>
                <p className="text-gray-600">Hantera ditt konto och säkerhet</p>
              </div>
            </div>

            <div className="border-t pt-6">
              <button
                onClick={handleLogout}
                disabled={loading}
                className="w-full bg-red-600 hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white py-4 px-6 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center transform hover:scale-105 disabled:hover:scale-100 shadow-lg hover:shadow-xl disabled:shadow-none"
                aria-label="Logga ut från kontot"
              >
                {loading ? (
                  <>
                    <LoadingSpinner size="small" />
                    <span className="ml-2">Loggar ut...</span>
                  </>
                ) : (
                  <>
                    <LogOut className="w-5 h-5 mr-2" />
                    Logga ut
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Hjälp & Support */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <HelpCircle className="w-6 h-6 text-blue-600" />
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-blue-800 mb-2">Behöver du hjälp?</h4>
                <p className="text-blue-700 mb-4">
                  Kontakta oss om du har frågor eller behöver support. Vi hjälper dig gärna!
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => navigateTo('/kontakt')}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                  >
                    <Phone className="w-4 h-4" />
                    Kontakta support
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => navigateTo('/faq')}
                    className="flex items-center gap-2 px-4 py-2 bg-white text-blue-600 border border-blue-300 rounded-lg hover:bg-blue-50 transition-colors font-medium"
                  >
                    <BookOpen className="w-4 h-4" />
                    Vanliga frågor
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
