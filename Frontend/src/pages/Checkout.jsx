import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useKundvagn } from '../context/KundvagnContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import Betalning from './Betalning';
import { skickaBokningsmail } from '../utils/emailService';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastProvider';
import { PaymentErrorBoundary } from '../components/ErrorBoundaries';
import { 
  ArrowLeft, 
  ShoppingCart, 
  Calendar, 
  Clock, 
  Building, 
  CreditCard, 
  Smartphone, 
  Store,
  MessageCircle,
  CheckCircle,
  AlertCircle,
  Lock,
  Shield
} from 'lucide-react';
import PropTypes from 'prop-types';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

// ===============================================
// 🧮 HELPER FUNCTIONS
// ===============================================
const formatPrice = (price) => {
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(price);
};

const formatDate = (dateString) => {
  if (!dateString) return 'Ej valt';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('sv-SE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  } catch {
    return dateString;
  }
};

const formatTime = (timeString) => {
  if (!timeString) return 'Ej valt';
  return timeString.slice(0, 5); // HH:MM format
};

const generateBookingId = () => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 6).toUpperCase();
  return `BR-${timestamp}-${random}`;
};

// ===============================================
// 📋 ORDER ITEM COMPONENT
// ===============================================
function OrderItem({ item, className = '', isDirectBooking = false }) {
  const hasValidTime = isDirectBooking 
    ? (item.selectedDate && item.selectedTime)
    : (item.valdTid?.datum && item.valdTid?.tid);
  const discountedPrice = item.rabatt ? item.pris * (1 - item.rabatt / 100) : item.pris;
  const quantity = item.quantity || 1;
  const totalPrice = discountedPrice * quantity;

  return (
    <div className={`p-4 bg-white rounded-xl border border-gray-200 hover:shadow-md transition-shadow ${className}`}>
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1 pr-4">
          <h3 className="font-semibold text-gray-900 line-clamp-2">
            {item.titel}
          </h3>
          
          {item.foretagsNamn && (
            <div className="flex items-center text-sm text-blue-600 mt-1">
              <Building className="w-3 h-3 mr-1" />
              {item.foretagsNamn}
            </div>
          )}
        </div>
        
        <div className="text-right">
          {item.rabatt ? (
            <div className="space-y-1">
              <div className="text-lg font-bold text-green-600">
                {formatPrice(totalPrice)}
              </div>
              <div className="text-sm text-gray-500 line-through">
                {formatPrice(item.pris * quantity)}
              </div>
              <div className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded-full">
                -{item.rabatt}%
              </div>
            </div>
          ) : (
            <div className="text-lg font-bold text-gray-900">
              {formatPrice(totalPrice)}
            </div>
          )}
          
          {quantity > 1 && (
            <div className="text-sm text-gray-600 mt-1">
              {quantity} st × {formatPrice(discountedPrice)}
            </div>
          )}
        </div>
      </div>

      {/* Time and date */}
      <div className={`flex flex-wrap gap-3 text-sm p-3 rounded-lg ${
        hasValidTime ? 'bg-green-50 border border-green-200' : 'bg-orange-50 border border-orange-200'
      }`}>
        <div className="flex items-center">
          <Calendar className={`w-4 h-4 mr-1 ${hasValidTime ? 'text-green-600' : 'text-orange-600'}`} />
          <span className={hasValidTime ? 'text-green-700 font-medium' : 'text-orange-700'}>
            {isDirectBooking ? formatDate(item.selectedDate) : formatDate(item.valdTid?.datum)}
          </span>
        </div>
        
        <div className="flex items-center">
          <Clock className={`w-4 h-4 mr-1 ${hasValidTime ? 'text-green-600' : 'text-orange-600'}`} />
          <span className={hasValidTime ? 'text-green-700 font-medium' : 'text-orange-700'}>
            {isDirectBooking ? formatTime(item.selectedTime) : formatTime(item.valdTid?.tid)}
          </span>
        </div>
        
        {!hasValidTime && (
          <div className="flex items-center text-orange-700">
            <AlertCircle className="w-4 h-4 mr-1" />
            <span className="text-sm">Tid saknas</span>
          </div>
        )}
      </div>

      {/* Sub-services */}
      {item.undertjanster && item.undertjanster.length > 0 && (
        <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="text-sm font-medium text-blue-800 mb-2">
            Inkluderade tjänster:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {item.undertjanster.slice(0, 4).map((service, index) => (
              <div key={index} className="flex items-center text-sm text-blue-700">
                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-2 flex-shrink-0" />
                <span className="truncate">{service}</span>
              </div>
            ))}
          </div>
          {item.undertjanster.length > 4 && (
            <div className="text-xs text-blue-600 mt-1 font-medium">
              +{item.undertjanster.length - 4} fler tjänster
            </div>
          )}
        </div>
      )}
    </div>
  );
}

OrderItem.propTypes = {
  item: PropTypes.shape({
    titel: PropTypes.string.isRequired,
    pris: PropTypes.number.isRequired,
    quantity: PropTypes.number,
    foretagsNamn: PropTypes.string,
    valdTid: PropTypes.shape({
      datum: PropTypes.string,
      tid: PropTypes.string
    }),
    selectedDate: PropTypes.string,
    selectedTime: PropTypes.string,
    undertjanster: PropTypes.arrayOf(PropTypes.string),
    rabatt: PropTypes.number
  }).isRequired,
  className: PropTypes.string,
  isDirectBooking: PropTypes.bool
};

// ===============================================
// 💳 PAYMENT METHOD SELECTOR
// ===============================================
function PaymentMethodSelector({ selectedMethod, onMethodChange, className = '' }) {
  // mapare clase pentru culori (evită string interpolation din Tailwind)
  const colorMap = {
    blue: {
      border: 'border-blue-500',
      bg: 'bg-blue-50',
      iconBg: 'bg-blue-100',
      text: 'text-blue-900',
      textLight: 'text-blue-700',
      icon: 'text-blue-600'
    },
    green: {
      border: 'border-green-500',
      bg: 'bg-green-50',
      iconBg: 'bg-green-100',
      text: 'text-green-900',
      textLight: 'text-green-700',
      icon: 'text-green-600'
    },
    purple: {
      border: 'border-purple-500',
      bg: 'bg-purple-50',
      iconBg: 'bg-purple-100',
      text: 'text-purple-900',
      textLight: 'text-purple-700',
      icon: 'text-purple-600'
    }
  };

  const paymentMethods = [
    { id: 'kort', label: 'Betalkort', description: 'Säker betalning via Stripe', icon: CreditCard, color: 'blue', recommended: true },
    { id: 'swish', label: 'Swish', description: 'Betala med mobilbanken', icon: Smartphone, color: 'green' },
    { id: 'plats', label: 'Betala på plats', description: 'Betala efter utförd tjänst', icon: Store, color: 'purple' }
  ];

  return (
    <div className={`space-y-3 ${className}`}>
      <h3 className="text-lg font-semibold text-gray-900 flex items-center">
        <Lock className="w-5 h-5 mr-2" />
        Välj betalningsmetod
      </h3>

      <div className="space-y-3">
        {paymentMethods.map(method => {
          const IconComponent = method.icon;
          const isSelected = selectedMethod === method.id;
          const col = colorMap[method.color] || colorMap.blue;

          return (
            <label
              key={method.id}
              className={`relative flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all duration-200 hover:shadow-md ${
                isSelected ? `${col.border} ${col.bg}` : 'border-gray-200 bg-white'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value={method.id}
                checked={isSelected}
                onChange={() => onMethodChange(method.id)}
                className="sr-only"
              />

              <div className={`p-2 rounded-lg mr-3 ${isSelected ? col.iconBg : 'bg-gray-100'}`}>
                <IconComponent className={`w-5 h-5 ${isSelected ? col.icon : 'text-gray-600'}`} />
              </div>

              <div className="flex-1">
                <div className="flex items-center">
                  <span className={`font-semibold ${isSelected ? col.text : 'text-gray-900'}`}>{method.label}</span>
                  {method.recommended && (
                    <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">Rekommenderas</span>
                  )}
                </div>
                <div className={`text-sm ${isSelected ? col.textLight : 'text-gray-600'}`}>{method.description}</div>
              </div>

              {isSelected && <CheckCircle className={`w-5 h-5 ${col.icon}`} />}
            </label>
          );
        })}
      </div>

      <div className="flex items-center text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
        <Shield className="w-4 h-4 mr-2" />
        Alla betalningar är säkra och krypterade
      </div>

      {!process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY && (
        <div className="flex items-center text-sm text-yellow-700 bg-yellow-50 p-3 rounded-lg border border-yellow-200">
          <AlertCircle className="w-4 h-4 mr-2" />
          Betalningssystemet konfigureras. Din bokning sparas och du kontaktas för betalning.
        </div>
      )}
    </div>
  );
}

PaymentMethodSelector.propTypes = {
  selectedMethod: PropTypes.string.isRequired,
  onMethodChange: PropTypes.func.isRequired,
  className: PropTypes.string
};

// ===============================================
// 📝 COMMENT SECTION
// ===============================================
function CommentSection({ value, onChange, className = '' }) {
  const safeValue = value || '';
  const [characterCount, setCharacterCount] = useState(safeValue.length);
  const maxLength = 500;

  const handleChange = useCallback((e) => {
    const newValue = e.target.value;
    if (newValue.length <= maxLength) {
      onChange(newValue);
      setCharacterCount(newValue.length);
    }
  }, [onChange]);

  useEffect(() => {
    setCharacterCount(safeValue.length);
  }, [safeValue]);

  return (
    <div className={`space-y-3 ${className}`}>
      <label className="block text-lg font-semibold text-gray-900">
        <MessageCircle className="w-5 h-5 inline mr-2" />
        Kommentar till företaget
        <span className="text-sm font-normal text-gray-600 ml-2">(valfritt)</span>
      </label>

      <div className="relative">
        <textarea
          value={safeValue}
          onChange={handleChange}
          placeholder="T.ex. särskilda önskemål, kontaktinformation, allergier..."
          className="w-full border border-gray-300 rounded-xl p-4 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none transition-colors"
          rows={4}
          maxLength={maxLength}
        />
        <div className="absolute bottom-3 right-3 text-xs text-gray-500">{characterCount}/{maxLength}</div>
      </div>

      <div className="text-sm text-gray-600">
        💡 <strong>Tips:</strong> Inkludera telefonnummer för enklare kontakt
      </div>
    </div>
  );
}

CommentSection.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  className: PropTypes.string
};

// ===============================================
// 🛒 MAIN CHECKOUT COMPONENT (continuare corectată)
// ===============================================
export default function Checkout() {
  const { items: cartItems, totalPrice: cartTotalPrice, clearCart } = useKundvagn();
  const { user, isGuest, disableGuestMode } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  // data from confirm page (optional)
  const fromConfirmPage = location.state?.items;
  const isDirectBooking = location.state?.isDirectBooking;
  const confirmBookingData = location.state?.bookingData;
  const items = fromConfirmPage || cartItems;

  const [kommentar, setKommentar] = useState((isDirectBooking && confirmBookingData?.message) ? confirmBookingData.message || '' : '');
  const [betalmetod, setBetalmetod] = useState('kort');
  const [processing, setProcessing] = useState(false);
  const [validating, setValidating] = useState(false);
  const [multiCompanyPayments, setMultiCompanyPayments] = useState([]);

  // Guest guard
  useEffect(() => {
    if (isGuest) {
      showToast('Du måste logga in eller registrera dig för att slutföra betalningen', 'warning');
      sessionStorage.setItem('checkout_return_url', window.location.pathname);
      sessionStorage.setItem('checkout_state', JSON.stringify(location.state));
      disableGuestMode();
      navigate('/login', { state: { from: '/checkout', returnUrl: window.location.pathname, message: 'Logga in för att slutföra din betalning' } });
    }
  }, [isGuest, navigate, showToast, disableGuestMode, location.state]);

  // Calculations
  const totalPrice = useMemo(() => {
    if (fromConfirmPage) return location.state?.total || items.reduce((s, it) => s + (it.finalPrice || it.pris || 0), 0);
    return cartTotalPrice;
  }, [fromConfirmPage, location.state?.total, items, cartTotalPrice]);

  const itemsWithMissingTime = useMemo(() => {
    if (isDirectBooking) return items.filter(i => !i.selectedDate || !i.selectedTime);
    return items.filter(i => !i.valdTid?.datum || !i.valdTid?.tid);
  }, [items, isDirectBooking]);

  // items grouped per company
  const itemsByCompany = useMemo(() => {
    const map = {};
    for (const it of items) {
      const name = it.foretagsNamn || 'Okänt företag';
      if (!map[name]) map[name] = [];
      map[name].push(it);
    }
    return map;
  }, [items]);

  const companies = Object.keys(itemsByCompany);
  const isMultiCompany = companies.length > 1;

  const hasValidItems = items && items.length > 0;
  const allItemsHaveTime = itemsWithMissingTime.length === 0;
  const canProceed = hasValidItems && allItemsHaveTime && !processing;

  const bookingId = useMemo(() => generateBookingId(), []);

  // stripe + platform fee
  const stripeAccountId = items.length > 0 ? (items[0]?.stripeAccountId ?? null) : null;
  const platformFeePercent = 5;
  const platformFeeAmount = Math.round((totalPrice || 0) * (platformFeePercent / 100));

  // redirect if empty
  useEffect(() => {
    if (!hasValidItems && !processing) {
      const t = setTimeout(() => navigate(isDirectBooking ? '/katalog' : '/kundvagn'), 3000);
      return () => clearTimeout(t);
    }
  }, [hasValidItems, processing, navigate, isDirectBooking]);

  // email payload preparation
  const emailData = useMemo(() => {
    if (!hasValidItems) return null;
    const tjanster_lista = items.map(it => `<li><strong>${it.titel}</strong> - ${formatPrice(it.pris)}</li>`).join('');
    const tider_lista = items.map(it => {
      if (isDirectBooking && it.selectedDate && it.selectedTime) return `<li>${formatDate(it.selectedDate)} kl ${formatTime(it.selectedTime)}</li>`;
      return `<li>${formatDate(it.valdTid?.datum)} kl ${formatTime(it.valdTid?.tid)}</li>`;
    }).join('');
    return {
      user_name: user?.displayName || user?.email || 'Okänd kund',
      user_email: user?.email || '',
      booking_id: bookingId,
      foretagsNamn: items[0]?.foretagsNamn || 'Okänt företag',
      tjanster_lista,
      tider_lista,
      total_pris: totalPrice,
      betalmetod,
      kommentar: (isDirectBooking && confirmBookingData?.message) ? confirmBookingData.message : (kommentar || 'Ingen kommentar'),
      foretags_email: items[0]?.foretagsEmail || 'info@dittforetag.se'
    };
  }, [items, hasValidItems, user, bookingId, totalPrice, betalmetod, kommentar, isDirectBooking, confirmBookingData]);

  // ---------- HELPER: checkout (Stripe Checkout session creation) ----------
 const API_BASE = process.env.REACT_APP_API_BASE_URL || 'https://api.bokarent.se';


  const handleCheckout = useCallback(async () => {
  try {
    setProcessing(true);

    const payload = {
      items: items.map(i => ({
        name: i.titel,
        amount: Math.round((i.finalPrice || i.pris || 0) * 100),
        quantity: i.quantity || 1
      })),
      userEmail: user?.email
    };

    const res = await fetch(`${API_BASE}/api/payments/create-checkout-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (data?.url) {
      window.location.href = data.url;
    } else {
      throw new Error(data?.error || 'Stripe session not created');
    }
  } catch (err) {
    console.error('Fel vid skapande av session:', err);
    showToast('Kunde inte initiera betalning.', 'error');
    setProcessing(false);
  }
}, [API_BASE, items, user?.email, showToast]);




  // ---------- PAYMENT SUCCESS (used for offline or component-driven flows) ----------
  const handlePaymentSuccess = useCallback(async (paymentData) => {
    if (processing) return;
    setProcessing(true);
    setValidating(true);

    try {
      showToast('Verifierar betalning...', 'info');
      await new Promise(resolve => setTimeout(resolve, 800));
      setValidating(false);
      showToast('Skickar bekräftelsemail...', 'info');

      if (isMultiCompany) {
        // adaug imediat în variabila locală și verificăm lungimea
        const newPayments = [...multiCompanyPayments, paymentData];
        setMultiCompanyPayments(newPayments);

        if (newPayments.length === companies.length) {
          // sanitize payload
          const bookingPayload = {
            userId: user?.uid ?? null,
            userEmail: user?.email ?? null,
            items: items ?? [],
            total: totalPrice ?? 0,
            createdAt: serverTimestamp(),
            kommentar: (kommentar || '').trim(),
            status: 'bekräftad',
            betalningsstatus: 'Betald',
            bookingId: bookingId ?? null,
            paymentId: paymentData?.id ?? null,
            paymentMethod: paymentData?.method ?? betalmetod ?? null,
            stripeAccountId: stripeAccountId ?? null,
            platformFeeAmount: typeof platformFeeAmount === 'number' ? platformFeeAmount : 0,
            multiCompanyPayments: newPayments,
            companies
          };

          const bookingRef = await addDoc(collection(db, 'bokningar'), bookingPayload);

          // create messages per company if needed
          if ((kommentar || '').trim()) {
            for (const company of companies) {
              const companyItems = itemsByCompany[company] || [];
              if (companyItems.length > 0) {
                const foretagsId = companyItems[0]?.foretagsID;
                if (foretagsId) {
                  await addDoc(collection(db, 'meddelanden'), {
                    foretagsId,
                    kundNamn: user?.displayName || user?.email || 'Anonym',
                    message: (kommentar || '').trim(),
                    datum: serverTimestamp(),
                    createdAt: serverTimestamp(),
                    type: 'booking_comment',
                    tjanst: companyItems[0].titel,
                    bookingId,
                    bookingRef: bookingRef.id
                  });
                }
              }
            }
          }

          // send mails per payment
          for (const pay of newPayments) {
            await skickaBokningsmail({
              ...emailData,
              payment_method: pay.method,
              payment_id: pay.id,
              foretagsNamn: pay.company
            });
          }

          showToast('Bokning slutförd! Bekräftelsemail skickat.', 'success');
          clearCart();
          navigate('/tack', { state: { bookingId, totalPrice, betalmetod, foretagsNamn: emailData?.foretagsNamn, itemCount: items.length, timestamp: Date.now() } });
        } else {
          showToast('Betalning registrerad. Slutför resterande betalningar.', 'info');
        }

        setProcessing(false);
        return;
      }

      // single-company booking - sanitize payload
      const bookingPayload = {
        userId: user?.uid ?? null,
        userEmail: user?.email ?? null,
        items: items ?? [],
        total: totalPrice ?? 0,
        createdAt: serverTimestamp(),
        kommentar: (kommentar || '').trim(),
        status: 'bekräftad',
        betalningsstatus: 'Betald',
        bookingId: bookingId ?? null,
        paymentId: paymentData?.id ?? null,
        paymentMethod: paymentData?.method ?? betalmetod ?? null,
        stripeAccountId: stripeAccountId ?? null,
        platformFeeAmount: typeof platformFeeAmount === 'number' ? platformFeeAmount : 0
      };

      const bookingRef = await addDoc(collection(db, 'bookings'), bookingPayload);

      // message to company if comment
      if ((kommentar || '').trim() && items.length > 0) {
        const foretagsId = items[0]?.foretagsID;
        if (foretagsId) {
          await addDoc(collection(db, 'meddelanden'), {
            foretagsId,
            kundNamn: user?.displayName || user?.email || 'Anonym',
            message: (kommentar || '').trim(),
            datum: serverTimestamp(),
            createdAt: serverTimestamp(),
            type: 'booking_comment',
            tjanst: items[0].titel,
            bookingId,
            bookingRef: bookingRef.id
          });
        }
      }

      await skickaBokningsmail({
        ...emailData,
        payment_method: paymentData?.method || betalmetod,
        payment_id: paymentData?.id || null
      });

      showToast('Bokning slutförd! Bekräftelsemail skickat.', 'success');
      if (!isDirectBooking) clearCart();
      navigate('/tack', { state: { bookingId, totalPrice, betalmetod, foretagsNamn: emailData?.foretagsNamn, itemCount: items.length, timestamp: Date.now() } });
    } catch (err) {
      console.error('Fel vid bokningsslutförande:', err);
      showToast('Något gick fel. Kontakta support om problemet kvarstår.', 'error');
      setProcessing(false);
      setValidating(false);
    }
  }, [
    processing, multiCompanyPayments, companies, items, itemsByCompany, emailData,
    betalmetod, bookingId, totalPrice, user, kommentar, stripeAccountId,
    platformFeeAmount, showToast, clearCart, navigate, isMultiCompany, isDirectBooking
  ]);

  const handlePaymentError = useCallback((error) => {
    console.error('Betalningsfel:', error);
    showToast('Betalning misslyckades. Försök igen.', 'error');
    setProcessing(false);
    setValidating(false);
  }, [showToast]);

  // Empty cart state
  if (!hasValidItems) {
    return (
      <div className="page-container-purple">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-2xl mx-auto">
            <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-100 to-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <ShoppingCart className="w-12 h-12 text-gray-400" />
              </div>

              <h2 className="text-3xl font-bold text-gray-900 mb-4">Din kundvagn är tom</h2>
              <p className="text-gray-600 mb-8 text-lg">Lägg till tjänster i kundvagnen innan du går till kassan.</p>

              <div className="space-y-4">
                <button onClick={() => navigate('/services')} className="inline-flex items-center px-8 py-4 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transform hover:scale-105 transition-all duration-200 shadow-lg">
                  <ShoppingCart className="w-5 h-5 mr-2" />
                  Utforska tjänster
                </button>

                <div>
                  <button onClick={() => navigate(-1)} className="text-gray-600 hover:text-gray-900 font-medium">Eller gå tillbaka</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ----------------- RENDER -----------------
  return (
    <div className="page-container-purple">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          {/* Progress, header, order summary ... (unchanged) */}
          {/* --- left column omitted here for brevity since unchanged --- */}

          <div className="grid lg:grid-cols-2 gap-8">
            {/* Left: order summary & comment */}
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center">
                  <ShoppingCart className="w-6 h-6 mr-3" /> Din beställning
                  <span className="ml-3 bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">{items.length} {items.length === 1 ? 'tjänst' : 'tjänster'}</span>
                </h2>
                <div className="space-y-4">{items.map(it => <OrderItem key={it.cartId || it.id} item={it} isDirectBooking={isDirectBooking} />)}</div>

                <div className="border-t border-gray-200 pt-6 mt-6">
                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between text-gray-700"><span>Subtotal (exkl. moms):</span><span>{formatPrice(Math.round(totalPrice / 1.25))}</span></div>
                    <div className="flex justify-between text-gray-700"><span>Moms (25%):</span><span>{formatPrice(Math.round(totalPrice - (totalPrice / 1.25)))}</span></div>
                  </div>

                  <div className="flex justify-between items-center border-t pt-4">
                    <span className="text-xl font-semibold text-gray-900">Totalt att betala:</span>
                    <span className="text-3xl font-bold text-blue-600">{formatPrice(totalPrice)}</span>
                  </div>
                  <div className="text-sm text-gray-600 mt-1">Inklusive moms och avgifter</div>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-lg p-6"><CommentSection value={kommentar} onChange={setKommentar} /></div>
            </div>

            {/* Right: payment area */}
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <PaymentMethodSelector selectedMethod={betalmetod} onMethodChange={setBetalmetod} />
              </div>

              {isMultiCompany && (
                <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-lg p-4 mb-4">
                  <div className="flex items-start">
                    <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5 mr-3 flex-shrink-0" />
                    <div>
                      <h3 className="font-semibold text-yellow-800">Flera företag i din bokning</h3>
                      <p className="text-yellow-700 text-sm mt-1">Du behöver genomföra en betalning per företag. Plattformens provision dras automatiskt per företag.</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Per-company payment buttons */}
              {isMultiCompany ? (
                companies.map(company => {
                  const companyItems = itemsByCompany[company] || [];
                  const companyTotal = companyItems.reduce((s, it) => s + (it.finalPrice || it.pris || 0), 0);
                  const companyPlatformFee = Math.round(companyTotal * (platformFeePercent / 100));
                  return (
                    <div key={company} className="mb-6 bg-white rounded-2xl shadow-lg p-6 border border-gray-100">
                      <div className="mb-4 flex items-center gap-2">
                        <Building className="w-5 h-5 text-blue-600" />
                        <span className="font-semibold text-blue-900">{company}</span>
                        <span className="ml-2 text-sm text-gray-500">({companyItems.length} tjänster)</span>
                      </div>

                      {betalmetod === 'kort' ? (
                        <button onClick={() => handleCheckout(company)} disabled={!canProceed} className="w-full px-6 py-4 bg-blue-600 text-white font-semibold rounded-xl">Betala för {company} ({formatPrice(companyTotal)})</button>
                      ) : betalmetod === 'swish' ? (
                        <button onClick={() => showToast('Swish ej implementerat per företag här', 'info')} className="w-full px-6 py-4 bg-green-600 text-white font-semibold rounded-xl">Swish - {formatPrice(companyTotal)}</button>
                      ) : (
                        <button onClick={() => handlePaymentSuccess({ id: `offline-${company}`, method: 'plats', company })} disabled={!canProceed} className="w-full px-6 py-4 bg-purple-600 text-white font-semibold rounded-xl">Betala på plats</button>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="bg-white rounded-2xl shadow-lg overflow-hidden p-6">
                  {processing ? (
                    <div className="p-8 text-center">
                      <LoadingSpinner size="large" />
                      <div className="mt-4 space-y-2">
                        <p className="text-lg font-medium text-gray-900">{validating ? 'Verifierar betalning...' : 'Slutför bokning...'}</p>
                        <p className="text-gray-600">Detta kan ta några sekunder</p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {betalmetod === 'kort' ? (
                        <button onClick={() => handleCheckout(null)} disabled={!canProceed} className="w-full px-6 py-4 bg-blue-600 text-white text-lg font-semibold rounded-xl shadow hover:bg-blue-700 transition">Betala med kort (Stripe)</button>
                      ) : betalmetod === 'swish' ? (
                        <button onClick={() => showToast('Swish-flöde ej implementerat här', 'info')} className="w-full px-6 py-4 bg-green-600 text-white text-lg font-semibold rounded-xl">Betala med Swish</button>
                      ) : (
                        <button onClick={() => handlePaymentSuccess({ id: 'offline-payment', method: 'plats' })} disabled={!canProceed} className="w-full px-6 py-4 bg-purple-600 text-white text-lg font-semibold rounded-xl">Betala på plats</button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
