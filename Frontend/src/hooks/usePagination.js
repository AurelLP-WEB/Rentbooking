import { useState, useCallback } from 'react';

/**
 * Återanvändbar hook för paginering av Firestore data
 * @param {number} defaultPageSize - Standard antal objekt per sida (default 50)
 * @returns {object} Pagination state och kontroller
 */
export const usePagination = (defaultPageSize = 50) => {
  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: defaultPageSize,
    totalItems: 0,
    hasNextPage: false,
    hasPrevPage: false,
    lastDocCache: new Map(), // Cache för lastDoc för varje sida
    loading: false
  });

  // Uppdatera pagination state
  const updatePagination = useCallback((updates) => {
    setPagination(prev => ({ ...prev, ...updates }));
  }, []);

  // Gå till nästa sida
  const goToNextPage = useCallback(() => {
    if (pagination.hasNextPage) {
      setPagination(prev => ({
        ...prev,
        currentPage: prev.currentPage + 1
      }));
    }
  }, [pagination.hasNextPage]);

  // Gå till föregående sida
  const goToPrevPage = useCallback(() => {
    if (pagination.hasPrevPage) {
      setPagination(prev => ({
        ...prev,
        currentPage: prev.currentPage - 1
      }));
    }
  }, [pagination.hasPrevPage]);

  // Gå till specifik sida
  const goToPage = useCallback((page) => {
    if (page >= 1 && page !== pagination.currentPage) {
      setPagination(prev => ({
        ...prev,
        currentPage: page
      }));
    }
  }, [pagination.currentPage]);

  // Ändra sidstorlek
  const changePageSize = useCallback((newSize) => {
    setPagination(prev => ({
      ...prev,
      pageSize: newSize,
      currentPage: 1, // Återställ till första sidan
      lastDocCache: new Map() // Rensa cache
    }));
  }, []);

  // Sätt lastDoc för en specifik sida i cachen
  const setLastDocForPage = useCallback((page, lastDoc) => {
    setPagination(prev => {
      const newCache = new Map(prev.lastDocCache);
      if (lastDoc) {
        newCache.set(page, lastDoc);
      } else {
        newCache.delete(page);
      }
      return {
        ...prev,
        lastDocCache: newCache
      };
    });
  }, []);

  // Hämta lastDoc för en specifik sida
  const getLastDocForPage = useCallback((page) => {
    return pagination.lastDocCache.get(page - 1); // För att hämta från föregående sida
  }, [pagination.lastDocCache]);

  // Återställ pagination
  const reset = useCallback(() => {
    setPagination({
      currentPage: 1,
      pageSize: defaultPageSize,
      totalItems: 0,
      hasNextPage: false,
      hasPrevPage: false,
      lastDocCache: new Map(),
      loading: false
    });
  }, [defaultPageSize]);

  // Beräkna statistik
  const stats = {
    startItem: ((pagination.currentPage - 1) * pagination.pageSize) + 1,
    endItem: Math.min(pagination.currentPage * pagination.pageSize, pagination.totalItems),
    totalPages: Math.ceil(pagination.totalItems / pagination.pageSize)
  };

  return {
    pagination,
    updatePagination,
    goToNextPage,
    goToPrevPage,
    goToPage,
    changePageSize,
    setLastDocForPage,
    getLastDocForPage,
    reset,
    stats
  };
};

/**
 * Pagination Controls Component
 */
export const PaginationControls = ({ 
  pagination, 
  stats, 
  onNextPage, 
  onPrevPage, 
  onPageSizeChange,
  className = ""
}) => {
  const pageSizeOptions = [25, 50, 100, 200];

  return (
    <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-gray-50 rounded-lg ${className}`}>
      {/* Info om visade objekt */}
      <div className="text-sm text-gray-600">
        Visar {stats.startItem}-{stats.endItem} av {pagination.totalItems} objekt
      </div>

      {/* Sidstorlek väljare */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-gray-600">Objekt per sida:</span>
        <select
          value={pagination.pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="border border-gray-300 rounded px-2 py-1 text-sm"
        >
          {pageSizeOptions.map(size => (
            <option key={size} value={size}>{size}</option>
          ))}
        </select>
      </div>

      {/* Navigation knappar */}
      <div className="flex items-center gap-2">
        <button
          onClick={onPrevPage}
          disabled={!pagination.hasPrevPage || pagination.loading}
          className="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Föregående
        </button>
        
        <span className="px-3 py-1 text-sm bg-white border rounded">
          Sida {pagination.currentPage} av {stats.totalPages}
        </span>
        
        <button
          onClick={onNextPage}
          disabled={!pagination.hasNextPage || pagination.loading}
          className="px-3 py-1 text-sm border rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Nästa
        </button>
      </div>
    </div>
  );
};

export default usePagination; 