import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Package, Star, Heart, ChevronRight } from 'lucide-react';

// Event item component
export const EventItem = ({ event, services, onNavigate }) => {
  const navigate = useNavigate();
  
  // Hitta företagsnamn från serviceIds
  const eventCompanyName = event.serviceIds && event.serviceIds.length > 0 
    ? (() => {
        const service = services.find(s => s.id === event.serviceIds[0]);
        return service?.foretagsNamn || 'Okänt företag';
      })()
    : 'Okänt företag';
  
  const eventDate = event.start ? new Date(event.start).toLocaleDateString('sv-SE') : '';
  const eventTime = event.start ? new Date(event.start).toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' }) : '';
  
  const handleNavigate = () => {
    const firstServiceId = event.serviceIds?.[0];
    if (firstServiceId) {
      const service = services.find(s => s.id === firstServiceId);
      if (service?.foretagsNamn) {
        navigate(`/foretag/${service.foretagsNamn}/kalender?serviceId=${firstServiceId}`);
      }
    }
  };

  const handleViewCompany = (e) => {
    e.stopPropagation();
    navigate(`/foretag/${eventCompanyName}`);
  };

  return (
    <div 
      className="bg-green-50 border border-green-200 rounded-2xl shadow p-4 flex gap-4 items-center hover:shadow-lg transition-shadow cursor-pointer"
      onClick={handleNavigate}
    >
      <div className="w-20 h-20 rounded-xl bg-green-100 flex items-center justify-center text-green-600">
        <Calendar className="w-8 h-8" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-semibold text-lg text-gray-800 truncate">{event.title}</span>
          <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-xs font-semibold">
            Ledig tid
          </span>
        </div>
        <div className="text-blue-600 text-sm mb-1 truncate font-medium">{eventCompanyName}</div>
        <div className="text-gray-600 text-sm mb-2">
          📅 {eventDate} ⏰ {eventTime}
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-green-600 font-semibold">
            Tillgänglig för bokning
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button 
          onClick={(e) => {
            e.stopPropagation();
            handleNavigate();
          }}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
        >
          Boka tid
        </button>
        <button 
          onClick={handleViewCompany}
          className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Visa företag"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

// Service item component
export const ServiceItem = ({ service, onNavigate }) => {
  const navigate = useNavigate();

  const handleNavigate = () => {
    navigate(`/foretag/${service.foretagsNamn}/kalender?serviceId=${service.id}`);
  };

  const handleViewCompany = (e) => {
    e.stopPropagation();
    navigate(`/foretag/${service.foretagsNamn}`);
  };

  return (
    <div 
      className="bg-white rounded-2xl shadow p-4 flex gap-4 items-center hover:shadow-lg transition-shadow cursor-pointer"
      onClick={handleNavigate}
    >
      <div className="w-20 h-20 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
        <Package className="w-8 h-8" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-semibold text-lg text-gray-800 truncate">{service.huvudtjanst}</span>
          {service.erbjudande && (
            <span className="bg-red-100 text-red-700 px-2 py-1 rounded-full text-xs font-semibold">
              Erbjudande
            </span>
          )}
        </div>
        <div className="text-blue-600 text-sm mb-1 truncate font-medium">{service.foretagsNamn}</div>
        <div className="text-gray-600 text-sm line-clamp-2 mb-2">{service.beskrivning}</div>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-green-600 font-semibold">
            {service.pris ? `${service.pris} kr` : 'Pris på förfrågan'}
          </span>
          {service.estimertTid && (
            <span className="text-gray-500">⏱️ {service.estimertTid}</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button 
          onClick={handleNavigate}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
        >
          Boka
        </button>
        <button 
          onClick={handleViewCompany}
          className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Visa företag"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

// Company item component
export const CompanyItem = ({ company, favorites, favoriteLoading, onToggleFavorite }) => {
  const navigate = useNavigate();

  const handleNavigate = () => {
    navigate(`/foretag/${company.foretagsNamn}`);
  };

  const handleToggleFavorite = (e) => {
    e.stopPropagation();
    onToggleFavorite(company);
  };

  return (
    <div 
      className="bg-white rounded-2xl shadow p-4 flex gap-4 items-center hover:shadow-lg transition-shadow cursor-pointer"
      onClick={handleNavigate}
    >
      <img 
        src={company.image} 
        alt={company.namn} 
        className="w-20 h-20 rounded-xl object-cover border border-gray-200" 
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-semibold text-lg text-gray-800 truncate">{company.namn}</span>
          <span className="flex items-center gap-1 text-yellow-500 font-bold text-sm ml-2">
            <Star className="w-4 h-4" /> 
            {company.rating && typeof company.rating === 'number' ? company.rating.toFixed(1) : '–'}
          </span>
          {company.hasOffers && (
            <span className="bg-red-100 text-red-700 px-2 py-1 rounded-full text-xs font-semibold">
              Erbjudande
            </span>
          )}
        </div>
        <div className="text-gray-500 text-sm mb-1 truncate">
          {typeof company.address === 'string' ? company.address : ''}
        </div>
        <div className="text-gray-600 text-sm line-clamp-2 mb-2">
          {typeof company.description === 'string' ? company.description : ''}
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-green-600 font-semibold">
            Från {typeof company.minPrice === 'number' ? company.minPrice : 0} kr
          </span>
          {company.hasPhotoUpload && (
            <span className="text-blue-600">📷 Bilduppladdning</span>
          )}
          {company.hasResponsive && (
            <span className="text-green-600">💬 Svarar på recensioner</span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button 
          onClick={handleToggleFavorite}
          disabled={favoriteLoading.has(company.foretagsNamn)}
          className={`p-2 rounded-lg transition-colors ${
            favorites.has(company.foretagsNamn)
              ? 'text-red-600 hover:text-red-700 bg-red-50'
              : 'text-gray-400 hover:text-red-500 hover:bg-red-50'
          } ${favoriteLoading.has(company.foretagsNamn) ? 'opacity-50 cursor-not-allowed' : ''}`}
          aria-label={favorites.has(company.foretagsNamn) ? 'Ta bort från favoriter' : 'Lägg till i favoriter'}
        >
          {favoriteLoading.has(company.foretagsNamn) ? (
            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : (
            <Heart className={`w-5 h-5 ${favorites.has(company.foretagsNamn) ? 'fill-current' : ''}`} />
          )}
        </button>
        <button 
          onClick={handleNavigate}
          className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Visa företag"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}; 