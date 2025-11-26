// ServiceGrid.jsx
import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { ServiceCard } from './ServiceCard';
import { SkeletonCard } from './SkeletonCard';
import TjanstKort from './TjanstKort'; 

export function ServiceGrid({ 
  services, 
  loading = false,
  className = '',
  emptyMessage = 'Inga tjänster hittades',
  emptySubMessage = 'Försök med andra söktermer eller filter.'
}) {
  // Lägg till fler grid-alternativ:
  const gridClasses = {
    default: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
    compact: 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4',
    large: 'grid-cols-1 md:grid-cols-2',
    auto: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
  };

  // Pagination support:
  const [page, setPage] = useState(1);
  const servicesPerPage = 12;
  const visibleServices = services.slice(0, page * servicesPerPage);

  if (loading) {
    return (
      <div className={`grid ${gridClasses.default} gap-6 ${className}`}>
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  if (!services.length) {
    return (
      <div className={`text-center py-12 ${className}`}>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          {emptyMessage}
        </h3>
        <p className="text-gray-600">
          {emptySubMessage}
        </p>
      </div>
    );
  }

  return (
    <div className={`grid ${gridClasses.default} gap-6 ${className}`}>
      {visibleServices.map(service => (
        <TjanstKort
          key={`${service.id}-${service.valdTid?.datum}-${service.valdTid?.tid}`}
          {...service}
        />
      ))}
      {/* Load more button: */}
      {services.length > visibleServices.length && (
        <div className="text-center mt-8">
          <button 
            onClick={() => setPage(p => p + 1)}
            className="btn-primary"
          >
            Visa fler tjänster
          </button>
        </div>
      )}
    </div>
  );
}

ServiceGrid.propTypes = {
  services: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      titel: PropTypes.string.isRequired,
      valdTid: PropTypes.shape({
        datum: PropTypes.string,
        tid: PropTypes.string,
      })
    })
  ).isRequired,
  loading: PropTypes.bool,
  className: PropTypes.string,
  emptyMessage: PropTypes.string,
  emptySubMessage: PropTypes.string,
};

export default ServiceGrid;