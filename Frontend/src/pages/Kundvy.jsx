import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, query, where, onSnapshot, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import Header from '../components/Header';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastProvider';
import { useKundvagn } from '../context/KundvagnContext';
import { 
  Building2, 
  MapPin, 
  Mail, 
  Phone, 
  Globe, 
  Star, 
  Search, 
  Filter,
  Calendar,
  ShoppingCart,
  Package,
  MessageSquare,
  Info,
  AlertCircle,
  Check,
  ArrowLeft,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import { doc, getDoc } from "firebase/firestore";




// ia email-ul firmei după foretagsID
async function getCompanyEmail(foretagsID) {
  if (!foretagsID) return "no-email@bokarent.se";

  try {
    const ref = doc(db, "foretagsProfil", foretagsID); // aceeași colecție ca în useEffect
    const snap = await getDoc(ref);

    if (snap.exists()) {
      return snap.data().email || "no-email@bokarent.se";
    }
  } catch (error) {
    console.error("Fel vid hämtning av foretagsEmail:", error);
  }

  return "no-email@bokarent.se";
}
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

// Utility functions
const sanitizeText = (text) => {
  if (!text) return '';
  return text.toString().replace(/<[^>]*>/g, '').trim();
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

export default function CustomerView() {
  const { user } = useAuth();
  const { foretagsNamn } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { addItem } = useKundvagn();

  // Main states
  const [loading, setLoading] = useState(true);
  const [aktivFlik, setAktivFlik] = useState('tjanster');
  const [info, setInfo] = useState(null);
  const [tjanster, setTjanster] = useState([]);
  const [recensioner, setRecensioner] = useState([]);
  const [addingToCart, setAddingToCart] = useState(null);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  // Filter states
  const [sok, setSok] = useState('');
  const [minPris, setMinPris] = useState('');
  const [maxPris, setMaxPris] = useState('');
  const [sortering, setSortering] = useState('');
  const [filterRating, setFilterRating] = useState('');
  const [sortOption, setSortOption] = useState('latest');

  // ✅ FIXAT: Enhanced data fetching with better error handling
  useEffect(() => {
    if (!foretagsNamn) {
      setError('Inget företagsnamn angivet');
      setLoading(false);
      return;
    }

    let unsubTj, unsubRec;
    const maxRetries = 3;
    
    const fetchData = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // Analytics
        if (window.gtag) {
          window.gtag('event', 'company_view', {
            company_name: foretagsNamn,
            page_location: window.location.href,
            user_type: user?.roll || 'guest'
          });
        }

        // Hämta företagsprofil
        const profQuery = query(
          collection(db, 'foretagsProfil'),
          where('foretagsNamn', '==', foretagsNamn)
        );
        const profSnap = await getDocs(profQuery);
        
        if (profSnap.empty) {
          setError('Företag hittades inte');
          setLoading(false);
          return;
        }
        
        const profData = profSnap.docs[0].data();
        setInfo(profData);

        // Lyssna på tjänster (realtime)
        const tQuery = query(
          collection(db, 'foretagTjanster'),
          where('foretagsNamn', '==', foretagsNamn)
        );
        
        unsubTj = onSnapshot(
          tQuery,
          {
            next: (snapshot) => {
              try {
                const services = snapshot.docs.map(doc => ({ 
                  id: doc.id, 
                  ...doc.data() 
                }));
                setTjanster(services);
                setRetryCount(0);
              } catch (error) {
                console.error('Error processing services data:', error);
                showToast('Fel vid bearbetning av tjänster', 'error');
              }
            },
            error: (err) => {
              console.error('Services fetch error:', err);
              
              if (retryCount < maxRetries) {
                const newRetryCount = retryCount + 1;
                setRetryCount(newRetryCount);
                showToast(`Anslutningsfel. Försöker igen... (${newRetryCount}/${maxRetries})`, 'warning');
                
                setTimeout(() => {
                  fetchData();
                }, 2000 * newRetryCount);
              } else {
                showToast('Kunde inte hämta tjänster. Kontrollera din internetanslutning.', 'error');
              }
            }
          }
        );

        // Lyssna på recensioner (realtime)
        const rQuery = query(
          collection(db, 'recensioner'),
          where('foretagsNamn', '==', foretagsNamn)
        );
        
        unsubRec = onSnapshot(
          rQuery,
          {
            next: (snapshot) => {
              try {
                const reviews = snapshot.docs.map(doc => ({ 
                  id: doc.id, 
                  ...doc.data() 
                }));
                setRecensioner(reviews);
              } catch (error) {
                console.error('Error processing reviews data:', error);
                showToast('Fel vid bearbetning av recensioner', 'warning');
              }
            },
            error: (err) => {
              console.error('Reviews fetch error:', err);
              showToast('Kunde inte hämta recensioner', 'warning');
            }
          }
        );
        
      } catch (err) {
        console.error('Data fetch error:', err);
        setError('Något gick fel vid laddning av sidan');
        
        let errorMessage = 'Kunde inte ladda företagsinformation';
        if (err.code === 'permission-denied') {
          errorMessage = 'Du saknar behörighet att visa denna information';
        } else if (err.code === 'unavailable') {
          errorMessage = 'Tjänsten är tillfälligt otillgänglig';
        }
        
        showToast(errorMessage, 'error');
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
    
    // Cleanup subscriptions
    return () => { 
      if (unsubTj) unsubTj(); 
      if (unsubRec) unsubRec(); 
    };
  }, [foretagsNamn, retryCount, showToast, user?.roll]);

  // ✅ FIXAT: Memoized calculations for better performance
  const filteredTj = useMemo(() => {
    if (!Array.isArray(tjanster)) return [];
    
    return tjanster
      .filter(t => {
        const matchesSearch = !sok || sok.length < 2 || fuzzySearch(sanitizeText(t.huvudtjanst || ''), sok);
        
        const pris = Number(t.pris) || 0;
        const matchesMinPrice = !minPris || pris >= Number(minPris);
        const matchesMaxPrice = !maxPris || pris <= Number(maxPris);
        
        return matchesSearch && matchesMinPrice && matchesMaxPrice;
      })
      .sort((a, b) => {
        const prisA = Number(a.pris) || 0;
        const prisB = Number(b.pris) || 0;
        
        switch (sortering) {
          case 'pris-asc':
            return prisA - prisB;
          case 'pris-desc':
            return prisB - prisA;
          case 'namn':
            return sanitizeText(a.huvudtjanst || '').localeCompare(sanitizeText(b.huvudtjanst || ''));
          default:
            return 0;
        }
      });
  }, [tjanster, sok, minPris, maxPris, sortering]);

  const filteredRec = useMemo(() => {
    if (!Array.isArray(recensioner)) return [];
    
    return recensioner
      .filter(r => {
        if (!filterRating) return true;
        return Number(r.stjärnor || 0) >= Number(filterRating);
      })
      .sort((a, b) => {
        const dateA = a.tidpunkt?.seconds ? new Date(a.tidpunkt.seconds * 1000) : new Date(0);
        const dateB = b.tidpunkt?.seconds ? new Date(b.tidpunkt.seconds * 1000) : new Date(0);
        return sortOption === 'oldest' ? dateA - dateB : dateB - dateA;
      });
  }, [recensioner, filterRating, sortOption]);

  // ✅ FIXAT: Enhanced add to cart with better analytics
  const addToCart = useCallback(async (tjanst) => {
  if (!tjanst || addingToCart === tjanst.id) return;
  
  setAddingToCart(tjanst.id);
  
  try {
    // 🟢 ia emailul firmei din Firestore după foretagsID
    const foretagsEmail = await getCompanyEmail(tjanst.foretagsID);

const cartItem = {
  id: tjanst.id,
  titel: sanitizeText(tjanst.huvudtjanst || 'Okänd tjänst'),
  foretagsNamn: sanitizeText(foretagsNamn),
  foretagsEmail,   // ✅ email-ul corect din Firestore
  pris: Number(tjanst.pris) || 0,
  finalPrice: Number(tjanst.pris) || 0,
  cartId: `${tjanst.id}-${Date.now()}`,
  typ: 'tjanst',
  addedAt: new Date().toISOString()
};



      const success = addItem(cartItem);
      
      if (success) {
        showToast(`"${cartItem.titel}" tillagd i kundvagnen!`, 'success');
        
        // Enhanced Analytics
        if (window.gtag) {
          window.gtag('event', 'add_to_cart', {
            currency: 'SEK',
            value: cartItem.pris,
            items: [{
              item_id: tjanst.id,
              item_name: tjanst.huvudtjanst,
              item_category: 'service',
              item_brand: foretagsNamn,
              quantity: 1,
              price: cartItem.pris
            }]
          });
        }
      } else {
        showToast('Kunde inte lägga till tjänsten i kundvagn', 'error');
      }
    } catch (error) {
      console.error('Error adding to cart:', error);
      showToast('Kunde inte lägga till tjänsten i kundvagn', 'error');
    } finally {
      setTimeout(() => setAddingToCart(null), 500);
    }
  }, [addingToCart, addItem, showToast, foretagsNamn]);

  // ✅ FIXAT: Memoized star rendering for performance
  const renderStars = useCallback((antal) => {
    const starCount = Math.max(0, Math.min(5, Math.floor(Number(antal) || 0)));
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`w-4 h-4 ${
          i < starCount 
            ? 'text-yellow-400 fill-current' 
            : 'text-gray-300'
        }`}
      />
    ));
  }, []);

  // ✅ FIXAT: Memoized average rating calculation
  const calculateAverageRating = useMemo(() => {
    if (!Array.isArray(recensioner) || recensioner.length === 0) return 0;
    
    const totalStars = recensioner.reduce((sum, r) => sum + (Number(r.stjärnor) || 0), 0);
    return totalStars / recensioner.length;
  }, [recensioner]);

  // ✅ FIXAT: Memoized clear filters function
  const clearFilters = useCallback(() => {
    setSok('');
    setMinPris('');
    setMaxPris('');
    setSortering('');
    setFilterRating('');
    setSortOption('latest');
  }, []);

  // ✅ FIXAT: Enhanced navigation with analytics
  const handleNavigation = useCallback((path) => {
    if (window.gtag) {
      window.gtag('event', 'navigation', {
        from_page: 'company_view',
        to_page: path,
        company_name: foretagsNamn
      });
    }
    navigate(path);
  }, [navigate, foretagsNamn]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
        <Header />
        <div className="container mx-auto p-6 flex items-center justify-center min-h-[60vh]">
          <div className="text-center bg-white rounded-2xl p-8 shadow-xl border border-gray-100">
            <LoadingSpinner size="large" />
            <p className="mt-4 text-gray-600 font-medium">Laddar företagsinformation...</p>
            <p className="text-sm text-gray-500 mt-2">Hämtar tjänster och recensioner</p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !info) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-gray-100">
        <Header />
        <div className="container mx-auto p-6 flex items-center justify-center min-h-[60vh]">
          <div className="max-w-md w-full bg-white rounded-2xl p-8 shadow-xl text-center border border-gray-100">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">Företag hittades inte</h2>
            <p className="text-red-600 mb-6">{error || 'Det företag du söker efter finns inte.'}</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => navigate('/katalog')}
                className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold flex items-center justify-center shadow-md"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Tillbaka till katalog
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <Header />
      <div className="container mx-auto p-6">
        <div className="max-w-6xl mx-auto">
          {/* Back button */}
          {/* ✅ FIXAT */}
          <button
            onClick={() => handleNavigation('/katalog')}
            className="flex items-center gap-2 mb-6 text-blue-600 hover:text-blue-700 font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 rounded-lg px-2 py-1"
            aria-label="Tillbaka till katalog"
          >
            <ArrowLeft className="w-4 h-4" />
            Tillbaka till katalog
          </button>

          {/* Företagshuvud */}
          <div className="bg-white rounded-2xl shadow-xl p-8 mb-6 border border-gray-100">
            <div className="flex flex-col lg:flex-row items-start gap-6">
              <div className="flex-shrink-0">
                {info.loggaURL ? (
                  <img 
                    src={info.loggaURL} 
                    alt={`${foretagsNamn} logotyp`}
                    className="w-24 h-24 object-cover rounded-2xl border border-gray-200 shadow-md"
                    onError={(e) => {
                      e.target.style.display = 'none';
                      e.target.nextSibling.style.display = 'flex';
                    }}
                  />
                ) : null}
                <div 
                  className={`w-24 h-24 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-md ${info.loggaURL ? 'hidden' : ''}`}
                >
                  <Building2 className="w-12 h-12 text-white" />
                </div>
              </div>
              
              <div className="flex-1 min-w-0">
                <h1 className="text-3xl lg:text-4xl font-bold text-gray-800 mb-4 break-words">
                  {sanitizeText(foretagsNamn)}
                </h1>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  {info.adress && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">{sanitizeText(info.adress)}</span>
                    </div>
                  )}
                  {info.email && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Mail className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">{sanitizeText(info.email)}</span>
                    </div>
                  )}
                  {info.telefon && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Phone className="w-4 h-4 flex-shrink-0" />
                      <span>{sanitizeText(info.telefon)}</span>
                    </div>
                  )}
                  {info.website && (
                    <a 
                      href={info.website.startsWith('http') ? info.website : `https://${info.website}`} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium transition-colors"
                    >
                      <Globe className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">Besök hemsida</span>
                      <ExternalLink className="w-3 h-3 flex-shrink-0" />
                    </a>
                  )}
                </div>
              </div>
              
              {/* Betyg */}
              {recensioner.length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 text-center lg:text-right">
                  <div className="flex items-center justify-center lg:justify-end mb-2">
                    {renderStars(Math.round(calculateAverageRating))}
                  </div>
                  <p className="text-lg font-bold text-gray-800">
                    {calculateAverageRating.toFixed(1)}
                  </p>
                  <p className="text-sm text-gray-600">
                    {recensioner.length} {recensioner.length === 1 ? 'recension' : 'recensioner'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Navigation */}
          <div className="bg-white rounded-2xl shadow-xl mb-6 border border-gray-100">
            <nav className="flex flex-wrap border-b border-gray-200">
              {[
                { key: 'tjanster', label: 'Tjänster', icon: Package, count: tjanster.length },
                { key: 'recensioner', label: 'Recensioner', icon: MessageSquare, count: recensioner.length },
                { key: 'om', label: 'Om oss', icon: Info, count: null }
              ].map(tab => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setAktivFlik(tab.key)}
                    className={`flex items-center gap-2 px-4 lg:px-6 py-4 font-medium transition-colors ${
                      aktivFlik === tab.key
                        ? 'border-b-2 border-blue-500 text-blue-600 bg-blue-50'
                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.label.split(' ')[0]}</span>
                    {tab.count !== null && (
                      <span className={`px-2 py-1 rounded-full text-xs ${
                        aktivFlik === tab.key 
                          ? 'bg-blue-100 text-blue-800' 
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Innehåll */}
          <div className="bg-white rounded-2xl shadow-xl p-6 lg:p-8 border border-gray-100">
            {aktivFlik === 'tjanster' && (
              <div>
                {/* Header för tjänster */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                  <div className="flex items-center gap-2">
                    <Package className="w-6 h-6 text-blue-600" />
                    <h3 className="text-2xl font-bold text-gray-800">Tjänster</h3>
                    <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">
                      {filteredTj.length} av {tjanster.length}
                    </span>
                  </div>
                  {(sok || minPris || maxPris || sortering) && (
                    <button
                      onClick={clearFilters}
                      className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors text-sm"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Rensa filter
                    </button>
                  )}
                </div>

                {/* Filter */}
                {tjanster.length > 0 && (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 mb-8">
                    <div className="flex items-center gap-2 mb-4">
                      <Filter className="w-5 h-5 text-gray-600" />
                      <h4 className="font-semibold text-gray-800">Filtrera tjänster</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Sök tjänster..."
                          value={sok}
                          onChange={e => setSok(e.target.value)}
                          className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                        />
                      </div>
                      <input
                        type="number"
                        placeholder="Min pris (kr)"
                        value={minPris}
                        onChange={e => setMinPris(e.target.value)}
                        min="0"
                        className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                      />
                      <input
                        type="number"
                        placeholder="Max pris (kr)"
                        value={maxPris}
                        onChange={e => setMaxPris(e.target.value)}
                        min="0"
                        className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                      />
                      <select
                        value={sortering}
                        onChange={e => setSortering(e.target.value)}
                        className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                      >
                        <option value="">Sortera efter...</option>
                        <option value="pris-asc">Pris: Lägsta först</option>
                        <option value="pris-desc">Pris: Högsta först</option>
                        <option value="namn">Namn: A-Ö</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Tjänstlista */}
                {tjanster.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Package className="w-8 h-8 text-gray-400" />
                    </div>
                    <h4 className="text-xl font-semibold text-gray-800 mb-2">
                      Inga tjänster tillgängliga
                    </h4>
                    <p className="text-gray-600">
                      Detta företag har inte lagt till några tjänster än.
                    </p>
                  </div>
                ) : filteredTj.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Search className="w-8 h-8 text-gray-400" />
                    </div>
                    <h4 className="text-xl font-semibold text-gray-800 mb-2">
                      Inga tjänster matchade dina filter
                    </h4>
                    <p className="text-gray-600 mb-4">
                      Prova att ändra dina sökkriterier
                    </p>
                    <button
                      onClick={clearFilters}
                      className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold flex items-center justify-center mx-auto gap-2"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Rensa filter
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
                    {filteredTj.map(t => (
                      <div key={t.id} className="border border-gray-200 rounded-xl p-6 hover:shadow-lg transition-all duration-200 bg-gradient-to-br from-white to-gray-50">
                        <div className="flex justify-between items-start mb-4">
                          <div className="flex-1 min-w-0">
                            <h4 className="text-xl font-bold text-gray-800 mb-3 break-words">
                              {sanitizeText(t.huvudtjanst) || 'Okänd tjänst'}
                            </h4>
                            {t.beskrivning && (
                              <p className="text-gray-600 mb-4 leading-relaxed">
                                {sanitizeText(t.beskrivning)}
                              </p>
                            )}
                            {t.undertjanster && Array.isArray(t.undertjanster) && t.undertjanster.length > 0 && (
                              <div className="mb-4">
                                <p className="text-sm font-medium text-gray-700 mb-3">
                                  Inkluderar:
                                </p>
                                <ul className="space-y-2">
                                  {t.undertjanster.slice(0, 3).map((u, idx) => (
                                    <li key={idx} className="flex items-center text-sm text-gray-600">
                                      <Check className="w-4 h-4 text-green-500 mr-2 flex-shrink-0" />
                                      <span>{sanitizeText(u.namn || u) || 'Okänd undertjänst'}</span>
                                    </li>
                                  ))}
                                  {t.undertjanster.length > 3 && (
                                    <li className="text-xs text-gray-500 ml-6">
                                      ...och {t.undertjanster.length - 3} till
                                    </li>
                                  )}
                                </ul>
                              </div>
                            )}
                          </div>
                          <div className="text-right ml-4 flex-shrink-0">
                            <div className="text-2xl lg:text-3xl font-bold text-green-600 mb-2">
                              {formatPrice(t.pris)}
                            </div>
                            {t.erbjudande && (
                              <span className="inline-block px-2 py-1 bg-red-100 text-red-800 text-xs font-bold rounded-full">
                                ERBJUDANDE
                              </span>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex flex-col sm:flex-row gap-3">
                          <button
                            onClick={() => navigate(`/foretag/${foretagsNamn}/kalender?serviceId=${t.id}`)}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 shadow-md"
                          >
                            <Calendar className="w-4 h-4" />
                            Välj tid
                          </button>
                          <button
                            onClick={() => addToCart(t)}
                            disabled={addingToCart === t.id}
                            className="px-4 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shadow-md"
                          >
                            {addingToCart === t.id ? (
                              <LoadingSpinner size="small" />
                            ) : (
                              <ShoppingCart className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {aktivFlik === 'recensioner' && (
              <div>
                {/* Header för recensioner */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-6 h-6 text-blue-600" />
                    <h3 className="text-2xl font-bold text-gray-800">Recensioner</h3>
                    <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">
                      {filteredRec.length} av {recensioner.length}
                    </span>
                  </div>
                  {(filterRating || sortOption !== 'latest') && (
                    <button
                      onClick={() => {
                        setFilterRating('');
                        setSortOption('latest');
                      }}
                      className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors text-sm"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Rensa filter
                    </button>
                  )}
                </div>

                {/* Filter för recensioner */}
                {recensioner.length > 0 && (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-6 mb-8">
                    <div className="flex items-center gap-2 mb-4">
                      <Filter className="w-5 h-5 text-gray-600" />
                      <h4 className="font-semibold text-gray-800">Filtrera recensioner</h4>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <select
                        value={filterRating}
                        onChange={e => setFilterRating(e.target.value)}
                        className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                      >
                        <option value="">Alla betyg</option>
                        {[5, 4, 3, 2, 1].map(n => (
                          <option key={n} value={n}>{n} stjärnor och uppåt</option>
                        ))}
                      </select>
                      <select
                        value={sortOption}
                        onChange={e => setSortOption(e.target.value)}
                        className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                      >
                        <option value="latest">Senaste först</option>
                        <option value="oldest">Äldsta först</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Recensionslista */}
                {recensioner.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <MessageSquare className="w-8 h-8 text-gray-400" />
                    </div>
                    <h4 className="text-xl font-semibold text-gray-800 mb-2">
                      Inga recensioner än
                    </h4>
                    <p className="text-gray-600">
                      Bli den första att lämna en recension för detta företag!
                    </p>
                  </div>
                ) : filteredRec.length === 0 ? (
                  <div className="text-center py-16">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Search className="w-8 h-8 text-gray-400" />
                    </div>
                    <h4 className="text-xl font-semibold text-gray-800 mb-2">
                      Inga recensioner matchade dina filter
                    </h4>
                    <p className="text-gray-600 mb-4">
                      Prova att ändra dina filterinställningar
                    </p>
                    <button
                      onClick={() => {
                        setFilterRating('');
                        setSortOption('latest');
                      }}
                      className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold flex items-center justify-center mx-auto gap-2"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Rensa filter
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {filteredRec.map(r => (
                      <div key={r.id} className="border border-gray-200 rounded-xl p-6 bg-gradient-to-br from-white to-gray-50">
                        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-4 gap-4">
                          <div className="flex-1">
                            <h5 className="font-semibold text-gray-800 mb-2">
                              {sanitizeText(r.kundNamn) || 'Anonym kund'}
                            </h5>
                            <div className="flex items-center gap-2">
                              <div className="flex">
                                {renderStars(r.stjärnor)}
                              </div>
                              <span className="text-sm text-gray-600 font-medium">
                                ({Number(r.stjärnor) || 0}/5)
                              </span>
                            </div>
                          </div>
                          <div className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                            {r.tidpunkt?.seconds 
                              ? new Date(r.tidpunkt.seconds * 1000).toLocaleDateString('sv-SE', {
                                  year: 'numeric',
                                  month: 'long',
                                  day: 'numeric'
                                })
                              : 'Okänt datum'
                            }
                          </div>
                        </div>
                        
                        {r.kommentar && (
                          <p className="text-gray-700 mb-4 italic leading-relaxed">
                            "{sanitizeText(r.kommentar)}"
                          </p>
                        )}
                        
                        {r.foretagsSvar && (
                          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <MessageSquare className="w-4 h-4 text-blue-600" />
                              <strong className="text-blue-800">
                                Svar från {sanitizeText(foretagsNamn)}:
                              </strong>
                            </div>
                            <p className="text-blue-700">{sanitizeText(r.foretagsSvar)}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {aktivFlik === 'om' && (
              <div>
                <div className="flex items-center gap-2 mb-6">
                  <Info className="w-6 h-6 text-blue-600" />
                  <h3 className="text-2xl font-bold text-gray-800">
                    Om {sanitizeText(foretagsNamn)}
                  </h3>
                </div>
                {info.beskrivning ? (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-6">
                    <p className="text-gray-700 leading-relaxed text-lg whitespace-pre-wrap">
                      {sanitizeText(info.beskrivning)}
                    </p>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Info className="w-8 h-8 text-gray-400" />
                    </div>
                    <p className="text-gray-500 text-lg">Ingen beskrivning tillgänglig.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}