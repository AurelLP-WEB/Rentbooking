import React, { useState, useEffect, useRef, useMemo } from 'react';
import { SlidersHorizontal, Map, ChevronDown, List, Filter } from 'lucide-react';
import { collection, query, where, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import OSMMap from '../components/OSMMap';
import { useNavigate } from 'react-router-dom';
import LocationPermission from '../components/LocationPermission';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import SearchInput from '../components/SearchInput';
import { filterServicesForCustomers, filterEventsForCustomers } from '../utils/serviceUtils';

// Hooks
import { useSearchAndFilter } from '../hooks/useSearchAndFilter';
import { useSortAndPagination } from '../hooks/useSortAndPagination';

// Components
import FilterPanel from '../components/search/FilterPanel';
import { EventItem, ServiceItem, CompanyItem } from '../components/search/SearchResultItem';

// Utils and constants
import { formatAddress, createMapMarkers, calculateMapCenter } from '../utils/searchHelpers';
import { SORT_OPTIONS, CATEGORIES, SWEDISH_CITIES } from '../constants/searchConstants';

export default function SearchPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  
  // States
  const [companies, setCompanies] = useState([]);
  const [services, setServices] = useState([]);
  const [availableServices, setAvailableServices] = useState([]);
  const [events, setEvents] = useState([]);
  const [availableEvents, setAvailableEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showSort, setShowSort] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [favorites, setFavorites] = useState(new Set());
  const [favoriteLoading, setFavoriteLoading] = useState(new Set());
  const [userLocation, setUserLocation] = useState(null);
  
  const sortRef = useRef();
  const filterRef = useRef();

  // Custom hooks
  const searchAndFilter = useSearchAndFilter({
    companies,
    services,
    availableServices,
    availableEvents,
    userLocation
  });

  // Apply favorite filter to companies from hook
  const filteredCompaniesWithFavorites = useMemo(() => {
    return searchAndFilter.filteredCompanies.filter(f => {
      if (searchAndFilter.showFavorites && !favorites.has(f.foretagsNamn)) {
        return false;
      }
      return true;
    });
  }, [searchAndFilter.filteredCompanies, searchAndFilter.showFavorites, favorites]);

  const sortAndPagination = useSortAndPagination({
    filteredCompanies: filteredCompaniesWithFavorites,
    userLocation,
    queryText: searchAndFilter.queryText,
    selectedCategory: searchAndFilter.selectedCategory,
    selectedCity: searchAndFilter.selectedCity,
    postalCode: searchAndFilter.postalCode,
    distanceFromMe: searchAndFilter.distanceFromMe,
    minRating: searchAndFilter.minRating,
    priceRange: searchAndFilter.priceRange,
    showOffers: searchAndFilter.showOffers,
    showFavorites: searchAndFilter.showFavorites,
    showPhotoUpload: searchAndFilter.showPhotoUpload,
    showResponsive: searchAndFilter.showResponsive,
    showAvailable: searchAndFilter.showAvailable
  });
  // Hämta användarens position
  const handleLocationUpdate = (location) => {
    setUserLocation(location);
  };

  // Scrolla till toppen när sidan laddas
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Hämta användarens favoriter
  useEffect(() => {
    if (!user?.uid) {
      setFavorites(new Set());
      return;
    }

    const favoritesQuery = query(
      collection(db, 'favoriter'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      favoritesQuery,
      (snapshot) => {
        const favoriteSet = new Set();
        snapshot.docs.forEach(doc => {
          const data = doc.data();
          favoriteSet.add(data.foretagsNamn);
        });
        setFavorites(favoriteSet);
      },
      (error) => {
        console.error('Fel vid hämtning av favoriter:', error);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // Toggle favorit funktion
  const toggleFavorite = async (company) => {
    if (!user?.uid) {
      toast.error('Du måste vara inloggad för att lägga till favoriter');
      navigate('/login');
      return;
    }

    if (favoriteLoading.has(company.foretagsNamn)) return;

    setFavoriteLoading(prev => new Set(prev).add(company.foretagsNamn));

    try {
      const favoriteRef = doc(db, 'favoriter', `${user.uid}_${company.foretagsNamn}`);
      
      if (favorites.has(company.foretagsNamn)) {
        await deleteDoc(favoriteRef);
        toast.success(`${company.namn} borttagen från favoriter`);
      } else {
        const favData = {
          userId: user.uid,
          foretagsNamn: company.foretagsNamn,
          foretagId: company.id,
          loggaURL: company.image,
          kategori: company.kategorier?.[0] || '',
          plats: company.address || 'Plats okänd',
          createdAt: new Date().toISOString()
        };
        
        await setDoc(favoriteRef, favData);
        toast.success(`${company.namn} tillagd i favoriter`);
      }
    } catch (error) {
      console.error('Fel vid favorit-toggle:', error);
      toast.error('Kunde inte uppdatera favoriter');
    } finally {
      setFavoriteLoading(prev => {
        const newSet = new Set(prev);
        newSet.delete(company.foretagsNamn);
        return newSet;
      });
    }
  };

  // Hämta företag
  useEffect(() => {
    setLoading(true);
    setError(null);
    const q = query(
      collection(db, 'foretagsProfil'),
      where('godkand', '==', true)
    );
    const unsub = onSnapshot(q,
      snap => {
        const list = snap.docs.map(d => ({
          id: d.id,
          ...d.data(),
          namn: d.data().foretagsNamn || d.data().namn || 'Företag',
          foretagsNamn: d.data().foretagsNamn || d.data().namn || 'Företag',
          image: d.data().loggaURL || d.data().logotypURL || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(d.data().foretagsNamn || d.data().namn || 'Företag'),
          rating: d.data().medelbetyg || d.data().betyg || 0,
          address: formatAddress(d.data().adress),
          description: d.data().beskrivning || '',
          createdAt: d.data().createdAt ? (d.data().createdAt.seconds ? new Date(d.data().createdAt.seconds * 1000) : new Date(d.data().createdAt)) : null,
          kategorier: Array.isArray(d.data().kategorier) ? d.data().kategorier : [],
          lat: d.data().lat || d.data().koordinater?.lat || null,
          lng: d.data().lng || d.data().koordinater?.lng || null,
          minPrice: d.data().minPrice || Math.floor(Math.random() * 200) + 100,
          maxPrice: d.data().maxPrice || Math.floor(Math.random() * 500) + 300,
          hasOffers: d.data().hasOffers || Math.random() > 0.7,
          hasPhotoUpload: d.data().hasPhotoUpload || Math.random() > 0.6,
          hasResponsive: d.data().hasResponsive || Math.random() > 0.8,
          isAvailable: d.data().isAvailable !== false,
        }));
        setCompanies(list);
        setLoading(false);
      },
      err => {
        setError('Kunde inte ladda företag');
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Hämta tjänster
  useEffect(() => {
    const servicesQuery = query(collection(db, 'foretagTjanster'));
    const unsubServices = onSnapshot(servicesQuery,
      snap => {
        const servicesList = snap.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
        setServices(servicesList);
      },
      err => {
        console.error('Kunde inte ladda tjänster:', err);
      }
    );
    return () => unsubServices();
  }, []);

  // Filtrera tjänster för kunder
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
        setAvailableServices(services);
      }
    };
    
    applyCustomerFiltering();
  }, [services]);

  // Hämta kalenderhändelser
  useEffect(() => {
    const eventsQuery = query(collection(db, 'foretagKalender'));
    const unsubEvents = onSnapshot(eventsQuery,
      snap => {
        const eventsList = snap.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
        setEvents(eventsList);
      },
      err => {
        console.error('Kunde inte ladda kalenderhändelser:', err);
      }
    );
    return () => unsubEvents();
  }, []);

  // Filtrera kalenderhändelser för kunder
  useEffect(() => {
    if (!events.length) {
      setAvailableEvents([]);
      return;
    }
    
    const filtered = filterEventsForCustomers(events);
    setAvailableEvents(filtered);
  }, [events]);

  // Click outside handlers
  useEffect(() => {
    if (!showSort) return;
    function handleClick(e) {
      if (sortRef.current && !sortRef.current.contains(e.target)) {
        setShowSort(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showSort]);

  useEffect(() => {
    if (!showFilter) return;
    function handleClick(e) {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setShowFilter(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showFilter]);



  // Create map data
  const mapMarkers = createMapMarkers(sortAndPagination.visible);
  const mapCenter = calculateMapCenter(sortAndPagination.visible);

  return (
    <div className="bg-gray-50 min-h-screen pb-8">
      <div className="max-w-3xl mx-auto px-4 pt-6">
        <LocationPermission onLocationUpdate={handleLocationUpdate} />
        
        {/* Sökfält */}
        <div className="mb-4 flex flex-col items-center">
          <SearchInput
            value={searchAndFilter.queryText}
            onChange={e => searchAndFilter.setQueryText(e.target.value)}
            placeholder="Vad vill du boka?"
            companies={companies}
            services={services}
            categories={[...new Set([...CATEGORIES, ...services.map(s => s.huvudtjanst).filter(Boolean)])].sort()}
            cities={SWEDISH_CITIES}
            className="w-full"
          />
        </div>

        {/* Knappar */}
        <div className="flex gap-2 mb-6 justify-center">
          <div className="relative" ref={sortRef}>
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-full border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-medium shadow-sm"
              onClick={() => setShowSort(s => !s)}
            >
              <SlidersHorizontal className="w-5 h-5" /> Sortera <ChevronDown className="w-4 h-4" />
            </button>
            {showSort && (
              <div className="absolute left-0 mt-2 w-44 bg-white border border-gray-200 rounded-xl shadow-lg z-20">
                {SORT_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    className={`w-full text-left px-4 py-2 hover:bg-blue-50 ${sortAndPagination.sortOption === opt.value ? 'text-blue-600 font-semibold' : 'text-gray-800'}`}
                    onClick={() => { sortAndPagination.setSortOption(opt.value); setShowSort(false); }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative" ref={filterRef}>
            <button
              className={`flex items-center gap-2 px-4 py-2 rounded-full border font-medium shadow-sm ${
                (searchAndFilter.selectedCategory || searchAndFilter.selectedCity || searchAndFilter.postalCode || searchAndFilter.distanceFromMe || searchAndFilter.minRating || searchAndFilter.priceRange.min || searchAndFilter.priceRange.max || searchAndFilter.showOffers || searchAndFilter.showPhotoUpload || searchAndFilter.showResponsive || searchAndFilter.showAvailable)
                  ? 'bg-blue-500 text-white border-blue-500 hover:bg-blue-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
              }`}
              onClick={() => setShowFilter(s => !s)}
            >
              <Filter className="w-5 h-5" /> Filter <ChevronDown className="w-4 h-4" />
            </button>
            <FilterPanel 
              showFilter={showFilter}
              filterRef={filterRef}
              {...searchAndFilter}
            />
          </div>

          <button 
            className={`flex items-center gap-2 px-4 py-2 rounded-full border font-medium shadow-sm ${
              showMap 
                ? 'bg-blue-500 text-white border-blue-500 hover:bg-blue-600' 
                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
            }`}
            onClick={() => setShowMap(s => !s)}
          >
            {showMap ? <List className="w-5 h-5" /> : <Map className="w-5 h-5" />}
            {showMap ? 'Lista' : 'Karta'}
          </button>
        </div>

        {/* Visa karta eller lista */}
        {showMap ? (
          <div className="bg-white rounded-2xl shadow overflow-hidden">
            <OSMMap
              center={mapCenter}
              zoom={10}
              height="500px"
              markers={mapMarkers}
              enableGeolocation={true}
              onMarkerClick={(marker) => {
                const company = sortAndPagination.visible.find(f => f.id === marker.id);
                if (company) {
                  navigate(`/foretag/${company.foretagsNamn}`);
                }
              }}
            />
          </div>
        ) : (
          <>
            {/* Lista med tjänster (när man söker) eller företag */}
            <div className="space-y-6">
              {loading ? (
                <div className="text-center text-gray-500 py-12">Laddar...</div>
              ) : error ? (
                <div className="text-center text-red-500 py-12">{error}</div>
              ) : searchAndFilter.queryText && searchAndFilter.queryText.length >= 2 ? (
                // Visa tjänster OCH kalenderhändelser när användaren söker
                searchAndFilter.filteredServices.length === 0 && searchAndFilter.filteredEvents.length === 0 ? (
                  <div className="text-center text-gray-500 py-12">
                    Inga tjänster eller lediga tider matchar din sökning "{searchAndFilter.queryText}".
                  </div>
                ) : (
                  <>
                    {/* Visa kalenderhändelser först */}
                    {searchAndFilter.filteredEvents.map(event => (
                      <EventItem
                        key={`event-${event.id}`}
                        event={event}
                        services={services}
                        onNavigate={navigate}
                      />
                    ))}
                    
                    {/* Visa tjänster efter kalenderhändelser */}
                    {searchAndFilter.filteredServices.map(service => (
                      <ServiceItem
                        key={service.id}
                        service={service}
                        onNavigate={navigate}
                      />
                    ))}
                  </>
                )
              ) : (
                // Visa företag när användaren inte söker
                sortAndPagination.visible.length === 0 ? (
                  <div className="text-center text-gray-500 py-12">Inga företag hittades.</div>
                ) : (
                  sortAndPagination.visible.map(company => (
                    <CompanyItem
                      key={company.id}
                      company={company}
                      favorites={favorites}
                      favoriteLoading={favoriteLoading}
                      onToggleFavorite={toggleFavorite}
                    />
                  ))
                )
              )}
            </div>
            
            {/* Paginering */}
            {sortAndPagination.totalPages > 1 && (
              <div className="flex justify-center items-center gap-4 mt-8">
                <button
                  onClick={sortAndPagination.handlePrev}
                  disabled={sortAndPagination.page === 1}
                  className="px-4 py-2 rounded-full border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-medium shadow-sm disabled:opacity-50"
                >
                  Föregående
                </button>
                <span className="text-gray-700 font-medium">
                  {sortAndPagination.page} av {sortAndPagination.totalPages}
                </span>
                <button
                  onClick={sortAndPagination.handleNext}
                  disabled={sortAndPagination.page === sortAndPagination.totalPages}
                  className="px-4 py-2 rounded-full border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-medium shadow-sm disabled:opacity-50"
                >
                  Nästa
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
} 