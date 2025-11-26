import React from 'react';
import PropTypes from 'prop-types';

const LoadingSpinner = React.memo(function LoadingSpinner({ 
  size = 'medium', 
  text = '',
  overlay = false,
  className = ''
}) {
  const sizeClasses = {
    small: 'w-4 h-4 border-2',
    medium: 'w-8 h-8 border-4', 
    large: 'w-12 h-12 border-4',
    xl: 'w-16 h-16 border-4'
  };

  const textSizes = {
    small: 'text-xs',
    medium: 'text-sm',
    large: 'text-base',
    xl: 'text-lg'
  };

  const spinner = (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`}>
      <div className={`
        ${sizeClasses[size]} 
        animate-spin rounded-full 
        border-gray-200 border-t-blue-600 
      `}></div>
      
      {text && (
        <div className={`
          ${textSizes[size]} 
          text-gray-600 
          font-medium animate-pulse
        `}>
          {text}
        </div>
      )}
    </div>
  );

  if (overlay) {
    return (
      <div className="fixed inset-0 bg-white bg-opacity-80 z-50 flex items-center justify-center">
        {spinner}
      </div>
    );
  }

  return spinner;
});

LoadingSpinner.propTypes = {
  size: PropTypes.oneOf(['small', 'medium', 'large', 'xl']),
  text: PropTypes.string,
  overlay: PropTypes.bool,
  className: PropTypes.string
};

export default LoadingSpinner;