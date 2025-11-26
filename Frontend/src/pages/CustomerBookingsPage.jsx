// src/pages/CustomerBookingsPage.jsx
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  deleteDoc,
  doc
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import Header from '../components/Header';
import ReviewForm from '../components/ReviewForm';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastProvider';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Building2,
  CreditCard,
  Star,
  Trash2,
  Search,
  Filter,
  SortDesc,
  AlertCircle,
  CheckCircle,
  XCircle,
  Package,
  ArrowRight,
  BookOpen,
  Eye,
  MapPin,
  DollarSign,
  Phone,
  Mail,
  ExternalLink,
  RefreshCw,
  History,
  TrendingUp,
  UserCheck,
  Building,
  Tag,
  Location,
  PhoneCall,
  MailIcon,
  MapPinIcon,
  DollarIcon,
  CheckIcon,
  XIcon,
  AlertTriangle,
  SearchIcon,
  FilterIcon,
  SortAscIcon,
  SortDescIcon,
  EyeIcon,
  MessageIcon,
  PhoneIcon,
  ExternalIcon,
  RefreshIcon,
  BookIcon,
  HistoryIcon,
  TrendingIcon,
  StarIcon,
  AwardIcon,
  ShieldIcon,
  ZapIcon,
  ThumbsIcon,
  UserCheckIcon,
  BuildingIcon,
  PackageIcon,
  TagIcon,
  LocationIcon,
  ClockIcon,
  CalendarDaysIcon,
  PhoneCallIcon
} from 'lucide-react';

// Förbättrad sökfunktion med fuzzy search och tidig matchning
const fuzzySearch = (text, searchTerm) => {
  // Säkerhetskontroll för searchTerm
  if (!searchTerm || typeof searchTerm !== 'string' || searchTerm.length < 2) return false;
  
  // Säkerhetskontroll för text
  if (!text || typeof text !== 'string') return false;
  
  const searchLower = searchTerm.toLowerCase().trim();
  const textLower = text.toLowerCase();
  
  // Exakt matchning först
  if (textLower.includes(searchLower)) return true;
  
  // Fuzzy search för felstavningar
  const searchWords = searchLower.split(' ').filter(word => word.length >= 2);
  const textWords = textLower.split(' ');
  
  // Kontrollera om minst 70% av sökorden matchar
  let matchCount = 0;
  for (const searchWord of searchWords) {
    for (const textWord of textWords) {
      // Kontrollera om orden liknar varandra (Levenshtein distance)
      if (levenshteinDistance(searchWord, textWord) <= Math.max(1, Math.floor(searchWord.length * 0.3))) {
        matchCount++;
        break;
      }
    }
  }
  
  return matchCount >= Math.ceil(searchWords.length * 0.7);
};

// Levenshtein distance för fuzzy search
const levenshteinDistance = (str1, str2) => {
  const matrix = [];
  
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[str2.length][str1.length];
};

// ===============================================
// 🧮 UTILITY FUNCTIONS
// ===============================================
const formatDate = (str) => {
  if (!str) return null;
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const formatCurrency = (amount) => {
  if (!amount || amount === 0) return 'Gratis';
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount);
};

const formatDateTime = (dateStr, timeStr) => {
  if (!dateStr) return 'Okänt datum';
  
  const date = formatDate(dateStr);
  const dateOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    weekday: 'short'
  };
  
  const formattedDate = date.toLocaleDateString('sv-SE', dateOptions);
  return timeStr ? `${formattedDate} kl ${timeStr}` : formattedDate;
};

const getStatusInfo = (booking) => {
  if (booking.status === 'Avbokad') {
    return {
      label: 'Avbokad',
      color: 'text-red-700',
      bg: 'bg-red-50',
      border: 'border-red-200',
      icon: XCircle
    };
  }
  
  if (booking.betalningsstatus === 'Betald') {
    return {
      label: 'Betald',
      color: 'text-green-700',
      bg: 'bg-green-50',
      border: 'border-green-200',
      icon: CheckCircle
    };
  }
  
  return {
    label: 'Ej betald',
    color: 'text-yellow-700',
    bg: 'bg-yellow-50',
    border: 'border-yellow-200',
    icon: AlertCircle
  };
};

// ===============================================
// 📊 BOOKING STATS COMPONENT
// ===============================================
function BookingStats({ bookings }) {
  const stats = useMemo(() => {
    const total = bookings.length;
    const completed = bookings.filter(b => {
      const datum = b.items?.[0]?.valdTid?.datum;
      return datum && formatDate(datum) < new Date() && b.status !== 'Avbokad';
    }).length;
    
    const upcoming = bookings.filter(b => {
      const datum = b.items?.[0]?.valdTid?.datum;
      return datum && formatDate(datum) >= new Date() && b.status !== 'Avbokad';
    }).length;
    
    const totalSpent = bookings
      .filter(b => b.betalningsstatus === 'Betald')
      .reduce((sum, b) => sum + (b.total || 0), 0);

    return { total, completed, upcoming, totalSpent };
  }, [bookings]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-center gap-2">
          <Package className="w-5 h-5 text-blue-600" />
          <div>
            <div className="text-2xl font-bold text-blue-600">{stats.total}</div>
            <div className="text-xs text-blue-700">Totala bokningar</div>
          </div>
        </div>
      </div>
      
      <div className="bg-green-50 border border-green-200 rounded-xl p-4">
        <div className="flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <div>
            <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
            <div className="text-xs text-green-700">Genomförda</div>
          </div>
        </div>
      </div>
      
      <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-orange-600" />
          <div>
            <div className="text-2xl font-bold text-orange-600">{stats.upcoming}</div>
            <div className="text-xs text-orange-700">Kommande</div>
          </div>
        </div>
      </div>
      
      <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
        <div className="flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-purple-600" />
          <div>
            <div className="text-lg font-bold text-purple-600">{formatCurrency(stats.totalSpent)}</div>
            <div className="text-xs text-purple-700">Total utgift</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ===============================================
// 🗂️ BOOKING CARD COMPONENT
// ===============================================
function BookingCard({ 
  booking, 
  onCancel, 
  onReview, 
  canCancel, 
  hasReviewed, 
  processing, 
  isHistorik 
}) {
  const statusInfo = getStatusInfo(booking);
  const StatusIcon = statusInfo.icon;
  const isProcessing = processing === booking.id;

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
      {/* Header */}
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="text-xl font-bold text-gray-800">
              Bokning #{booking.bookingId || booking.id.slice(-6)}
            </h3>
            <div className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${statusInfo.bg} ${statusInfo.color} ${statusInfo.border} border`}>
              <StatusIcon className="w-3 h-3" />
              {statusInfo.label}
            </div>
          </div>
          
          {booking.createdAt && (
            <div className="flex items-center gap-2 text-gray-500 text-sm">
              <Clock className="w-4 h-4" />
              <span>
                Bokad: {new Date(booking.createdAt.seconds * 1000).toLocaleDateString('sv-SE', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric'
                })}
              </span>
            </div>
          )}
        </div>
        
        {/* Actions */}
        <div className="flex flex-col gap-2 ml-4">
          {!isHistorik ? (
            canCancel(booking) ? (
              <button
                onClick={() => onCancel(booking)}
                disabled={isProcessing}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white rounded-xl font-medium transition-all duration-200 disabled:cursor-not-allowed transform hover:scale-105 disabled:hover:scale-100"
                aria-label={`Avboka bokning ${booking.bookingId || booking.id.slice(-6)}`}
              >
                {isProcessing ? (
                  <LoadingSpinner size="small" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                Avboka
              </button>
            ) : (
              <div className="text-center">
                <div className="text-gray-500 text-xs">Kan ej avbokas</div>
                <div className="text-gray-400 text-xs">(mindre än 24h kvar)</div>
              </div>
            )
          ) : (
            !hasReviewed(booking.id) && (
              <button
                onClick={() => onReview(booking)}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-medium transition-all duration-200 transform hover:scale-105"
                aria-label={`Lämna recension för bokning ${booking.bookingId || booking.id.slice(-6)}`}
              >
                <Star className="w-4 h-4" />
                Recensera
              </button>
            )
          )}
        </div>
      </div>

      {/* Services */}
      {booking.items && booking.items.length > 0 && (
        <div className="mb-4">
          <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1">
            <Package className="w-4 h-4" />
            Tjänster ({booking.items.length})
          </h4>
          <div className="space-y-3">
            {booking.items.map((item, idx) => (
              <div 
                key={idx} 
                className="p-4 bg-gray-50 rounded-xl border border-gray-200"
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h5 className="font-semibold text-gray-800 mb-1">{item.titel}</h5>
                    <div className="flex items-center gap-2 text-blue-600 mb-2">
                      <Building2 className="w-4 h-4" />
                      <span className="text-sm font-medium">{item.foretagsNamn}</span>
                    </div>
                    {item.valdTid && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Calendar className="w-4 h-4" />
                        <span className="text-sm">
                          {formatDateTime(item.valdTid.datum, item.valdTid.tid)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-bold text-gray-800">
                      {formatCurrency(item.pris || 0)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Total */}
      {booking.total && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <div className="flex justify-between items-center">
            <span className="font-semibold text-blue-800">Total kostnad:</span>
            <span className="text-xl font-bold text-blue-600">
              {formatCurrency(booking.total)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ===============================================
// 🏠 MAIN COMPONENT
// ===============================================
export default function CustomerBookingsPage() {
  const CANCELLATION_WINDOW_HOURS = 24;
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  // State
  const [bokningar, setBokningar] = useState([]);
  const [recensioner, setRecensioner] = useState([]);
  const [loading, setLoading] = useState(true);
  const [aktivFlik, setAktivFlik] = useState('kommande');
  const [sok, setSok] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [sortOption, setSortOption] = useState('dateDesc');
  const [showRecForm, setShowRecForm] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [processing, setProcessing] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  // Authorization check
  useEffect(() => {
    if (!user) {
      toast.info('Du måste vara inloggad för att se dina bokningar');
      navigate('/login');
      return;
    }
    if (user.roll !== 'kund') {
      toast.error('Endast kunder har tillgång till denna sida');
      navigate('/');
    }
  }, [user, navigate, toast]);

  // ✅ FIXAT: Förbättrad Firestore listener med paginering
  useEffect(() => {
    if (!user?.email || user.roll !== 'kund') return;
    
    setLoading(true);
    const maxRetries = 3;

    const setupListeners = () => {
      // Bokningar listener med limit för prestanda
      const bokQ = query(
        collection(db, 'bookings'),
        where('userEmail', '==', user.email),
        orderBy('skapad', 'desc'),
        limit(100) // Begränsa till senaste 100 bokningar för prestanda
      );
      
      const unsubBok = onSnapshot(
        bokQ,
        {
          next: (snapshot) => {
            try {
              const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
              setBokningar(data);
              setLoading(false);
              setRetryCount(0);
              
              // Analytics
              if (window.gtag) {
                window.gtag('event', 'customer_bookings_loaded', {
                  booking_count: data.length,
                  customer_email: user.email
                });
              }
            } catch (error) {
              console.error('Error processing bookings data:', error);
              toast.error('Fel vid bearbetning av bokningar');
              setLoading(false);
            }
          },
          error: (error) => {
            console.error('Firestore bookings error:', error);
            setLoading(false);
            
            if (retryCount < maxRetries) {
              const newRetryCount = retryCount + 1;
              setRetryCount(newRetryCount);
              toast.warning(`Anslutningsfel. Försöker igen... (${newRetryCount}/${maxRetries})`);
              
              setTimeout(() => {
                setupListeners();
              }, 2000 * newRetryCount);
            } else {
              toast.error('Kunde inte hämta bokningar. Kontrollera din internetanslutning.');
            }
          }
        }
      );

      // Recensioner listener
      const revQ = query(
        collection(db, 'recensioner'),
        where('kundEmail', '==', user.email)
      );
      
      const unsubRev = onSnapshot(
        revQ,
        (snapshot) => {
          const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          setRecensioner(data);
        },
        (error) => {
          console.error('Fel vid hämtning av recensioner:', error);
          toast.warning('Kunde inte hämta recensioner');
        }
      );

      return { unsubBok, unsubRev };
    };

    const { unsubBok, unsubRev } = setupListeners();
    return () => {
      unsubBok?.();
      unsubRev?.();
    };
  }, [user?.email, user?.roll, retryCount, toast]);

  // ✅ FIXAT: Memoized utility functions
  const now = useMemo(() => new Date(), []);
  
  const hasReviewed = useCallback((id) => {
    return recensioner.some(r => r.bokningId === id);
  }, [recensioner]);
  
  const canCancel = useCallback((booking) => {
    if (!booking.items || booking.items.length === 0) return false;
    const firstItem = booking.items[0];
    if (!firstItem.valdTid?.datum) return false;
    const bookingDate = formatDate(firstItem.valdTid.datum);
    if (!bookingDate) return false;
    return (bookingDate - now) > CANCELLATION_WINDOW_HOURS * 3600 * 1000;
  }, [now]);

  // ✅ FIXAT: Memoized filtered bookings
  const filtered = useMemo(() => {
    let arr = bokningar.filter(b => {
      const searchText = [
        b.items?.[0]?.foretagsNamn || '',
        b.items?.[0]?.titel || ''
      ].join(' ');
      
      const textOK = !sok || sok.length < 2 || fuzzySearch(searchText, sok);
      
      const bokningDatum = b.items?.[0]?.valdTid?.datum;
      const fromOK = !dateFrom || !bokningDatum || formatDate(bokningDatum) >= formatDate(dateFrom);
      const toOK = !dateTo || !bokningDatum || formatDate(bokningDatum) <= formatDate(dateTo);
      const statusOK = !filterStatus || b.betalningsstatus === filterStatus;
      
      return textOK && fromOK && toOK && statusOK;
    });
    
    arr.sort((a, b) => {
      const da = a.items?.[0]?.valdTid?.datum ? formatDate(a.items[0].valdTid.datum) : new Date(0);
      const db = b.items?.[0]?.valdTid?.datum ? formatDate(b.items[0].valdTid.datum) : new Date(0);
      
      if (sortOption === 'dateAsc') return da - db;
      if (sortOption === 'priceAsc') return (a.total || 0) - (b.total || 0);
      if (sortOption === 'priceDesc') return (b.total || 0) - (a.total || 0);
      return db - da; // dateDesc
    });
    
    return arr;
  }, [bokningar, sok, dateFrom, dateTo, filterStatus, sortOption]);

  const upcoming = useMemo(() => {
    return filtered.filter(b => {
      const datum = b.items?.[0]?.valdTid?.datum;
      return datum && formatDate(datum) >= now && b.status !== 'Avbokad';
    });
  }, [filtered, now]);
  
  const history = useMemo(() => {
    return filtered.filter(b => {
      const datum = b.items?.[0]?.valdTid?.datum;
      return !datum || formatDate(datum) < now || b.status === 'Avbokad';
    });
  }, [filtered, now]);
  
  const list = aktivFlik === 'kommande' ? upcoming : history;

  // ✅ FIXAT: Enhanced cancel handler
  const handleCancel = useCallback(async (booking) => {
    if (!canCancel(booking) || processing === booking.id) return;
    
    const confirmed = window.confirm('Är du säker på att du vill avboka denna bokning?');
    if (!confirmed) return;
    
    setProcessing(booking.id);
    try {
      await deleteDoc(doc(db, 'bookings', booking.id));
      toast.success('Bokning avbokad');
      
      // Analytics
      if (window.gtag) {
        window.gtag('event', 'booking_cancelled', {
          customer_email: user.email,
          booking_id: booking.id
        });
      }
    } catch (err) {
      console.error('Fel vid avbokning:', err);
      
      let errorMessage = 'Kunde inte avboka bokning';
      if (err.code === 'permission-denied') {
        errorMessage = 'Du saknar behörighet att avboka bokningar';
      } else if (err.code === 'unavailable') {
        errorMessage = 'Tjänsten är tillfälligt otillgänglig';
      }
      
      toast.error(errorMessage);
    } finally {
      setProcessing(null);
    }
  }, [canCancel, processing, user?.email, toast]);

  const openReview = useCallback((booking) => { 
    setSelectedBooking(booking); 
    setShowRecForm(true); 
  }, []);
  
  const closeReview = useCallback(() => {
    setShowRecForm(false);
    setSelectedBooking(null);
  }, []);

  // Authorization check render
  if (!user || user.roll !== 'kund') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-gray-100 flex items-center justify-center">
        <div className="bg-white rounded-2xl p-8 shadow-xl text-center max-w-md">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600" />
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
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <Header />
      <div className="container mx-auto p-4 md:p-6">
        <div className="max-w-6xl mx-auto">
          
          {/* Welcome header */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 mb-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-purple-100 rounded-2xl flex items-center justify-center">
                <BookIcon className="w-8 h-8 text-blue-600" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Mina bokningar</h1>
                <p className="text-gray-600">
                  Hantera och följ upp alla dina tjänstebokningar
                </p>
              </div>
            </div>

            {/* Stats */}
            <BookingStats bookings={bokningar} />
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
              <LoadingSpinner size="large" />
              <p className="mt-4 text-gray-600 font-medium">Laddar dina bokningar...</p>
              <p className="text-sm text-gray-500">Detta kan ta några sekunder</p>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
              
              {/* Filters */}
              <div className="p-6 bg-gradient-to-r from-gray-50 to-blue-50 border-b border-gray-200">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  <div className="relative">
                    <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Sök företag eller tjänst..."
                      value={sok}
                      onChange={(e) => setSok(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    />
                  </div>
                  
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="border border-gray-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    aria-label="Från datum"
                  />
                  
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="border border-gray-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    aria-label="Till datum"
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <FilterIcon className="w-4 h-4 text-gray-600" />
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="flex-1 border border-gray-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">Alla betalningsstatus</option>
                      <option value="Ej betald">Ej betald</option>
                      <option value="Betald">Betald</option>
                    </select>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <SortDescIcon className="w-4 h-4 text-gray-600" />
                    <select
                      value={sortOption}
                      onChange={(e) => setSortOption(e.target.value)}
                      className="flex-1 border border-gray-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="dateDesc">Nyaste först</option>
                      <option value="dateAsc">Äldste först</option>
                      <option value="priceDesc">Högsta pris</option>
                      <option value="priceAsc">Lägsta pris</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-gray-200 bg-gray-50">
                <button
                  className={`flex items-center gap-2 px-6 py-4 font-medium transition-colors ${
                    aktivFlik === 'kommande'
                      ? 'border-b-2 border-blue-500 text-blue-600 bg-white'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                  }`}
                  onClick={() => setAktivFlik('kommande')}
                  aria-label={`Kommande bokningar (${upcoming.length})`}
                >
                  <Calendar className="w-4 h-4" />
                  Kommande ({upcoming.length})
                </button>
                <button
                  className={`flex items-center gap-2 px-6 py-4 font-medium transition-colors ${
                    aktivFlik === 'historik'
                      ? 'border-b-2 border-blue-500 text-blue-600 bg-white'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                  }`}
                  onClick={() => setAktivFlik('historik')}
                  aria-label={`Historik (${history.length})`}
                >
                  <BookIcon className="w-4 h-4" />
                  Historik ({history.length})
                </button>
              </div>

              {/* Content */}
              <div className="p-6">
                {list.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
                      <PackageIcon className="w-8 h-8 text-gray-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-800 mb-2">
                      {aktivFlik === 'kommande' ? 'Inga kommande bokningar' : 'Ingen bokningshistorik'}
                    </h3>
                    <p className="text-gray-600 mb-6 max-w-md mx-auto">
                      {aktivFlik === 'kommande' 
                        ? 'Boka en tjänst för att se den här. Utforska vårt omfattande utbud av tjänster!'
                        : 'Dina tidigare bokningar kommer att visas här när du har genomfört tjänster'
                      }
                    </p>
                    <button
                      onClick={() => navigate('/katalog')}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold transform hover:scale-105"
                    >
                      <EyeIcon className="w-4 h-4" />
                      Utforska tjänster
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-6">
                    {list.map(booking => (
                      <BookingCard
                        key={booking.id}
                        booking={booking}
                        onCancel={handleCancel}
                        onReview={openReview}
                        canCancel={canCancel}
                        hasReviewed={hasReviewed}
                        processing={processing}
                        isHistorik={aktivFlik === 'historik'}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Review Modal */}
      {showRecForm && selectedBooking && (
        <ReviewForm
          foretagsNamn={selectedBooking.items?.[0]?.foretagsNamn || 'Okänt företag'}
          bokningId={selectedBooking.id}
          kundNamn={user.displayName || user.email}
          kundEmail={user.email}
          onClose={closeReview}
        />
      )}
    </div>
  );
}
