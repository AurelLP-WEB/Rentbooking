// src/pages/ConfirmBookingPage.jsx
import React, { useState, useMemo } from 'react';
import { useKundvagn } from '../context/KundvagnContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { 
  ArrowLeft, 
  Calendar, 
  Clock, 
  MapPin, 
  Building2, 
  CreditCard, 
  User,
  Mail,
  Phone,
  CheckCircle,
  AlertCircle,
  Package
} from 'lucide-react';

export default function ConfirmBookingPage() {
  const { items: cartItems = [] } = useKundvagn();
  const { user, userProfile, isGuest, disableGuestMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [isConfirming, setIsConfirming] = useState(false);

  // Kontrollera gästläge - kräv inloggning för bokning
  React.useEffect(() => {
    if (isGuest) {
      toast.warning('Du måste logga in eller registrera dig för att slutföra bokningen');
      // Spara nuvarande plats så vi kan återvända efter inloggning
      sessionStorage.setItem('confirm_return_url', window.location.pathname);
      sessionStorage.setItem('confirm_state', JSON.stringify(location.state));
      disableGuestMode();
      navigate('/login', { 
        state: { 
          from: '/bekrafta-bokning',
          returnUrl: window.location.pathname,
          message: 'Logga in för att slutföra din bokning'
        }
      });
    }
  }, [isGuest, navigate, toast, disableGuestMode, location.state]);

  // Hantera både kundvagn och direktbokning
  const bookingData = location.state?.bookingData;
  const isDirectBooking = !!bookingData;
  
  // Skapa items array beroende på typ av bokning
  const items = useMemo(() => {
    if (isDirectBooking && bookingData) {
      // Debug: visa vad som skickas med
      console.log('🔍 BookingData från bokningsprocessen:', bookingData);
      
      // Skapa item från direktbokning med komplett data för betalning
      return [{
        id: bookingData.serviceId,
        titel: bookingData.serviceName,
        foretagsNamn: bookingData.foretagsNamn,
        foretagsID: bookingData.foretagsID,
        pris: bookingData.pris,
        finalPrice: bookingData.pris,
        selectedDate: bookingData.selectedDate || bookingData.date,
        selectedTime: bookingData.selectedTime || bookingData.time,
        valdTid: {
          datum: bookingData.selectedDate || bookingData.date,
          tid: bookingData.selectedTime || bookingData.time
        },
        cartId: `direct-${bookingData.serviceId}-${Date.now()}`,
        quantity: 1
      }];
    }
    return cartItems;
  }, [isDirectBooking, bookingData, cartItems]);

  // Beräkna totalt pris
  const total = useMemo(() => 
    items.reduce((sum, item) => sum + (item.pris || 0), 0), 
    [items]
  );

  const formatPrice = (price) => {
    return new Intl.NumberFormat('sv-SE', {
      style: 'currency',
      currency: 'SEK'
    }).format(price || 0);
  };

  // Hjälpfunktioner för att hantera olika datum/tid-format
  const getSelectedDate = (item) => {
    return item.selectedDate || item.valdTid?.datum || null;
  };

  const getSelectedTime = (item) => {
    return item.selectedTime || item.valdTid?.tid || null;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'Datum ej valt';
    try {
      return new Date(dateStr).toLocaleDateString('sv-SE', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return 'Ogiltigt datum';
    }
  };

  const formatTime = (timeStr) => {
    if (!timeStr) return 'Tid ej vald';
    return timeStr;
  };

  const handleConfirmAndPay = () => {
    if (items.length === 0) {
      toast.error(isDirectBooking ? 'Ingen tjänst vald' : 'Kundvagnen är tom');
      return;
    }

    // Kontrollera att alla tjänster har datum och tid
    const incompleteItems = items.filter(item => !getSelectedDate(item) || !getSelectedTime(item));
    if (incompleteItems.length > 0) {
      toast.error('Alla tjänster måste ha datum och tid');
      return;
    }

    setIsConfirming(true);
    
    // Navigera till betalningssidan med rätt data
    if (isDirectBooking) {
      navigate('/checkout', {
        state: {
          items: items,
          isDirectBooking: true,
          bookingData: bookingData
        }
      });
    } else {
      navigate('/checkout');
    }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Kundvagnen är tom
          </h2>
          <p className="text-gray-600 mb-6">
            Lägg till tjänster för att kunna göra en bokning
          </p>
          <button
            onClick={() => navigate('/katalog')}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Bläddra tjänster
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header med progress bar */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (isDirectBooking) {
                    // För direktbokning, gå tillbaka till bokningsprocessen (Steg 1)
                    const foretagsNamn = bookingData?.foretagsNamn;
                    const serviceId = bookingData?.serviceId;
                    if (foretagsNamn && serviceId) {
                      navigate(`/boka/${serviceId}`, {
                        state: { 
                          foretagsNamn: foretagsNamn,
                          service: bookingData
                        }
                      });
                    } else {
                      navigate('/katalog');
                    }
                  } else {
                    navigate('/katalog'); // Tillbaka till katalogen/bokningsprocessen
                  }
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">
                  {isDirectBooking ? 'Bekräfta bokning' : 'Bekräfta kundvagn'}
                </h1>
                <p className="text-sm text-gray-600">
                  Kontrollera dina uppgifter innan betalning
                </p>
              </div>
            </div>
          </div>
          
          {/* Progress bar */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-medium text-gray-700">Bokningsprocess</h2>
              <span className="text-sm text-gray-500">Steg 2 av 3</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div className="bg-blue-600 h-2 rounded-full w-2/3"></div>
            </div>
            <div className="flex justify-between mt-2">
              <span className="text-xs text-gray-500">Välj tid</span>
              <span className="text-xs text-blue-600 font-medium">Bekräftelse</span>
              <span className="text-xs text-gray-500">Betalning</span>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          
          {/* Bekräfta bokning */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-3 mb-4">
              <CheckCircle className="w-6 h-6 text-green-600" />
              <h2 className="text-xl font-semibold text-gray-900">Bekräfta bokning</h2>
            </div>
            <p className="text-gray-600 mb-6">
              Granska din beställning innan du går vidare till betalning
            </p>
            
            {/* Bokningsinformation */}
            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <div className="flex items-center gap-3 mb-3">
                <User className="w-5 h-5 text-gray-600" />
                <h3 className="font-medium text-gray-900">Bokningsinformation</h3>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Namn:</span>
                  <span className="text-gray-900">
                    {userProfile?.namn || user?.displayName || 'Ej angivet'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">E-post:</span>
                  <span className="text-gray-900">{user?.email || 'Ej angivet'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Boknings-ID:</span>
                  <span className="text-blue-600 font-mono">
                    BR-{Date.now()}-{Math.random().toString(36).substr(2, 4)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Datum:</span>
                  <span className="text-gray-900">
                    {new Date().toLocaleDateString('sv-SE', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Din beställning */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-3 mb-4">
              <Package className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-semibold text-gray-900">Din beställning</h2>
              <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-xs font-medium">
                {items.length} tjänst{items.length !== 1 ? 'er' : ''}
              </span>
            </div>
            
            <div className="space-y-4">
              {items.map((item, index) => (
                <div key={item.cartId || index} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <Building2 className="w-4 h-4 text-gray-400" />
                        <span className="font-medium text-gray-900">{item.foretagsNamn}</span>
                      </div>
                      <h3 className="font-medium text-gray-900 mb-2">{item.titel}</h3>
                      
                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          <span>{formatDate(getSelectedDate(item))}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4" />
                          <span>{formatTime(getSelectedTime(item))}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-semibold text-gray-900">
                        {formatPrice(item.pris)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Avbokningsvillkor */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-3 mb-4">
              <Calendar className="w-5 h-5 text-blue-600" />
              <h2 className="text-lg font-semibold text-gray-900">Avbokningsvillkor</h2>
            </div>
            <p className="text-gray-600 mb-4">
              Information om avbokning och återbetalning
            </p>
            <div className="text-sm text-gray-600 space-y-2">
              <p>• Gratis avbokning upp till 24 timmar före bokad tid</p>
              <p>• 50% återbetalning vid avbokning 2-24 timmar före</p>
              <p>• Ingen återbetalning vid avbokning mindre än 2 timmar före</p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-4">
            <button
              onClick={handleConfirmAndPay}
              disabled={isConfirming || items.some(item => !getSelectedDate(item) || !getSelectedTime(item))}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white py-3 px-4 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2"
            >
              {isConfirming ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Bekräftar...
                </>
              ) : (
                <>
                  <CreditCard className="w-5 h-5" />
                  Gå till betalning
                </>
              )}
            </button>
          </div>

          {/* Säker betalning */}
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 text-green-600">
              <CheckCircle className="w-4 h-4" />
              <span className="text-sm font-medium">Säker betalning</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
