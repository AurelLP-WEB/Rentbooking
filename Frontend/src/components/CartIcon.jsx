import React, { useCallback } from 'react';
import PropTypes from 'prop-types';
import { ShoppingCart, Loader2 } from 'lucide-react';
import CartBadge from './CartBadge';

const CartIcon = React.memo(function CartIcon({ 
  className = '',
  size = 24,
  showBadge = true,
  onClick,
  ariaLabel = 'Öppna kundvagn',
  disabled = false,
  variant = 'default',
  loading = false
}) {
  const variantClasses = {
    default: 'text-gray-700 hover:bg-gray-100 active:bg-gray-200',
    primary: 'text-blue-600 hover:bg-blue-50 active:bg-blue-100',
    white: 'text-white hover:bg-white hover:bg-opacity-20 active:bg-opacity-30',
    success: 'text-green-600 hover:bg-green-50 active:bg-green-100',
    danger: 'text-red-600 hover:bg-red-50 active:bg-red-100'
  };

  const handleClick = useCallback((e) => {
    e.preventDefault();
    if (disabled || loading) return;
    onClick && onClick(e);
  }, [disabled, loading, onClick]);

  const handleKeyDown = useCallback((e) => {
    if (disabled || loading) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick && onClick(e);
    }
  }, [disabled, loading, onClick]);

  return (
    <button
      type="button"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      disabled={disabled || loading}
      aria-label={loading ? 'Laddar kundvagn...' : ariaLabel}
      aria-busy={loading}
      className={`
        relative p-2 rounded-lg transition-all duration-200 ease-in-out
        focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
        ${variantClasses[variant] || variantClasses.default}
        ${disabled || loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        ${className}
      `.trim().replace(/\s+/g, ' ')}
    >
      {loading ? (
        <Loader2 
          size={size} 
          className="animate-spin transition-transform duration-200"
        />
      ) : (
        <ShoppingCart 
          size={size} 
          className={`
            transition-transform duration-200 
            ${!disabled && !loading ? 'hover:scale-110 active:scale-95' : ''}
          `}
        />
      )}
      
      {showBadge && !disabled && !loading && <CartBadge />}
    </button>
  );
});

CartIcon.propTypes = {
  /** Custom CSS classes */
  className: PropTypes.string,
  /** Icon size in pixels */
  size: PropTypes.number,
  /** Show cart badge with item count */
  showBadge: PropTypes.bool,
  /** Click event handler */
  onClick: PropTypes.func,
  /** Accessibility label */
  ariaLabel: PropTypes.string,
  /** Disable the button */
  disabled: PropTypes.bool,
  /** Visual variant */
  variant: PropTypes.oneOf(['default', 'primary', 'white', 'success', 'danger']),
  /** Loading state */
  loading: PropTypes.bool
};

export default CartIcon;