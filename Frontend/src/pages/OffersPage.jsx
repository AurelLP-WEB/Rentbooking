// src/components/Erbjudanden.jsx
import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastProvider';
import { useNavigate } from 'react-router-dom';
import { useKundvagn } from '../context/KundvagnContext';
import SearchInput from '../components/SearchInput';
import { 
  ShoppingBag, 
  Calendar, 
  ShoppingCart, 
  Clock, 
  Tag, 
  CheckCircle, 
  ArrowRight,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Star,
  Info,
  TrendingUp,
  Zap,
  Gift,
  Search
} from 'lucide-react';
import PropTypes from 'prop-types';

// ===============================================
// 🧮 CACHE & UTILITIES
// ===============================================
const offersCache = new Map();
const CACHE_DURATION = 2 * 60 * 1000; // 2 minuter

const sanitizeText = (text) => {
  if (!text) return '';
  return text.toString().replace(/<[^>]*>/g, '').trim();
};

const isOfferValid = (offer) => {
  if (!offer.giltTill) return true;
  return new Date(offer.giltTill) > new Date();
};

const calculateDiscount = (originalPrice, salePrice) => {
  if (!originalPrice || !salePrice || originalPrice <= salePrice) return 0;
  return Math.round(((originalPrice - salePrice) / originalPrice) * 100);
};

const formatPrice = (price) => {
  if (!price || price === 0) return 'Gratis';
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(price);
};

const isExpiringSoon = (expiryDate, daysThreshold = 7) => {
  if (!expiryDate) return false;
  const timeUntilExpiry = new Date(expiryDate) - new Date();
  return timeUntilExpiry > 0 && timeUntilExpiry < daysThreshold * 24 * 60 * 60 * 1000;
};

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
// 🎁 OFFER CARD COMPONENT
// ===============================================
function OfferCard({ offer, onAddToCart, onBookNow, addingToCart, className = '' }) {
  const [imageError, setImageError] = useState(false);
  
  const discount = useMemo(() => 
    calculateDiscount(offer.ordinariePris, offer.pris), 
    [offer.ordinariePris, offer.pris]
  );
  
  const isExpiring = useMemo(() => 
    isExpiringSoon(offer.giltTill), 
    [offer.giltTill]
  );
  
  const isLoading = addingToCart === offer.id;

  return (
    <div
      className={`bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 ${className}`}
      role="article"
      aria-label={`Erbjudande: ${sanitizeText(offer.huvudtjanst)}`}
    >
      {/* Offer badge */}
      <div className="relative bg-gradient-to-r from-red-500 to-pink-600 p-4">
        <div className="flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <Tag className="w-5 h-5" aria-hidden="true" />
            <span className="font-bold text-lg">ERBJUDANDE</span>
          </div>
          {discount > 0 && (
            <div className="bg-white text-red-600 px-3 py-1 rounded-full text-sm font-bold">
              -{discount}%
            </div>
          )}
        </div>
        {isExpiring && (
          <div className="flex items-center gap-1 mt-2 text-yellow-200">
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span className="text-sm font-medium">Utgår snart!</span>
          </div>
        )}
      </div>

      {/* Image section */}
      {offer.bild && (
        <div className="relative h-48 overflow-hidden">
          {!imageError ? (
            <img
              src={offer.bild}
              alt={`Bild för ${sanitizeText(offer.huvudtjanst)}`}
              className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
              onError={() => setImageError(true)}
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
              <Gift className="w-12 h-12 text-gray-400" />
            </div>
          )}
          
          {/* Trending badge */}
          {offer.populär && (
            <div className="absolute top-3 left-3 bg-orange-500 text-white px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              POPULÄR
            </div>
          )}
        </div>
      )}

      <div className="p-6">
        {/* Service info */}
        <div className="mb-6">
          <h3 className="text-xl font-bold text-gray-800 mb-2 line-clamp-2">
            {sanitizeText(offer.huvudtjanst)}
          </h3>
          
          <div className="flex items-center gap-2 text-blue-600 mb-3">
            <CheckCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span className="font-medium truncate">{sanitizeText(offer.foretagsNamn)}</span>
          </div>
          
          {/* Rating if available */}
          {offer.betyg && (
            <div className="flex items-center gap-1 mb-3">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    i < Math.floor(offer.betyg) 
                      ? 'text-yellow-400 fill-current' 
                      : 'text-gray-300'
                  }`}
                />
              ))}
              <span className="text-sm text-gray-600 ml-1">
                ({offer.betyg.toFixed(1)})
              </span>
            </div>
          )}
          
          {/* Sub-services */}
          {offer.undertjanster?.length > 0 && (
            <div className="mb-4">
              <p className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-1">
                <CheckCircle className="w-3 h-3 text-green-500" />
                Inkluderat:
              </p>
              <ul className="space-y-1">
                {offer.undertjanster.slice(0, 3).map((u, idx) => (
                  <li key={idx} className="flex items-center text-sm text-gray-600">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-2 flex-shrink-0" />
                    <span className="truncate">{sanitizeText(u.namn || u)}</span>
                  </li>
                ))}
                {offer.undertjanster.length > 3 && (
                  <li className="text-xs text-gray-500 ml-4">
                    +{offer.undertjanster.length - 3} fler tjänster
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Description */}
          {offer.beskrivning && (
            <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">
              {sanitizeText(offer.beskrivning)}
            </p>
          )}
        </div>

        {/* Pricing */}
        <div className="mb-6 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-200">
          <div className="flex items-end gap-3 mb-2">
            <div className="text-3xl font-bold text-green-600">
              {formatPrice(offer.pris)}
            </div>
            {offer.ordinariePris && offer.ordinariePris > offer.pris && (
              <div className="text-lg text-gray-500 line-through">
                {formatPrice(offer.ordinariePris)}
              </div>
            )}
          </div>
          {discount > 0 && (
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-green-600" />
              <p className="text-sm text-green-700 font-medium">
                Du sparar {formatPrice(offer.ordinariePris - offer.pris)}!
              </p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-3 mb-4">
          <button
            onClick={() => onBookNow(offer.id)}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center gap-2 shadow-md hover:shadow-lg transform hover:scale-105"
            aria-label={`Boka ${sanitizeText(offer.huvudtjanst)} nu`}
          >
            <Calendar className="w-4 h-4" />
            Boka nu
          </button>
          <button
            onClick={() => onAddToCart(offer)}
            disabled={isLoading}
            className="px-4 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white rounded-xl font-semibold transition-all duration-200 disabled:cursor-not-allowed flex items-center justify-center shadow-md hover:shadow-lg transform hover:scale-105 disabled:hover:scale-100"
            aria-label={`Lägg till ${sanitizeText(offer.huvudtjanst)} i kundvagn`}
          >
            {isLoading ? (
              <LoadingSpinner size="small" />
            ) : (
              <ShoppingCart className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Expiry info */}
        {offer.giltTill && (
          <div className={`text-center p-3 rounded-xl border ${
            isExpiring 
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-gray-50 border-gray-200 text-gray-600'
          }`}>
            <div className="flex items-center justify-center gap-2">
              <Clock className="w-4 h-4" />
              <span className="text-sm font-medium">
                Gäller till: {new Date(offer.giltTill).toLocaleDateString('sv-SE', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                })}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

OfferCard.propTypes = {
  offer: PropTypes.object.isRequired,
  onAddToCart: PropTypes.func.isRequired,
  onBookNow: PropTypes.func.isRequired,
  addingToCart: PropTypes.string,
  className: PropTypes.string
};

// ===============================================
// 📈 STATS COMPONENT
// ===============================================
function OffersStats({ offers }) {
  const stats = useMemo(() => {
    const totalSavings = offers.reduce((sum, offer) => {
      if (offer.ordinariePris && offer.pris) {
        return sum + (offer.ordinariePris - offer.pris);
      }
      return sum;
    }, 0);

    const avgDiscount = offers.reduce((sum, offer) => {
      return sum + calculateDiscount(offer.ordinariePris, offer.pris);
    }, 0) / offers.length;

    const expiringSoon = offers.filter(offer => isExpiringSoon(offer.giltTill)).length;

    return { totalSavings, avgDiscount: Math.round(avgDiscount), expiringSoon };
  }, [offers]);

  if (offers.length === 0) return null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      <div className="bg-white rounded-xl p-4 shadow-md border border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
            <Tag className="w-5 h-5 text-green-600" />
          </div>
          <div>
            <div className="text-sm text-gray-600">Totala besparingar</div>
            <div className="text-xl font-bold text-green-600">
              {formatPrice(stats.totalSavings)}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 shadow-md border border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <div className="text-sm text-gray-600">Genomsnittlig rabatt</div>
            <div className="text-xl font-bold text-blue-600">
              {stats.avgDiscount}%
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 shadow-md border border-gray-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
            <Clock className="w-5 h-5 text-orange-600" />
          </div>
          <div>
            <div className="text-sm text-gray-600">Utgår snart</div>
            <div className="text-xl font-bold text-orange-600">
              {stats.expiringSoon}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

OffersStats.propTypes = {
  offers: PropTypes.array.isRequired
};

// ===============================================
// 🏠 MAIN ERBJUDANDEN COMPONENT
// ===============================================
export default function OffersPage() {
  const [erbjudanden, setErbjudanden] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [addingToCart, setAddingToCart] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const toast = useToast();
  const navigate = useNavigate();
  const { addItem } = useKundvagn();
  const unsubscribeRef = useRef(null);

  // Memoized calculations
  const sortedOffers = useMemo(() => {
    return [...erbjudanden].sort((a, b) => {
      // Först sortiera efter datum (nyaste först)
      const aDate = a.skapad?.toDate ? a.skapad.toDate() : new Date(a.skapad || 0);
      const bDate = b.skapad?.toDate ? b.skapad.toDate() : new Date(b.skapad || 0);
      
      // Prioritera utgående erbjudanden
      const aExpiring = isExpiringSoon(a.giltTill);
      const bExpiring = isExpiringSoon(b.giltTill);
      if (aExpiring && !bExpiring) return -1;
      if (!aExpiring && bExpiring) return 1;
      
      // Sedan sortiera efter datum (nyaste först)
      if (aDate && bDate) {
        return bDate - aDate;
      }
      
      // Slutligen sortiera efter rabatt
      const aDiscount = calculateDiscount(a.ordinariePris, a.pris);
      const bDiscount = calculateDiscount(b.ordinariePris, b.pris);
      return bDiscount - aDiscount;
    });
  }, [erbjudanden]);

  // Skapa förslag-data från erbjudanden
  const suggestionData = useMemo(() => {
    const companies = [];
    const categories = [];
    const services = [];

    sortedOffers.forEach(offer => {
      if (offer.foretagsNamn && !companies.find(c => c.namn === offer.foretagsNamn)) {
        companies.push({ namn: offer.foretagsNamn });
      }
      if (offer.kategori && !categories.includes(offer.kategori)) {
        categories.push(offer.kategori);
      }
      if (offer.huvudtjanst && !services.includes(offer.huvudtjanst)) {
        services.push(offer.huvudtjanst);
      }
    });

    return { companies, categories, services };
  }, [sortedOffers]);

  // Filtrera erbjudanden baserat på sökterm
  const filteredOffers = useMemo(() => {
    if (!searchTerm || searchTerm.length < 2) return sortedOffers;
    
    return sortedOffers.filter(offer => {
      const searchFields = [
        offer.huvudtjanst || '',
        offer.beskrivning || '',
        offer.foretagsNamn || '',
        offer.kategori || ''
      ];
      return searchFields.some(field => fuzzySearch(field, searchTerm));
    });
  }, [sortedOffers, searchTerm]);

  const fetchOffers = useCallback(() => {
    // Kontrollera cache först
    const cached = offersCache.get('offers');
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      setErbjudanden(cached.data);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const q = query(
      collection(db, 'foretagTjanster'),
      where('erbjudande', '==', true)
      // Note: orderBy requires Firestore index to be created
    );

    const unsubscribe = onSnapshot(
      q,
      {
        next: (snapshot) => {
          try {
            const list = snapshot.docs
              .map(d => ({ id: d.id, ...d.data() }))
              .filter(offer => isOfferValid(offer));

            setErbjudanden(list);
            
            // Spara i cache
            offersCache.set('offers', {
              data: list,
              timestamp: Date.now()
            });

            setLoading(false);
            setRetryCount(0);

            // Analytics
            if (window.gtag) {
              window.gtag('event', 'offers_loaded', {
                offer_count: list.length,
                page_location: window.location.href
              });
            }
          } catch (err) {
            console.error('Error processing offers data:', err);
            setError('Fel vid bearbetning av erbjudanden');
            setLoading(false);
          }
        },
        error: (err) => {
          console.error('Firestore offers error:', err);
          
          let errorMessage = 'Kunde inte hämta erbjudanden';
          if (err.code === 'permission-denied') {
            errorMessage = 'Du saknar behörighet att visa erbjudanden';
          } else if (err.code === 'unavailable') {
            errorMessage = 'Tjänsten är tillfälligt otillgänglig';
          }
          
          setError(errorMessage);
          setLoading(false);
          
          // Retry mechanism
          if (retryCount < 3) {
            setTimeout(() => {
              setRetryCount(prev => prev + 1);
              fetchOffers();
            }, 2000 * (retryCount + 1));
          }
        }
      }
    );

    unsubscribeRef.current = unsubscribe;
  }, [retryCount]);

  useEffect(() => {
    fetchOffers();
    
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
    };
  }, [fetchOffers]);

  const handleAddToCart = useCallback(async (offer) => {
    if (addingToCart === offer.id) return;
    
    setAddingToCart(offer.id);
    
    try {
      const cartItem = {
        id: offer.id,
        titel: sanitizeText(offer.huvudtjanst),
        foretagsNamn: sanitizeText(offer.foretagsNamn),
        pris: offer.pris || 0,
        cartId: `${offer.id}-${Date.now()}`,
        typ: 'erbjudande',
        bild: offer.bild,
        erbjudandeData: {
          originalPrice: offer.ordinariePris,
          discountPercent: calculateDiscount(offer.ordinariePris, offer.pris),
          validUntil: offer.giltTill
        }
      };

      await addItem(cartItem);
      
              toast.success(`"${sanitizeText(offer.huvudtjanst)}" tillagd i kundvagn!`);
      
      // Analytics
      if (window.gtag) {
        window.gtag('event', 'add_to_cart', {
          currency: 'SEK',
          value: offer.pris || 0,
          items: [{
            item_id: offer.id,
            item_name: offer.huvudtjanst,
            category: 'offer',
            quantity: 1,
            price: offer.pris || 0,
            discount: calculateDiscount(offer.ordinariePris, offer.pris)
          }]
        });
      }
    } catch (error) {
      console.error('Error adding offer to cart:', error);
      toast.error('Kunde inte lägga till erbjudandet i kundvagn'); // ✅ FIXAT: Konsekvent toast
    } finally {
      setTimeout(() => setAddingToCart(null), 500);
    }
  }, [addingToCart, addItem, toast]);

  const handleBookNow = useCallback((offerId) => {
    // För erbjudanden behöver vi hitta företagsnamnet först
    const offer = filteredOffers.find(o => o.id === offerId) || sortedOffers.find(o => o.id === offerId);
    if (offer && offer.foretagsNamn) {
      navigate(`/foretag/${offer.foretagsNamn}/kalender?serviceId=${offerId}`, { 
        state: { fromOffers: true } 
      });
    } else {
      // Fallback om vi inte hittar företagsnamnet
      toast.error('Kunde inte hitta företagsinformation. Försök igen.');
    }
  }, [navigate, filteredOffers, sortedOffers, toast]);

  const handleRetry = useCallback(() => {
    setRetryCount(0);
    fetchOffers();
  }, [fetchOffers]);

  const gridColumns = useMemo(() => {
    const count = filteredOffers.length;
    if (count === 1) return 'grid-cols-1 max-w-2xl mx-auto';
    if (count === 2) return 'grid-cols-1 lg:grid-cols-2 max-w-4xl mx-auto';
    return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';
  }, [filteredOffers.length]);

  // Loading state
  if (loading) {
    return (
      <div className="page-container-yellow">
        <div className="container mx-auto p-6 flex items-center justify-center min-h-[60vh]">
          <div className="text-center bg-white rounded-2xl p-8 shadow-xl max-w-md">
            <LoadingSpinner size="large" />
            <h2 className="mt-4 text-xl font-semibold text-gray-900">
              Laddar fantastiska erbjudanden...
            </h2>
            <p className="text-sm text-gray-500 mt-2">
              Hämtar de bästa dealen för dig
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="page-container-red">
        <div className="container mx-auto p-6 flex items-center justify-center min-h-[60vh]">
          <div className="max-w-md w-full bg-white rounded-2xl p-8 shadow-xl text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">
              Kunde inte ladda erbjudanden
            </h2>
            <p className="text-red-600 mb-6">{error}</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={handleRetry}
                className="px-6 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors font-semibold flex items-center justify-center"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Försök igen
              </button>
              <button
                onClick={() => navigate('/services')}
                className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-semibold"
              >
                Gå till tjänster
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container-yellow">
      <div className="container mx-auto p-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="text-center mb-12">
                          <div className="icon-badge-yellow">
              <Sparkles className="w-10 h-10 text-white" />
            </div>
                          <h1 className="text-4xl md:text-5xl font-bold text-gradient-yellow mb-4">
              Fantastiska erbjudanden
            </h1>
            <p className="text-gray-600 text-lg max-w-2xl mx-auto">
              Upptäck våra bästa deals och specialpriser. Begränsat antal platser!
            </p>
            {sortedOffers.length > 0 && (
              <div className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-green-100 text-green-800 rounded-full text-sm font-medium">
                <Tag className="w-4 h-4" />
                {sortedOffers.length} aktiva erbjudanden
              </div>
            )}
          </div>

          {/* Stats */}
          <OffersStats offers={sortedOffers} />

          {/* Sökfält */}
          {sortedOffers.length > 0 && (
            <div className="bg-white rounded-2xl shadow-xl p-6 mb-8 border border-gray-100">
              <div className="flex items-center gap-2 mb-4">
                <Search className="w-5 h-5 text-gray-600" />
                <h3 className="font-semibold text-gray-800">Sök erbjudanden</h3>
              </div>
              <SearchInput
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Sök efter tjänst, företag, kategori..."
                companies={suggestionData.companies}
                services={[]} // Erbjudanden-sidan använder inte direkta tjänstförslag
                categories={suggestionData.categories.concat(suggestionData.services)}
                cities={[]}
                className="w-full"
              />
              {searchTerm && (
                <div className="mt-3 text-sm text-gray-600">
                  Visar {filteredOffers.length} av {sortedOffers.length} erbjudanden
                </div>
              )}
            </div>
          )}

          {/* Main content */}
          {filteredOffers.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-xl p-12 text-center border border-gray-100">
              <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <ShoppingBag className="w-8 h-8 text-gray-400" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-4">
                {searchTerm ? 'Inga erbjudanden matchar din sökning' : 'Inga erbjudanden just nu'}
              </h2>
              <p className="text-gray-600 mb-8 max-w-md mx-auto">
                {searchTerm 
                  ? 'Prova att söka på något annat eller rensa sökfältet för att se alla erbjudanden.'
                  : 'Kom tillbaka snart för nya fantastiska erbjudanden och specialpriser!'
                }
              </p>
              <button
                onClick={() => navigate('/services')}
                className="px-8 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all duration-200 font-semibold flex items-center justify-center mx-auto gap-2 shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                <ShoppingCart className="w-5 h-5" />
                Visa alla tjänster
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div className={`grid gap-8 ${gridColumns}`}>
              {filteredOffers.map(offer => (
                <OfferCard
                  key={offer.id}
                  offer={offer}
                  onAddToCart={handleAddToCart}
                  onBookNow={handleBookNow}
                  addingToCart={addingToCart}
                />
              ))}
            </div>
          )}

          {/* Footer info */}
          {sortedOffers.length > 0 && (
            <div className="mt-12 text-center">
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 inline-block max-w-2xl">
                <div className="flex items-start gap-3">
                  <Info className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="text-left">
                    <p className="text-blue-800 font-semibold mb-2">Viktigt att veta:</p>
                    <ul className="text-sm text-blue-700 space-y-1">
                      <li>• Erbjudandena uppdateras kontinuerligt</li>
                      <li>• Begränsat antal platser på de flesta erbjudanden</li>
                      <li>• Priserna inkluderar moms</li>
                      <li>• Kom tillbaka regelbundet för nya deals!</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
