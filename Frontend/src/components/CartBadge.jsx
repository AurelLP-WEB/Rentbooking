import React from 'react';
import PropTypes from 'prop-types';
import { useCartStats } from '../context/KundvagnContext';

const CartBadge = React.memo(function CartBadge({ 
  className = '',
  maxDisplay = 99,
  showZero = false,
  variant = 'red',
  animate = true
}) {
  const { itemCount } = useCartStats();
  
  if (!showZero && itemCount === 0) return null;
  
  const variantClasses = {
    red: 'bg-red-500 text-white',
    blue: 'bg-blue-500 text-white',
    green: 'bg-green-500 text-white',
    orange: 'bg-orange-500 text-white',
    purple: 'bg-purple-500 text-white',
    gray: 'bg-gray-500 text-white'
  };
  
  const displayCount = itemCount > maxDisplay ? `${maxDisplay}+` : itemCount;
  
  return (
    <span 
      className={`
        absolute -top-2 -right-2 rounded-full px-2 py-1 text-xs font-bold 
        min-w-[20px] h-5 flex items-center justify-center
        ${variantClasses[variant] || variantClasses.red}
        ${animate ? 'transform transition-transform duration-200 hover:scale-110' : ''}
        ${itemCount > 0 ? 'animate-pulse' : ''}
        shadow-sm border-2 border-white
        ${className}
      `}
      aria-label={`${itemCount} objekt i kundvagn`}
      role="status"
    >
      {displayCount}
    </span>
  );
});

CartBadge.propTypes = {
  className: PropTypes.string,
  maxDisplay: PropTypes.number,
  showZero: PropTypes.bool,
  variant: PropTypes.oneOf(['red', 'blue', 'green', 'orange', 'purple', 'gray']),
  animate: PropTypes.bool
};

export default CartBadge;