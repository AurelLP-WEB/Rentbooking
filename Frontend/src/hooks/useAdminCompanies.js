import { useState, useEffect, useMemo } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useDebounce } from './useDebounce';
import { fuzzySearch } from '../utils/fuzzySearch';
import { 
  getFirestoreErrorMessage, 
  sortCompanies, 
  formatCompanyData 
} from '../utils/adminHelpers';
import { ADMIN_ROLES } from '../constants/adminConstants';

export const useAdminCompanies = (isAdmin, showToast) => {
  const [companies, setCompanies] = useState([]);
  const [selectedCompanies, setSelectedCompanies] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // UI state
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  
  // Debounced search för bättre performance
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  // Hämta företag som väntar på godkännande
  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    setError(null);
    
    const q = query(
      collection(db, 'users'),
      where('roll', '==', ADMIN_ROLES.COMPANY),
      where('godkand', '==', false),
      where('avslagen', '!=', true)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        try {
          const companiesList = snapshot.docs.map(formatCompanyData);

          // Sortera med fallback
          const sortedCompanies = companiesList.sort((a, b) => {
            try {
              return b.skapad.getTime() - a.skapad.getTime();
            } catch (error) {
              console.warn('Sortering misslyckades:', error);
              return 0;
            }
          });
          
          setCompanies(sortedCompanies);
          setLoading(false);
          setError(null);

        } catch (error) {
          console.error('Data processing error:', error);
          setError('Fel vid bearbetning av företagsdata');
          setLoading(false);
        }
      },
      (error) => {
        console.error('Firestore listening error:', error);
        const errorMessage = getFirestoreErrorMessage(error);
        showToast(errorMessage, 'error');
        setError(errorMessage);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [isAdmin, showToast]);

  // Memoized filtering och sorting för performance
  const filteredAndSortedCompanies = useMemo(() => {
    try {
      const filtered = companies.filter(company => {
        if (!debouncedSearchTerm || debouncedSearchTerm.length < 2) return true;
        
        const searchFields = [
          company.namn || '',
          company.email || '',
          company.adress || '',
          company.organisationsnummer || ''
        ];
        
        return searchFields.some(field => fuzzySearch(field, debouncedSearchTerm));
      });

      return sortCompanies(filtered, sortBy);
    } catch (error) {
      console.error('Filtering/sorting error:', error);
      return companies;
    }
  }, [companies, debouncedSearchTerm, sortBy]);

  // Hantera selektion
  const toggleSelectCompany = (companyId) => {
    setSelectedCompanies(prev => {
      const newSelected = new Set(prev);
      if (newSelected.has(companyId)) {
        newSelected.delete(companyId);
      } else {
        newSelected.add(companyId);
      }
      return newSelected;
    });
  };

  const toggleSelectAll = () => {
    if (filteredAndSortedCompanies.every(company => selectedCompanies.has(company.id))) {
      // Avmarkera alla
      setSelectedCompanies(new Set());
    } else {
      // Markera alla filtrerade företag
      setSelectedCompanies(new Set(filteredAndSortedCompanies.map(c => c.id)));
    }
  };

  const clearSelection = () => {
    setSelectedCompanies(new Set());
  };

  // Optimistic updates
  const removeCompanyOptimistically = (companyId) => {
    setCompanies(prev => prev.filter(c => c.id !== companyId));
    setSelectedCompanies(prev => {
      const newSet = new Set(prev);
      newSet.delete(companyId);
      return newSet;
    });
  };

  const removeCompaniesOptimistically = (companyIds) => {
    setCompanies(prev => prev.filter(c => !companyIds.includes(c.id)));
    setSelectedCompanies(prev => {
      const newSet = new Set(prev);
      companyIds.forEach(id => newSet.delete(id));
      return newSet;
    });
  };

  return {
    // Data
    companies: filteredAndSortedCompanies,
    selectedCompanies,
    loading,
    error,
    
    // UI state
    searchTerm,
    setSearchTerm,
    sortBy,
    setSortBy,
    
    // Actions
    toggleSelectCompany,
    toggleSelectAll,
    clearSelection,
    removeCompanyOptimistically,
    removeCompaniesOptimistically
  };
}; 