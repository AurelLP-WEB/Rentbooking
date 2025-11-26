import React, { useState, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import { Search, X, ChevronDown } from 'lucide-react';
import { fuzzySearch } from '../utils/fuzzySearch';
import { formatAddress } from '../utils/searchHelpers';
import useDebounce from '../hooks/useDebounce';

const SearchInput = ({ 
  value, 
  onChange, 
  placeholder = "Vad vill du boka?",
  companies = [],
  services = [], // Tjänster för förslag
  categories = [],
  cities = [],
  className = ""
}) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const inputRef = useRef(null);
  const suggestionRefs = useRef([]);

  // Debounce sökvärdet för att optimera prestanda
  const debouncedValue = useDebounce(value, 300);

  // Generera förslag baserat på debounced input
  const suggestions = React.useMemo(() => {
    if (!debouncedValue || debouncedValue.length < 1) return [];



    const allSuggestions = [];

    // PRIORITET 1: Lägg till unika TJÄNSTNAMN som enkla förslag
    const uniqueServiceNames = new Set();
    services.forEach(service => {
      if (service.huvudtjanst && !uniqueServiceNames.has(service.huvudtjanst)) {
        const match = fuzzySearch(service.huvudtjanst, debouncedValue);
        if (match) {
          uniqueServiceNames.add(service.huvudtjanst);
          allSuggestions.push({
            text: service.huvudtjanst,
            type: 'tjänst',
            icon: '🛠️',
            score: 15, // HÖGSTA prioritet för tjänster
            matchType: 'service'
          });
        }
      }
    });
    
    // Sök också i tjänstbeskrivningar för ytterligare förslag
    services.forEach(service => {
      if (service.beskrivning && service.huvudtjanst && !uniqueServiceNames.has(service.huvudtjanst)) {
        const match = fuzzySearch(service.beskrivning, debouncedValue);
        if (match) {
          uniqueServiceNames.add(service.huvudtjanst);
          allSuggestions.push({
            text: service.huvudtjanst,
            type: 'tjänst',
            icon: '🛠️',
            score: 12, // Lite lägre prioritet för beskrivning-matchningar
            matchType: 'service_description'
          });
        }
      }
    });

    // PRIORITET 2: Lägg till kategorier som förslag
    categories.forEach(category => {
      const match = fuzzySearch(category, debouncedValue);
      if (match) {
        allSuggestions.push({
          text: category,
          type: 'kategori',
          icon: '🏷️',
          score: 10,
          matchType: 'category'
        });
      }
    });

    // PRIORITET 3: Lägg till företag som förslag (lägre prioritet nu)
    companies.forEach(company => {
      if (company.namn) {
        const match = fuzzySearch(company.namn, debouncedValue);
        if (match) {
          const addressText = formatAddress(company.address);
          allSuggestions.push({
            text: company.namn,
            type: 'företag',
            icon: '🏢',
            score: 7, // Lägre prioritet än tjänster
            matchType: 'company',
            extra: addressText
          });
        }
      }
    });

    // PRIORITET 4: Lägg till städer som förslag
    cities.forEach(city => {
      const match = fuzzySearch(city, debouncedValue);
      if (match) {
        allSuggestions.push({
          text: city,
          type: 'stad',
          icon: '📍',
          score: 5,
          matchType: 'city'
        });
      }
    });

    // Sortera efter score (högst först) och ta bara de bästa 8
    return allSuggestions
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .filter(s => s.score > 0);
  }, [debouncedValue, companies, services, categories, cities]);

  // Hantera tangenttryckningar
  const handleKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex(prev => 
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      
      case 'Enter':
        e.preventDefault();
        if (focusedIndex >= 0 && suggestions[focusedIndex]) {
          // Välj det fokuserade förslaget
          selectSuggestion(suggestions[focusedIndex]);
        } else {
          // Ingen specifik suggestion är vald - stäng bara förslagen
          setShowSuggestions(false);
          setFocusedIndex(-1);
          inputRef.current?.blur();
        }
        break;
      
      case 'Escape':
        setShowSuggestions(false);
        setFocusedIndex(-1);
        inputRef.current?.blur();
        break;
    }
  };

  // Välj ett förslag
  const selectSuggestion = (suggestion) => {
    // Sätt värdet i sökfältet
    onChange({ target: { value: suggestion.text } });
    setShowSuggestions(false);
    setFocusedIndex(-1);
    inputRef.current?.focus();
  };

  // Rensa sökfältet
  const clearSearch = () => {
    onChange({ target: { value: '' } });
    setShowSuggestions(false);
    setFocusedIndex(-1);
    inputRef.current?.focus();
  };

  // Stäng förslag när man klickar utanför eller när search-ikonen klickas
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (inputRef.current && !inputRef.current.contains(event.target)) {
        setShowSuggestions(false);
        setFocusedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Stäng förslag när värdet ändras till något som ska sökas
  useEffect(() => {
    if (debouncedValue && debouncedValue.length >= 2) {
      // Kontrollera om användaren har skrivit något som inte är ett exakt förslag
      const isExactSuggestion = suggestions.some(s => s.text.toLowerCase() === debouncedValue.toLowerCase());
      if (!isExactSuggestion) {
        // Det här är en "fri" sökning - låt förslagen vara kvar
      }
    }
  }, [debouncedValue, suggestions]);

  // Scrolla till focused element
  useEffect(() => {
    if (focusedIndex >= 0 && suggestionRefs.current[focusedIndex]) {
      suggestionRefs.current[focusedIndex].scrollIntoView({
        block: 'nearest',
        behavior: 'smooth'
      });
    }
  }, [focusedIndex]);

  return (
    <div className={`relative w-full ${className}`} ref={inputRef}>
      <div className="relative">
        <input
          type="text"
          className="w-full px-5 py-4 rounded-full border border-gray-300 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-lg pr-20"
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            onChange(e);
            setShowSuggestions(true);
            setFocusedIndex(-1);
          }}
          onFocus={() => {
            if (suggestions.length > 0) {
              setShowSuggestions(true);
            }
          }}
          onKeyDown={(e) => {
            handleKeyDown(e);
            // Extra hantering för Enter
            if (e.key === 'Enter' && showSuggestions) {
              // Om inga förslag är fokuserade, stäng bara förslagen
              if (focusedIndex === -1) {
                setShowSuggestions(false);
              }
            }
          }}
          aria-label="Sök tjänst, företag eller kategori"
          autoComplete="off"
        />
        
        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
          {value && (
            <button
              onClick={clearSearch}
              className="text-gray-400 hover:text-gray-600 w-5 h-5"
              title="Rensa sökning"
            >
              <X className="w-full h-full" />
            </button>
          )}
          <button
            onClick={() => {
              // Stäng förslag när search-ikonen klickas
              setShowSuggestions(false);
              setFocusedIndex(-1);
            }}
            className="text-gray-400 hover:text-gray-600 w-6 h-6"
            title="Sök"
          >
            <Search className="w-full h-full" />
          </button>
        </div>

        {showSuggestions && suggestions.length > 0 && (
          <ChevronDown className="absolute right-12 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
        )}
      </div>

      {/* Förslag dropdown */}
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-50 max-h-64 overflow-y-auto">
          {suggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.type}-${suggestion.text}-${index}`}
              ref={el => suggestionRefs.current[index] = el}
              className={`w-full text-left px-4 py-3 hover:bg-blue-50 border-b border-gray-100 last:border-b-0 transition-colors ${
                focusedIndex === index ? 'bg-blue-50 border-blue-200' : ''
              }`}
              onClick={() => selectSuggestion(suggestion)}
              onMouseEnter={() => setFocusedIndex(index)}
            >
              <div className="flex items-center gap-3">
                <span className="text-lg" role="img" aria-hidden="true">
                  {suggestion.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900 truncate">
                      {suggestion.text}
                    </span>
                    <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded-full">
                      {suggestion.type}
                    </span>
                  </div>
                  {suggestion.extra && (
                    <div className="text-sm text-gray-500 truncate mt-1">
                      {suggestion.extra}
                    </div>
                  )}
                </div>
              </div>
            </button>
          ))}
          
          {debouncedValue && (
            <div className="px-4 py-2 text-xs text-gray-500 bg-gray-50 border-t">
              💡 Tryck Enter för att söka "{debouncedValue}" eller välj ett förslag ovan
            </div>
          )}
        </div>
      )}
    </div>
  );
};

SearchInput.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
  companies: PropTypes.array,
  services: PropTypes.array,
  categories: PropTypes.array,
  cities: PropTypes.array,
  className: PropTypes.string
};

export default SearchInput; 