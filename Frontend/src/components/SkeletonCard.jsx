import React from "react";
import PropTypes from 'prop-types';

const SkeletonCard = React.memo(function SkeletonCard({ variant = 'default' }) {
  const variants = {
    default: {
      avatar: "w-20 h-20",
      lines: 3,
      height: "min-h-[220px]"
    },
    compact: {
      avatar: "w-12 h-12",
      lines: 2,
      height: "min-h-[150px]"
    },
    large: {
      avatar: "w-24 h-24",
      lines: 4,
      height: "min-h-[280px]"
    },
    booking: {
      avatar: "w-16 h-16",
      lines: 3,
      height: "min-h-[200px]",
      showPrice: true,
      showRating: true
    },
    company: {
      avatar: "w-20 h-20",
      lines: 4,
      height: "min-h-[250px]",
      showBadge: true,
      showLocation: true
    }
  };

  const config = variants[variant];

  return (
    <div
      aria-hidden="true"
      className={`bg-gray-100 animate-pulse rounded-2xl shadow-lg p-4 ${config.height}`}
    >
      <div className="flex items-center gap-4">
        <div className={`bg-gray-200 rounded-lg ${config.avatar}`} />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-200 rounded w-3/4" />
          <div className="h-3 bg-gray-300 rounded w-1/2" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {Array.from({ length: config.lines }).map((_, i) => (
          <div 
            key={i}
            className={`h-3 ${i % 2 === 0 ? 'bg-gray-200' : 'bg-gray-300'} rounded ${
              i === config.lines - 1 ? 'w-1/2' : i === config.lines - 2 ? 'w-2/3' : 'w-full'
            }`} 
          />
        ))}
      </div>
      {variant === 'booking' && (
        <div className="mt-4 flex justify-between items-center">
          <div className="h-6 bg-gray-200 rounded w-20" /> {/* Pris */}
          <div className="flex space-x-1">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="w-4 h-4 bg-gray-200 rounded-full" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
});

SkeletonCard.propTypes = {
  variant: PropTypes.oneOf(['default', 'compact', 'large', 'booking', 'company']),
};

export const SkeletonGrid = React.memo(function SkeletonGrid({ count = 6, className = "" }) {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 ${className}`}>
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonCard key={index} />
      ))}
    </div>
  );
});

SkeletonGrid.propTypes = {
  count: PropTypes.number,
  className: PropTypes.string,
};

export default SkeletonCard;