import { useState, useMemo, useEffect } from 'react';
import { fuzzySearch, advancedServiceMatch, advancedEventMatch } from '../utils/fuzzySearch';
import { formatAddress } from '../utils/searchHelpers';
import { calculateDistance } from '../utils/haversine';

export const useSearchAndFilter = ({ 
  companies, 
  services, 
  availableServices, 
  availableEvents, 
  userLocation 
}) => {
  // Filter states
  const [queryText, setQueryText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [distanceFromMe, setDistanceFromMe] = useState('');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [weekendOnly, setWeekendOnly] = useState(false);
  const [weekdayOnly, setWeekdayOnly] = useState(false);
  const [timeRange, setTimeRange] = useState({ start: '', end: '' });
  const [priceRange, setPriceRange] = useState({ min: '', max: '' });
  const [minRating, setMinRating] = useState('');
  const [showOffers, setShowOffers] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  const [showAvailable, setShowAvailable] = useState(false);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [showResponsive, setShowResponsive] = useState(false);

  // Filtrera företag baserat på alla filter
  const filteredCompanies = useMemo(() => {
    return companies.filter(f => {
      // Förbättrad text-sökning
      if (queryText && queryText.length >= 2) {
        // Hitta företagets tjänster
        const companyServices = services.filter(service => 
          service.foretagsNamn === f.foretagsNamn || 
          service.foretagsID === f.id ||
          service.foretagsId === f.id
        );

        // Skapa sökfält som inkluderar både företagsinfo och tjänster
        const searchFields = [
          f.namn || '',
          f.description || '',
          f.kategorier?.join(' ') || '',
          formatAddress(f.address) || '',
          // Lägg till tjänstdata
          ...companyServices.map(service => service.huvudtjanst || ''),
          ...companyServices.map(service => service.beskrivning || ''),
          ...companyServices.map(service => service.kategori || ''),
          ...companyServices.map(service => service.undertjanst || '')
        ];
        
        // Testa både fuzzy och exakt matchning
        const hasMatch = searchFields.some(field => {
          if (!field || typeof field !== 'string') return false;
          
          // Enkel sökning först (måste innehålla söktermen)
          const simpleMatch = field.toLowerCase().includes(queryText.toLowerCase());
          
          // För korta söktermer (3 tecken eller mindre), använd BARA exakt matchning
          if (queryText.length <= 3) {
            return simpleMatch;
          }
          
          // Fuzzy search bara för längre termer och bara om exakt sökning misslyckades
          const fuzzyMatch = !simpleMatch ? fuzzySearch(field, queryText) : false;
          
          return simpleMatch || fuzzyMatch;
        });
        
        if (!hasMatch) return false;
      }

      // Kategori
      if (selectedCategory && !f.kategorier.includes(selectedCategory)) {
        return false;
      }

      // Stad (hantera både sträng och objekt)
      if (selectedCity) {
        const addressText = formatAddress(f.address);
        if (!addressText.toLowerCase().includes(selectedCity.toLowerCase())) {
          return false;
        }
      }

      // Postnummer (hantera både sträng och objekt)
      if (postalCode) {
        const addressText = formatAddress(f.address);
        if (!addressText.includes(postalCode)) {
          return false;
        }
      }

      // Avstånd från användare
      if (distanceFromMe && userLocation && f.lat && f.lng) {
        const distance = calculateDistance(userLocation.lat, userLocation.lng, f.lat, f.lng);
        const maxDistance = parseInt(distanceFromMe);
        if (distance > maxDistance) {
          return false;
        }
      }

      // Betyg
      if (minRating && f.rating < parseFloat(minRating)) {
        return false;
      }

      // Prisintervall
      if (priceRange.min && f.minPrice < parseFloat(priceRange.min)) {
        return false;
      }
      if (priceRange.max && f.maxPrice > parseFloat(priceRange.max)) {
        return false;
      }

      // Erbjudanden
      if (showOffers && !f.hasOffers) {
        return false;
      }

      // Bilduppladdning
      if (showPhotoUpload && !f.hasPhotoUpload) {
        return false;
      }

      // Svar på recensioner
      if (showResponsive && !f.hasResponsive) {
        return false;
      }

      // Lediga tider
      if (showAvailable && !f.isAvailable) {
        return false;
      }

      // Favoritmarkerade företag - denna logik kommer att hanteras i komponenten
      // if (showFavorites && !favorites.has(f.foretagsNamn)) {
      //   return false;
      // }

      return true;
    });
  }, [
    companies, 
    services, 
    queryText, 
    selectedCategory, 
    selectedCity, 
    postalCode, 
    distanceFromMe, 
    userLocation, 
    minRating, 
    priceRange, 
    showOffers, 
    showPhotoUpload, 
    showResponsive, 
    showAvailable, 
    showFavorites
  ]);

  // Filtrera tillgängliga tjänster baserat på sökterm
  const filteredServices = useMemo(() => {
    if (!queryText || queryText.length < 2) return [];
    
    return availableServices.filter(service => {
      const searchFields = [
        service.huvudtjanst || '',
        service.beskrivning || '',
        service.kategori || '',
        service.foretagsNamn || ''
      ];
      
      return searchFields.some(field => advancedServiceMatch(field, queryText));
    });
  }, [availableServices, queryText]);

  // Filtrera tillgängliga kalenderhändelser baserat på sökterm
  const filteredEvents = useMemo(() => {
    if (!queryText || queryText.length < 2) return [];
    
    return availableEvents.filter(event => {
      const searchFields = [
        event.title || '',
        event.description || '',
        // Lägg till företagsnamn om det finns serviceIds
        ...(event.serviceIds && event.serviceIds.length > 0 ? 
            event.serviceIds.map(serviceId => {
              const service = services.find(s => s.id === serviceId);
              return service?.foretagsNamn || '';
            }) : [])
      ];
      
      return searchFields.some(field => advancedEventMatch(field, queryText));
    });
  }, [availableEvents, queryText, services]);

  // Rensa alla filter
  const clearAllFilters = () => {
    setSelectedCategory('');
    setSelectedCity('');
    setPostalCode('');
    setDistanceFromMe('');
    setDateRange({ start: '', end: '' });
    setWeekendOnly(false);
    setWeekdayOnly(false);
    setTimeRange({ start: '', end: '' });
    setPriceRange({ min: '', max: '' });
    setMinRating('');
    setShowOffers(false);
    setShowFavorites(false);
    setShowAvailable(false);
    setShowPhotoUpload(false);
    setShowResponsive(false);
  };

  return {
    // States
    queryText,
    setQueryText,
    selectedCategory,
    setSelectedCategory,
    selectedCity,
    setSelectedCity,
    postalCode,
    setPostalCode,
    distanceFromMe,
    setDistanceFromMe,
    dateRange,
    setDateRange,
    weekendOnly,
    setWeekendOnly,
    weekdayOnly,
    setWeekdayOnly,
    timeRange,
    setTimeRange,
    priceRange,
    setPriceRange,
    minRating,
    setMinRating,
    showOffers,
    setShowOffers,
    showFavorites,
    setShowFavorites,
    showAvailable,
    setShowAvailable,
    showPhotoUpload,
    setShowPhotoUpload,
    showResponsive,
    setShowResponsive,
    
    // Filtered results
    filteredCompanies,
    filteredServices,
    filteredEvents,
    
    // Actions
    clearAllFilters
  };
}; 