import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import Header from '../components/Header';
import LoadingSpinner from '../components/LoadingSpinner';
import { useToast } from '../context/ToastProvider';
import { useKundvagn } from '../context/KundvagnContext';
import SearchInput from '../components/SearchInput';
import { filterServicesForCustomers } from '../utils/serviceUtils';
import { 
  Search, 
  Filter, 
  MapPin, 
  Building2, 
  ShoppingCart, 
  Eye, 
  Tag, 
  Check,
  RefreshCw,
  Sparkles,
  AlertCircle,
  Package
} from 'lucide-react';

// Utility function för säker texthantering
const sanitizeText = (text) => {
  if (!text) return '';
  return text.toString().replace(/<[^>]*>/g, '').trim();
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

export default function ServicesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { addItem } = useKundvagn();

  // State management
  const [services, setServices] = useState([]);
  const [availableServices, setAvailableServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [minPris, setMinPris] = useState('');
  const [maxPris, setMaxPris] = useState('');
  const [sortOption, setSortOption] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [addingToCart, setAddingToCart] = useState(null);

  // ✅ FIXAT: Enhanced data fetching med konsekvent toast-användning
  useEffect(() => {
    setLoading(true);
    setError(null);
    
    const q = query(collection(db, 'foretagTjanster'));
    
    const unsubscribe = onSnapshot(
      q,
      {
        next: (snap) => {
          try {
            const data = snap.docs.map(d => ({ 
              id: d.id, 
              ...d.data(),
              // Lägg till säkra fallbacks
              huvudtjanst: sanitizeText(d.data().huvudtjanst) || 'Okänd tjänst',
              foretagsNamn: sanitizeText(d.data().foretagsNamn) || 'Okänt företag',
              beskrivning: sanitizeText(d.data().beskrivning) || '',
              pris: Number(d.data().pris) || 0
            }));
            
            setServices(data);
            setError(null);
            
            // Analytics
            if (window.gtag) {
              window.gtag('event', 'services_loaded', {
                service_count: data.length,
                page_location: window.location.href
              });
            }
          } catch (err) {
            console.error('Data processing error:', err);
            toast.error('Kunde inte bearbeta tjänstdata');
          } finally {
            setLoading(false);
          }
        },
        error: (err) => {
          console.error('Services fetch error:', err);
          toast.error('Kunde inte hämta tjänster från databasen');
          setLoading(false);
        }
      }
    );

    return () => unsubscribe();
  }, [toast]); // ✅ FIXAT: Uppdaterad dependency

  // Filtrera tjänster för kunder (ta bort förfallna och bokade)
  useEffect(() => {
    const applyCustomerFiltering = async () => {
      if (!services.length) {
        setAvailableServices([]);
        return;
      }
      
      try {
        const filtered = await filterServicesForCustomers(services);
        setAvailableServices(filtered);
      } catch (error) {
        console.error('Error filtering services for customers:', error);
        setAvailableServices(services); // Fallback till ofiltrerade tjänster
      }
    };
    
    applyCustomerFiltering();
  }, [services]);

  // ✅ FIXAT: Enhanced addToCart med konsekvent toast-användning
  const addToCart = useCallback(async (service) => {
    if (!service || addingToCart === service.id) return;
    
    if (!user) {
      toast.error('Du måste vara inloggad för att lägga till tjänster'); // ✅ FIXAT
      navigate('/login');
      return;
    }
    
    setAddingToCart(service.id);
    
    try {
      const cartItem = {
        id: service.id,
        titel: sanitizeText(service.huvudtjanst) || 'Okänd tjänst',
        foretagsNamn: sanitizeText(service.foretagsNamn) || 'Okänt företag',
        pris: Number(service.pris) || 0,
        finalPrice: Number(service.pris) || 0,
        cartId: `${service.id}-${Date.now()}`,
        typ: 'tjanst',
        beskrivning: sanitizeText(service.beskrivning) || '',
        kategori: sanitizeText(service.kategori) || 'Okategoriserad',
        addedAt: new Date().toISOString(),
        // Extra metadata
        foretagsEmail: service.foretagsEmail || '',
        foretagsPlats: service.plats || service.ort || ''
      };

      const success = addItem(cartItem);
      
      if (success) {
        toast.success(`"${cartItem.titel}" tillagd i kundvagnen!`); // ✅ FIXAT
        
        // Enhanced Analytics
        if (window.gtag) {
          window.gtag('event', 'add_to_cart', {
            currency: 'SEK',
            value: cartItem.pris,
            items: [{
              item_id: service.id,
              item_name: service.huvudtjanst,
              category: service.kategori || 'uncategorized',
              quantity: 1,
              price: cartItem.pris
            }]
          });
        }
      } else {
        toast.error('Kunde inte lägga till tjänsten i kundvagn'); // ✅ FIXAT
      }
    } catch (error) {
      console.error('Error adding to cart:', error);
      toast.error('Ett fel uppstod vid tillägg till kundvagn'); // ✅ FIXAT
    } finally {
      setTimeout(() => setAddingToCart(null), 500);
    }
  }, [addingToCart, addItem, toast, user, navigate]); // ✅ FIXAT: Uppdaterad dependency

  // Prisformatering
  const formatPrice = useCallback((price) => {
    const numPrice = Number(price);
    if (!numPrice || numPrice === 0) return 'Gratis';
    
    return new Intl.NumberFormat('sv-SE', {
      style: 'currency',
      currency: 'SEK',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(numPrice);
  }, []);

  // Unika kategorier med säkrare hantering
  const getUniqueCategories = useCallback(() => {
    const categories = services
      .map(s => sanitizeText(s.kategori))
      .filter(Boolean)
      .filter(cat => cat.trim().length > 0);
    return [...new Set(categories)].sort();
  }, [services]);

  // Unika platser
  const getUniqueLocations = useCallback(() => {
    const locations = services
      .map(s => sanitizeText(s.plats || s.ort))
      .filter(Boolean)
      .filter(loc => loc.trim().length > 0);
    return [...new Set(locations)].sort();
  }, [services]);

  // Skapa förslag-data från tjänster
  const suggestionData = useMemo(() => {
    const companies = [];
    const categories = [];
    const serviceNames = [];
    const cities = [];

    services.forEach(service => {
      // Företag
      if (service.foretagsNamn && !companies.find(c => c.namn === service.foretagsNamn)) {
        companies.push({ namn: service.foretagsNamn });
      }
      
      // Kategorier
      const category = sanitizeText(service.kategori);
      if (category && !categories.includes(category)) {
        categories.push(category);
      }
      
      // Tjänstnamn
      const serviceName = sanitizeText(service.huvudtjanst);
      if (serviceName && !serviceNames.includes(serviceName)) {
        serviceNames.push(serviceName);
      }
      
      // Städer/platser
      const city = sanitizeText(service.plats || service.ort);
      if (city && !cities.includes(city)) {
        cities.push(city);
      }
    });

    return { 
      companies, 
      categories: [...categories, ...serviceNames], // Kombinera kategorier och tjänstnamn
      cities 
    };
  }, [services]);

  // Filtrerade tillgängliga tjänster med bättre prestanda
  const filteredServices = useMemo(() => {
    if (!Array.isArray(availableServices)) return [];
    
    return availableServices
      .filter(service => {
        // Förbättrad textmatchning med fuzzy search
        const matchesSearch = !searchTerm || searchTerm.length < 2 || [
          sanitizeText(service.huvudtjanst),
          sanitizeText(service.beskrivning),
          sanitizeText(service.foretagsNamn),
          sanitizeText(service.kategori)
        ].some(field => fuzzySearch(field, searchTerm));
        
        const matchesCategory = selectedCategory === 'all' || 
          sanitizeText(service.kategori) === selectedCategory;
        
        const price = Number(service.pris) || 0;
        const matchesMinPrice = !minPris || price >= Number(minPris);
        const matchesMaxPrice = !maxPris || price <= Number(maxPris);
        
        const location = sanitizeText(service.plats || service.ort);
        const matchesLocation = selectedLocation === 'all' || location === selectedLocation;
        
        return matchesSearch && matchesCategory && matchesMinPrice && 
               matchesMaxPrice && matchesLocation;
      })
      .sort((a, b) => {
        const priceA = Number(a.pris) || 0;
        const priceB = Number(b.pris) || 0;
        
        switch (sortOption) {
          case 'price-asc':
            return priceA - priceB;
          case 'price-desc':
            return priceB - priceA;
          case 'name':
            return sanitizeText(a.huvudtjanst).localeCompare(sanitizeText(b.huvudtjanst));
          case 'company':
            return sanitizeText(a.foretagsNamn).localeCompare(sanitizeText(b.foretagsNamn));
          default:
            return 0;
        }
      });
  }, [availableServices, searchTerm, selectedCategory, minPris, maxPris, selectedLocation, sortOption]);

  // Rensa filter
  const clearFilters = useCallback(() => {
    setSearchTerm('');
    setSelectedCategory('all');
    setSelectedLocation('all');
    setMinPris('');
    setMaxPris('');
    setSortOption('');
  }, []);

  // Loading state
  if (loading) {
    return (
      <div className="page-container">
        
        <div className="container mx-auto p-6 flex items-center justify-center min-h-[60vh]">
          <div className="text-center bg-white rounded-2xl p-8 shadow-xl border border-gray-100">
            <LoadingSpinner size="large" />
            <p className="mt-4 text-gray-600 font-medium">Laddar tjänster...</p>
            <p className="text-sm text-gray-500 mt-2">Hämtar alla tillgängliga tjänster</p>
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
          <div className="max-w-md w-full bg-white rounded-2xl p-8 shadow-xl text-center border border-gray-100">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-2xl font-bold text-red-800 mb-2">Kunde inte ladda tjänster</h2>
            <p className="text-red-600 mb-6">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold"
            >
              Försök igen
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      
      <div className="container mx-auto p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="bg-white rounded-2xl shadow-xl p-8 mb-6 border border-gray-100">
            <div className="text-center mb-8">
              <div className="icon-badge mx-auto mb-6">
                <Sparkles className="w-10 h-10 text-white" />
              </div>
                              <h1 className="text-4xl md:text-5xl font-bold text-gradient mb-4">
                Alla tjänster
              </h1>
              <p className="text-gray-600 text-lg max-w-2xl mx-auto">
                Upptäck och boka professionella tjänster från verifierade företag
              </p>
              {services.length > 0 && (
                <div className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                  <Package className="w-4 h-4" />
                  {services.length} tjänster tillgängliga
                </div>
              )}
            </div>

            {/* Sök och filter */}
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-6">
              <div className="flex items-center gap-2 mb-6">
                <Filter className="w-5 h-5 text-gray-600" />
                <h3 className="font-semibold text-gray-800">Filtrera tjänster</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
                <div className="md:col-span-2">
                  <SearchInput
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Sök tjänster, företag, kategorier..."
                    companies={suggestionData.companies}
                    services={services}
                    categories={suggestionData.categories}
                    cities={suggestionData.cities}
                    className="w-full"
                  />
                </div>
                
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                >
                  <option value="all">Alla kategorier</option>
                  {getUniqueCategories().map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>

                <select
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                >
                  <option value="all">Alla platser</option>
                  {getUniqueLocations().map(loc => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>

                <input
                  type="number"
                  placeholder="Min pris (kr)"
                  value={minPris}
                  onChange={(e) => setMinPris(e.target.value)}
                  min="0"
                  className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />

                <input
                  type="number"
                  placeholder="Max pris (kr)"
                  value={maxPris}
                  onChange={(e) => setMaxPris(e.target.value)}
                  min="0"
                  className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                />
              </div>

              <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                <select
                  value={sortOption}
                  onChange={(e) => setSortOption(e.target.value)}
                  className="border border-gray-300 rounded-lg px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                >
                  <option value="">Sortera...</option>
                  <option value="price-asc">Pris: Lägsta först</option>
                  <option value="price-desc">Pris: Högsta först</option>
                  <option value="name">Namn: A-Ö</option>
                  <option value="company">Företag: A-Ö</option>
                </select>

                <div className="flex items-center gap-4">
                  <div className="text-sm text-gray-600 bg-white px-3 py-2 rounded-lg border">
                    Visar {filteredServices.length} av {availableServices.length} tillgängliga tjänster
                  </div>
                  {(searchTerm || selectedCategory !== 'all' || selectedLocation !== 'all' || minPris || maxPris || sortOption) && (
                    <button
                      onClick={clearFilters}
                      className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Rensa filter
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Tjänstlista */}
          {filteredServices.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-xl p-12 text-center border border-gray-100">
              <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Search className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-2xl font-bold text-gray-800 mb-4">
                Inga tjänster hittades
              </h3>
              <p className="text-gray-600 mb-8 max-w-md mx-auto">
                Prova att ändra dina sökfilter eller sök efter något annat
              </p>
              <button
                onClick={clearFilters}
                className="px-8 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold flex items-center justify-center mx-auto gap-2 shadow-lg"
              >
                <RefreshCw className="w-5 h-5" />
                Rensa alla filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredServices.map(service => (
                <div key={service.id} className="bg-white rounded-2xl shadow-xl overflow-hidden hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100">
                  <div className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-xl font-bold text-gray-800 mb-2 break-words">
                          {sanitizeText(service.huvudtjanst)}
                        </h3>
                        <div className="flex items-center gap-2 text-blue-600 mb-3">
                          <Building2 className="w-4 h-4 flex-shrink-0" />
                          <span className="font-medium truncate">{sanitizeText(service.foretagsNamn)}</span>
                        </div>
                      </div>
                      
                    </div>

                    {(service.plats || service.ort) && (
                      <div className="flex items-center text-sm text-gray-600 mb-4">
                        <MapPin className="w-4 h-4 mr-2 flex-shrink-0" />
                        <span className="truncate">{sanitizeText(service.plats || service.ort)}</span>
                      </div>
                    )}

                    {service.beskrivning && (
                      <p className="text-gray-600 text-sm mb-4 leading-relaxed line-clamp-3">
                        {sanitizeText(service.beskrivning)}
                      </p>
                    )}

                    {service.undertjanster && Array.isArray(service.undertjanster) && service.undertjanster.length > 0 && (
                      <div className="mb-6">
                        <p className="text-sm font-medium text-gray-700 mb-3">Inkluderar:</p>
                        <ul className="text-sm text-gray-600 space-y-2">
                          {service.undertjanster.slice(0, 2).map((u, idx) => (
                            <li key={idx} className="flex items-center">
                              <Check className="w-4 h-4 text-green-500 mr-2 flex-shrink-0" />
                              <span className="truncate">{sanitizeText(u.namn || u)}</span>
                            </li>
                          ))}
                          {service.undertjanster.length > 2 && (
                            <li className="text-gray-500 text-xs ml-6">
                              ...och {service.undertjanster.length - 2} till
                            </li>
                          )}
                        </ul>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                      <div>
                        <div className="text-2xl font-bold text-green-600">
                          {formatPrice(service.pris)}
                        </div>
                        <div className="text-xs text-gray-500">
                          {service.inkluderarMoms !== false ? 'Inkl. moms' : 'Exkl. moms'}
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={() => navigate(`/katalog/${encodeURIComponent(service.foretagsNamn)}`)}
                          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-medium shadow-md"
                        >
                          <Eye className="w-4 h-4" />
                          Visa mer
                        </button>
                        <button
                          onClick={() => addToCart(service)}
                          disabled={addingToCart === service.id}
                          className="px-4 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center shadow-md"
                        >
                          {addingToCart === service.id ? (
                            <LoadingSpinner size="small" />
                          ) : (
                            <ShoppingCart className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}