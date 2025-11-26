// src/pages/ThankYou.jsx
import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import Header from '../components/Header';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastProvider';
import {
  CheckCircle,
  Calendar,
  Clock,
  Building2,
  CreditCard,
  Download,
  Eye,
  Search,
  User,
  Mail,
  Phone,
  Star,
  Shield,
  AlertCircle,
  XCircle,
  Package,
  ArrowRight,
  Home,
  RefreshCw,
  MessageSquare
} from 'lucide-react';

// ===============================================
// 🧮 UTILITY FUNCTIONS
// ===============================================
const formatCurrency = (amount) => {
  if (!amount || amount === 0) return 'Gratis';
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};

const formatDateTime = (datum, tid) => {
  if (!datum) return 'Okänt datum';
  
  const date = new Date(datum);
  const dateOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  };
  
  const formattedDate = date.toLocaleDateString('sv-SE', dateOptions);
  return tid ? `${formattedDate} kl ${tid}` : formattedDate;
};

// ===============================================
// 🎯 SUCCESS HERO COMPONENT
// ===============================================
function SuccessHero({ booking, emailSent }) {
  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 mb-6 text-center">
                    <div className="icon-badge-green">
        <CheckCircle className="w-10 h-10 text-white" />
      </div>
      
              <h1 className="text-4xl font-bold text-gradient-green mb-4">
        Tack för din bokning!
      </h1>
      
      <p className="text-xl text-gray-600 mb-6 leading-relaxed">
        Din betalning har genomförts och bokningen är bekräftad
      </p>
      
      <div className="bg-green-50 border border-green-200 rounded-xl p-6">
        <div className="flex items-center justify-center gap-2 mb-3">
          <Package className="w-5 h-5 text-green-600" />
          <span className="font-semibold text-green-800">
            Bokningsnummer: #{booking.bookingId || booking.id.slice(-6)}
          </span>
        </div>
        
        {emailSent && (
          <div className="flex items-center justify-center gap-2 text-green-700">
            <Mail className="w-4 h-4" />
            <span className="text-sm">En bekräftelse har skickats till din e-post</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ===============================================
// 📋 BOOKING DETAILS COMPONENT
// ===============================================
function BookingDetails({ booking }) {
  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 mb-6">
      <div className="flex items-center gap-3 mb-6">
        <Calendar className="w-6 h-6 text-blue-600" />
        <h2 className="text-2xl font-bold text-gray-800">Bokningsdetaljer</h2>
      </div>
      
      <div className="space-y-6">
        {booking.items && booking.items.map((item, idx) => (
          <div key={idx} className="border border-gray-200 rounded-xl p-6 bg-gradient-to-br from-white to-gray-50">
            <div className="flex justify-between items-start mb-4">
              <div className="flex-1">
                <h3 className="text-xl font-bold text-gray-800 mb-2">{item.titel}</h3>
                <div className="flex items-center gap-2 text-blue-600 mb-2">
                  <Building2 className="w-4 h-4" />
                  <span className="font-medium">{item.foretagsNamn}</span>
                </div>
                {item.valdTid && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <Clock className="w-4 h-4" />
                    <span className="text-sm">
                      {formatDateTime(item.valdTid.datum, item.valdTid.tid)}
                    </span>
                  </div>
                )}
              </div>
              <div className="text-right">
                <span className="text-2xl font-bold text-green-600">
                  {formatCurrency(item.pris || 0)}
                </span>
              </div>
            </div>
          </div>
        ))}

        {booking.total && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-600" />
                <span className="text-xl font-semibold text-blue-800">Totalt belopp:</span>
              </div>
              <span className="text-3xl font-bold text-blue-600">
                {formatCurrency(booking.total)}
              </span>
            </div>
          </div>
        )}

        {/* Kommentar Information */}
        {booking.kommentar && booking.kommentar.trim() && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
            <div className="flex items-start gap-3">
              <MessageSquare className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h3 className="font-semibold text-blue-800 mb-2">Ditt meddelande till företaget:</h3>
                <p className="text-blue-700 whitespace-pre-wrap">{booking.kommentar}</p>
              </div>
            </div>
          </div>
        )}

        {/* Status Information */}
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <span className="text-gray-700">
                <strong>Status:</strong> {booking.betalningsstatus || 'Betald'}
              </span>
            </div>
            {booking.createdAt && (
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span className="text-gray-700">
                  <strong>Bokad:</strong> {new Date(booking.createdAt.seconds * 1000).toLocaleDateString('sv-SE')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ===============================================
// 📝 NEXT STEPS COMPONENT
// ===============================================
function NextSteps() {
  const steps = [
    {
      icon: Mail,
      title: 'Bekräftelse via e-post',
      description: 'Du får en detaljerad bekräftelse inom kort',
      color: 'text-blue-600'
    },
    {
      icon: Phone,
      title: 'Företaget kontaktar dig',
      description: 'För att bekräfta detaljer och tider',
      color: 'text-green-600'
    },
    {
      icon: Star,
      title: 'Lämna recension',
      description: 'Efter tjänsten kan du hjälpa andra kunder',
      color: 'text-yellow-600'
    }
  ];

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 mb-6">
      <div className="flex items-center gap-3 mb-6">
        <ArrowRight className="w-6 h-6 text-purple-600" />
        <h2 className="text-2xl font-bold text-gray-800">Nästa steg</h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {steps.map((step, idx) => {
          const IconComponent = step.icon;
          return (
            <div key={idx} className="text-center p-4 bg-gray-50 rounded-xl border border-gray-200">
              <div className={`w-12 h-12 ${step.color.replace('text-', 'bg-').replace('-600', '-100')} rounded-xl flex items-center justify-center mx-auto mb-3`}>
                <IconComponent className={`w-6 h-6 ${step.color}`} />
              </div>
              <h3 className="font-semibold text-gray-800 mb-2">{step.title}</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{step.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===============================================
// 🎬 ACTION BUTTONS COMPONENT
// ===============================================
function ActionButtons({ booking, icsUrl, navigate }) {
  const actions = [
    {
      icon: Download,
      label: 'Lägg till i kalender',
      color: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700',
      action: () => {
        if (icsUrl) {
          const link = document.createElement('a');
          link.href = icsUrl;
          link.download = `bokning-${booking.id}.ics`;
          link.click();
        }
      },
      show: !!icsUrl
    },
    {
      icon: Eye,
      label: 'Mina bokningar',
      color: 'bg-purple-50 border-purple-200 hover:bg-purple-100 text-purple-700',
      action: () => navigate('/mina-bokningar'),
      show: true
    },
    {
      icon: Search,
      label: 'Boka fler tjänster',
      color: 'bg-green-50 border-green-200 hover:bg-green-100 text-green-700',
      action: () => navigate('/katalog'),
      show: true
    },
    {
      icon: User,
      label: 'Mitt konto',
      color: 'bg-gray-50 border-gray-200 hover:bg-gray-100 text-gray-700',
      action: () => navigate('/konto'),
      show: true
    }
  ];

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6">
      <div className="flex items-center gap-3 mb-6">
        <Package className="w-6 h-6 text-indigo-600" />
        <h2 className="text-2xl font-bold text-gray-800">Vad vill du göra nu?</h2>
      </div>
      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {actions.filter(action => action.show).map((action, idx) => {
          const IconComponent = action.icon;
          return (
            <button
              key={idx}
              onClick={action.action}
              className={`flex flex-col items-center p-6 border rounded-xl transition-all duration-200 transform hover:scale-105 ${action.color}`}
            >
              <IconComponent className="w-8 h-8 mb-3" />
              <span className="text-sm font-medium text-center leading-tight">{action.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ===============================================
// 🏠 MAIN COMPONENT
// ===============================================
export default function ThankYouPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [emailSent, setEmailSent] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const params = new URLSearchParams(location.search);
  const bookingId = params.get('booking_id') || params.get('bookingId');

  // ✅ FIXAT: Enhanced authorization check
  useEffect(() => {
    if (!user || user.roll !== 'kund') {
      toast.error('Du måste vara inloggad som kund'); // ✅ FIXAT
      navigate('/login');
      return;
    }
    
    // Analytics
    if (window.gtag) {
      window.gtag('event', 'booking_confirmation_view', {
        user_email: user.email,
        booking_id: bookingId,
        page_location: window.location.href
      });
    }
  }, [user, navigate, toast, bookingId]);

  // ✅ FIXAT: Enhanced data fetching with retry logic
  useEffect(() => {
    if (!bookingId) {
      setError('Ingen boknings-id angiven');
      setLoading(false);
      return;
    }

    const maxRetries = 3;
    
    const fetchBooking = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const docRef = doc(db, 'bookings', bookingId);
        const snap = await getDoc(docRef);

        if (!snap.exists()) {
          setError('Bokning hittades inte');
          return;
        }

        const data = snap.data();
        
        // Kontrollera behörighet
        if (data.userEmail !== user.email) {
          setError('Du har inte behörighet att se denna bokning');
          return;
        }

        setBooking({ id: bookingId, ...data });

        // Uppdatera betalningsstatus
        if (data.betalningsstatus !== 'Betald') {
          await updateDoc(docRef, { 
            betalningsstatus: 'Betald',
            updatedAt: new Date()
          });
          toast.success('Betalning bekräftad!'); // ✅ FIXAT
        }

        // Email-hantering
        if (!data.kvittoSkickat) {
          try {
            await updateDoc(docRef, { kvittoSkickat: true });
            setEmailSent(true);
            toast.success('Bekräftelse skickad till din e-post'); // ✅ FIXAT
            
            // Analytics
            if (window.gtag) {
              window.gtag('event', 'booking_confirmation_email_sent', {
                booking_id: bookingId,
                user_email: user.email
              });
            }
          } catch (emailErr) {
            console.error('Email kunde inte skickas:', emailErr);
            toast.warning('Bokning genomförd men email kunde inte skickas'); // ✅ FIXAT
          }
        }

        setRetryCount(0);
      } catch (err) {
        console.error('Fel vid hämtning av bokning:', err);
        
        if (retryCount < maxRetries) {
          const newRetryCount = retryCount + 1;
          setRetryCount(newRetryCount);
          toast.warning(`Anslutningsfel. Försöker igen... (${newRetryCount}/${maxRetries})`); // ✅ FIXAT
          
          setTimeout(() => {
            fetchBooking();
          }, 2000 * newRetryCount);
        } else {
          setError('Kunde inte hämta bokningsinformation');
          toast.error('Något gick fel vid hämtning av bokning'); // ✅ FIXAT
        }
      } finally {
        setLoading(false);
      }
    };

    fetchBooking();
  }, [bookingId, user, toast, retryCount]); // ✅ FIXAT: Uppdaterad dependency

  // ✅ FIXAT: Memoized ICS file generation
  const icsUrl = useMemo(() => {
    if (!booking || !booking.items || booking.items.length === 0) return null;

    const firstItem = booking.items[0];
    if (!firstItem.valdTid) return null;

    const startDate = new Date(`${firstItem.valdTid.datum}T${firstItem.valdTid.tid}`);
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000); // +1 timme

    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//BokaRent//Booking//EN
BEGIN:VEVENT
UID:${booking.id}@bokarent.se
DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z
DTSTART:${startDate.toISOString().replace(/[-:]/g, '').split('.')[0]}Z
DTEND:${endDate.toISOString().replace(/[-:]/g, '').split('.')[0]}Z
SUMMARY:${firstItem.titel} - ${firstItem.foretagsNamn}
DESCRIPTION:Bokning #${booking.bookingId || booking.id.slice(-6)}\\nTjänst: ${firstItem.titel}\\nFöretag: ${firstItem.foretagsNamn}
LOCATION:${firstItem.foretagsNamn}
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR`;

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    return URL.createObjectURL(blob);
  }, [booking]);

  // ✅ FIXAT: Enhanced retry handler
  const handleRetry = useCallback(() => {
    if (window.gtag) {
      window.gtag('event', 'booking_confirmation_retry', {
        booking_id: bookingId,
        retry_count: retryCount + 1
      });
    }
    setRetryCount(prev => prev + 1);
    setError(null);
  }, [bookingId, retryCount]);

  // Authorization check render
  if (!user || user.roll !== 'kund') {
    return (
      <div className="page-container-red">
        <Header />
        <div className="container mx-auto p-6 center-container min-h-[calc(100vh-80px)]">
          <div className="bg-white rounded-2xl p-8 shadow-xl text-center max-w-md">
            <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Shield className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">Obehörig åtkomst</h2>
            <p className="text-red-600 mb-6">Du måste vara inloggad som kund</p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => navigate('/login')}
                className="px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors font-semibold"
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

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
        <Header />
        <div className="container mx-auto p-6 flex items-center justify-center min-h-[calc(100vh-80px)]">
          <div className="bg-white rounded-2xl p-8 shadow-xl text-center">
            <LoadingSpinner size="large" />
            <p className="mt-4 text-gray-600 font-medium">Laddar bokningsinformation...</p>
            <p className="text-sm text-gray-500">Bekräftar din betalning</p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="page-container-red">
        <Header />
        <div className="container mx-auto p-6">
          <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-xl p-8 text-center">
            <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <XCircle className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">Ett fel uppstod</h2>
            <p className="text-red-600 mb-6">{error}</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              {retryCount < 3 && (
                <button
                  onClick={handleRetry}
                  className="flex items-center justify-center gap-2 px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors font-semibold"
                >
                  <RefreshCw className="w-4 h-4" />
                  Försök igen
                </button>
              )}
              <button
                onClick={() => navigate('/mina-bokningar')}
                className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold"
              >
                Mina bokningar
              </button>
              <button
                onClick={() => navigate('/katalog')}
                className="px-6 py-3 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-colors font-semibold"
              >
                Tillbaka till katalog
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // No booking found
  if (!booking) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-gray-100">
        <Header />
        <div className="container mx-auto p-6 flex items-center justify-center min-h-[calc(100vh-80px)]">
          <div className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md">
            <div className="w-16 h-16 bg-yellow-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <AlertCircle className="w-8 h-8 text-yellow-600" />
            </div>
            <h2 className="text-2xl font-bold text-yellow-800 mb-2">Bokning hittades inte</h2>
            <p className="text-yellow-600 mb-6">Kontrollera att länken är korrekt</p>
            <button
              onClick={() => navigate('/')}
              className="flex items-center justify-center gap-2 px-6 py-3 bg-yellow-600 text-white rounded-xl hover:bg-yellow-700 transition-colors font-semibold mx-auto"
            >
              <Home className="w-4 h-4" />
              Gå till startsidan
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-gray-100">
      <Header />
      <div className="container mx-auto p-6">
        <div className="max-w-4xl mx-auto">
          <SuccessHero booking={booking} emailSent={emailSent} />
          <BookingDetails booking={booking} />
          <NextSteps />
          <ActionButtons booking={booking} icsUrl={icsUrl} navigate={navigate} />
        </div>
      </div>
    </div>
  );
}
