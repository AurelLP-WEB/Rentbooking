import React from 'react';
import { X, MapPin, Calendar, Clock, DollarSign } from 'lucide-react';
import { CATEGORIES, SWEDISH_CITIES } from '../../constants/searchConstants';

const FilterPanel = ({
  showFilter,
  filterRef,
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
  clearAllFilters
}) => {
  if (!showFilter) return null;

  return (
    <div 
      ref={filterRef}
      className="absolute left-0 mt-2 w-80 bg-white border border-gray-200 rounded-xl shadow-lg z-20 p-4 max-h-96 overflow-y-auto"
    >
      <div className="flex items-center justify-between mb-4">
        <span className="font-semibold text-gray-700">Filter</span>
        <button 
          onClick={clearAllFilters} 
          className="text-xs text-blue-600 flex items-center gap-1 hover:underline"
        >
          <X className="w-3 h-3" /> Rensa alla
        </button>
      </div>

      {/* Kategori */}
      <div className="mb-4">
        <h3 className="font-semibold text-gray-700 mb-2">Kategori</h3>
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              className={`text-left px-3 py-2 rounded-lg text-sm ${
                selectedCategory === cat 
                  ? 'bg-blue-100 text-blue-700 font-semibold' 
                  : 'hover:bg-gray-50 text-gray-800'
              }`}
              onClick={() => setSelectedCategory(selectedCategory === cat ? '' : cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Plats / Område */}
      <div className="mb-4">
        <h3 className="font-semibold text-gray-700 mb-2 flex items-center gap-2">
          <MapPin className="w-4 h-4" /> Plats / Område
        </h3>
        <div className="space-y-2">
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="">Välj stad</option>
            {SWEDISH_CITIES.map(city => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Postnummer"
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <select
            value={distanceFromMe}
            onChange={(e) => setDistanceFromMe(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
          >
            <option value="">Avstånd från mig</option>
            <option value="5">Inom 5 km</option>
            <option value="10">Inom 10 km</option>
            <option value="25">Inom 25 km</option>
            <option value="50">Inom 50 km</option>
          </select>
        </div>
      </div>

      {/* Datum */}
      <div className="mb-4">
        <h3 className="font-semibold text-gray-700 mb-2 flex items-center gap-2">
          <Calendar className="w-4 h-4" /> Tillgängliga dagar
        </h3>
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
            <input
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={weekendOnly}
                onChange={(e) => setWeekendOnly(e.target.checked)}
                className="rounded"
              />
              Helger
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={weekdayOnly}
                onChange={(e) => setWeekdayOnly(e.target.checked)}
                className="rounded"
              />
              Vardagar
            </label>
          </div>
        </div>
      </div>

      {/* Tid */}
      <div className="mb-4">
        <h3 className="font-semibold text-gray-700 mb-2 flex items-center gap-2">
          <Clock className="w-4 h-4" /> Tidsintervall
        </h3>
        <div className="flex gap-2">
          <input
            type="time"
            value={timeRange.start}
            onChange={(e) => setTimeRange(prev => ({ ...prev, start: e.target.value }))}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <input
            type="time"
            value={timeRange.end}
            onChange={(e) => setTimeRange(prev => ({ ...prev, end: e.target.value }))}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </div>

      {/* Pris */}
      <div className="mb-4">
        <h3 className="font-semibold text-gray-700 mb-2 flex items-center gap-2">
          <DollarSign className="w-4 h-4" /> Prisintervall
        </h3>
        <div className="flex gap-2">
          <input
            type="number"
            placeholder="Min pris"
            value={priceRange.min}
            onChange={(e) => setPriceRange(prev => ({ ...prev, min: e.target.value }))}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
          <input
            type="number"
            placeholder="Max pris"
            value={priceRange.max}
            onChange={(e) => setPriceRange(prev => ({ ...prev, max: e.target.value }))}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
          />
        </div>
      </div>

      {/* Betyg */}
      <div className="mb-4">
        <h3 className="font-semibold text-gray-700 mb-2">⭐ Betyg</h3>
        <select
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
        >
          <option value="">Visa alla betyg</option>
          <option value="3">3 ★ eller högre</option>
          <option value="4">4 ★ eller högre</option>
          <option value="4.5">4.5 ★ eller högre</option>
        </select>
      </div>

      {/* Andra filter */}
      <div className="mb-4">
        <h3 className="font-semibold text-gray-700 mb-2">✅ Andra filter</h3>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showOffers}
              onChange={(e) => setShowOffers(e.target.checked)}
              className="rounded"
            />
            Erbjudanden tillgängliga
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showFavorites}
              onChange={(e) => setShowFavorites(e.target.checked)}
              className="rounded"
            />
            Favoritmarkerade företag
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showAvailable}
              onChange={(e) => setShowAvailable(e.target.checked)}
              className="rounded"
            />
            Endast företag med lediga tider
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showPhotoUpload}
              onChange={(e) => setShowPhotoUpload(e.target.checked)}
              className="rounded"
            />
            Företag som erbjuder bilduppladdning
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showResponsive}
              onChange={(e) => setShowResponsive(e.target.checked)}
              className="rounded"
            />
            Företag med svar på recensioner
          </label>
        </div>
      </div>
    </div>
  );
};

export default FilterPanel; 