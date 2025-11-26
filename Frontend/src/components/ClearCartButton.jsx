import React, { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useCartActions, useCartStats } from '../context/KundvagnContext';
import { Trash2, Loader2 } from 'lucide-react';

const ClearCartButton = React.memo(function ClearCartButton({ 
  className = '',
  confirmMessage = 'Är du säker på att du vill tömma kundvagnen?',
  showIcon = true,
  variant = 'default',
  size = 'medium',
  disabled = false,
  showItemCount = false
}) {
  const { clearCart } = useCartActions();
  const { isEmpty, itemCount } = useCartStats();
  const [isClearing, setIsClearing] = useState(false);
  
  const handleClear = useCallback(async () => {
    if (disabled || isClearing) return;
    
    if (window.confirm(confirmMessage)) {
      setIsClearing(true);
      try {
        await clearCart();
      } catch (error) {
        console.error('Fel vid tömning av kundvagn:', error);
      } finally {
        setIsClearing(false);
      }
    }
  }, [disabled, isClearing, confirmMessage, clearCart]);
  
  if (isEmpty) return null;
  
  const variantClasses = {
    default: 'text-red-600 hover:bg-red-50 border border-red-200 hover:border-red-300',
    danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800',
    minimal: 'text-red-600 hover:text-red-800 hover:bg-red-50',
    outline: 'border border-red-600 text-red-600 hover:bg-red-600 hover:text-white'
  };

  const sizeClasses = {
    small: 'px-2 py-1 text-sm',
    medium: 'px-3 py-2',
    large: 'px-4 py-3 text-lg'
  };

  const iconSizes = {
    small: 'w-3 h-3',
    medium: 'w-4 h-4', 
    large: 'w-5 h-5'
  };
  
  return (
    <button
      onClick={handleClear}
      disabled={disabled || isClearing}
      aria-label={`Töm kundvagn (${itemCount} objekt)`}
      className={`
        flex items-center justify-center rounded-lg transition-all duration-200
        focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2
        ${variantClasses[variant] || variantClasses.default}
        ${sizeClasses[size] || sizeClasses.medium}
        ${disabled || isClearing ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        ${className}
      `.trim().replace(/\s+/g, ' ')}
    >
      {isClearing ? (
        <Loader2 className={`${iconSizes[size]} mr-2 animate-spin`} />
      ) : (
        showIcon && <Trash2 className={`${iconSizes[size]} mr-2`} />
      )}
      
      <span>
        {isClearing ? 'Tömmer...' : 'Töm kundvagn'}
        {showItemCount && !isClearing && ` (${itemCount})`}
      </span>
    </button>
  );
});

ClearCartButton.propTypes = {
  /** Custom CSS classes */
  className: PropTypes.string,
  /** Confirmation message text */
  confirmMessage: PropTypes.string,
  /** Show trash icon */
  showIcon: PropTypes.bool,
  /** Button visual variant */
  variant: PropTypes.oneOf(['default', 'danger', 'minimal', 'outline']),
  /** Button size */
  size: PropTypes.oneOf(['small', 'medium', 'large']),
  /** Disable the button */
  disabled: PropTypes.bool,
  /** Show item count in button text */
  showItemCount: PropTypes.bool
};

export default ClearCartButton;