import { useState, useMemo, useEffect } from 'react';
import { calculateDistance } from '../utils/haversine';
import { PER_PAGE } from '../constants/searchConstants';

export const useSortAndPagination = ({ 
  filteredCompanies, 
  userLocation,
  queryText,
  sortOption: initialSortOption = '',
  selectedCategory,
  selectedCity,
  postalCode,
  distanceFromMe,
  minRating,
  priceRange,
  showOffers,
  showFavorites,
  showPhotoUpload,
  showResponsive,
  showAvailable
}) => {
  const [page, setPage] = useState(1);
  const [sortOption, setSortOption] = useState(initialSortOption);

  // Sortering
  const sorted = useMemo(() => {
    return [...filteredCompanies].sort((a, b) => {
      if (sortOption === 'name') return a.namn.localeCompare(b.namn, 'sv-SE');
      if (sortOption === 'rating') return (b.rating || 0) - (a.rating || 0);
      if (sortOption === 'newest') {
        if (a.createdAt && b.createdAt) return b.createdAt - a.createdAt;
        return 0;
      }
      if (sortOption === 'distance' && userLocation && a.lat && b.lat) {
        const distA = calculateDistance(userLocation.lat, userLocation.lng, a.lat, a.lng);
        const distB = calculateDistance(userLocation.lat, userLocation.lng, b.lat, b.lng);
        return distA - distB;
      }
      if (sortOption === 'price') {
        return (a.minPrice || 0) - (b.minPrice || 0);
      }
      return 0;
    });
  }, [filteredCompanies, sortOption, userLocation]);

  // Pagination
  const totalPages = Math.ceil(sorted.length / PER_PAGE);
  const visible = useMemo(() => {
    return sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  }, [sorted, page]);

  const handleNext = () => setPage(p => Math.min(p + 1, totalPages));
  const handlePrev = () => setPage(p => Math.max(p - 1, 1));

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [
    queryText, 
    sortOption, 
    selectedCategory, 
    selectedCity, 
    postalCode, 
    distanceFromMe, 
    minRating, 
    priceRange, 
    showOffers, 
    showFavorites, 
    showPhotoUpload, 
    showResponsive, 
    showAvailable
  ]);

  return {
    // Pagination
    page,
    setPage,
    totalPages,
    visible,
    handleNext,
    handlePrev,
    
    // Sorting
    sortOption,
    setSortOption,
    sorted
  };
}; 