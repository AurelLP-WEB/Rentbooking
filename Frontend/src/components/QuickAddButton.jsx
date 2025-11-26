import React, { useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useCartActions } from '../context/KundvagnContext';
import { ShoppingCart, Check, Clock } from 'lucide-react';
import { useToast } from '../context/ToastProvider';

export default function QuickAddButton({ 
  service,
  className = '',
  size = 'medium',
  variant = 'primary',
  successTimeout = 2000,
  disabled = false,
  showIcon = true,
  fullWidth = false,
  onSuccess,
  onError,
  selectedDate = null,
  selectedTime = null
}) {
  const { addItem } = useCartActions();
  const { addToast } = useToast();
  const [buttonState, setButtonState] = useState('idle'); // idle, loading, success, error
  
  const sizeClasses = {
    small: 'px-3 py-1.5 text-sm h-8',
    medium: 'px-4 py-2 text-base h-10',
    large: 'px-6 py-3 text-lg h-12',
    xl: 'px-8 py-4 text-xl h-14'
  };
  
  const variantClasses = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white shadow-md hover:shadow-lg',
    secondary: 'bg-gray-600 hover:bg-gray-700 text-white shadow-md hover:shadow-lg',
    success: 'bg-green-600 hover:bg-green-700 text-white shadow-md hover:shadow-lg',
    outline: 'border-2 border-blue-600 text-blue-600 hover:bg-blue-50 bg-white',
    ghost: 'text-blue-600 hover:bg-blue-50 border border-transparent hover:border-blue-200',
    minimal: 'text-blue-600 hover:bg-blue-50'
  };

  const handleAdd = useCallback(async () => {
    if (disabled || buttonState === 'loading' || buttonState === 'success') return;
    
    setButtonState('loading');
    
    try {
      // Validera service object
      const serviceName = service?.huvudtjanst || service?.titel || service?.namn;
      if (!service?.id || !serviceName) {
        console.error('Service validation failed:', service);
        throw new Error('Ogiltig tjänst - saknar obligatoriska fält');
      }

      // Skapa tjänst-objekt med datum/tid om tillgängligt
      const serviceWithDateTime = {
        ...service,
        ...(selectedDate && selectedTime && {
          selectedDate,
          selectedTime,
          valdTid: {
            datum: selectedDate,
            tid: selectedTime
          }
        })
      };

      console.log('Adding service to cart with date/time:', serviceWithDateTime);
      await addItem(serviceWithDateTime);
      setButtonState('success');
      
      // Toast notification
      addToast(`${serviceName} tillagd i kundvagn!`, 'success');

      // Callback för success
      if (onSuccess) {
        onSuccess(service);
      }

      // Reset till idle efter timeout
      setTimeout(() => {
        setButtonState('idle');
      }, successTimeout);

    } catch (error) {
      console.error('Fel vid tillägg till kundvagn:', error);
      setButtonState('error');
      
      const errorMessage = error.message || 'Kunde inte lägga till tjänsten';
      addToast(errorMessage, 'error');

      // Callback för error
      if (onError) {
        onError(error);
      }

      // Reset till idle efter 3 sekunder
      setTimeout(() => {
        setButtonState('idle');
      }, 3000);
    }
  }, [service, addItem, disabled, buttonState, successTimeout, onSuccess, onError, addToast]);

  const getButtonContent = () => {
    const iconSize = size === 'small' ? 'w-3 h-3' : 'w-4 h-4';
    
    switch (buttonState) {
      case 'loading':
        return (
          <>
            <div className={`animate-spin ${iconSize} border-2 border-current border-t-transparent rounded-full ${showIcon ? 'mr-2' : ''}`}></div>
            {size !== 'small' && 'Lägger till...'}
          </>
        );
      
      case 'success':
        return (
          <>
            {showIcon && <Check className={`${iconSize} mr-2 animate-pulse`} />}
            {size === 'small' ? '✓' : 'Tillagd!'}
          </>
        );
      
      case 'error':
        return (
          <>
            {showIcon && <Clock className={`${iconSize} mr-2`} />}
            {size === 'small' ? '!' : 'Försök igen'}
          </>
        );
      
      default:
        return (
          <>
            {showIcon && <ShoppingCart className={`${iconSize} mr-2`} />}
            {size === 'small' ? '+' : 'Lägg till'}
          </>
        );
    }
  };

  const getVariantClass = () => {
    if (buttonState === 'success') {
      return 'bg-green-600 hover:bg-green-700 text-white shadow-md';
    }
    if (buttonState === 'error') {
      return 'bg-red-600 hover:bg-red-700 text-white shadow-md';
    }
    return variantClasses[variant];
  };

  const isInteractive = !disabled && buttonState !== 'loading' && buttonState !== 'success';

  return (
    <button
      onClick={handleAdd}
      disabled={disabled || buttonState === 'loading'}
      className={`
        relative flex items-center justify-center rounded-lg font-medium 
        transition-all duration-200 transform
        ${sizeClasses[size]}
        ${getVariantClass()}
        ${fullWidth ? 'w-full' : ''}
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        ${buttonState === 'loading' ? 'opacity-75 cursor-wait' : ''}
        ${isInteractive ? 'hover:scale-105 active:scale-95' : ''}
        ${buttonState === 'success' ? 'animate-pulse' : ''}
        focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500
        ${className}
      `}
      aria-label={`Lägg till ${service?.titel || 'tjänst'} i kundvagnen`}
      title={service?.titel ? `Lägg till ${service.titel} (${service.pris} kr)` : 'Lägg till tjänst'}
    >
      {getButtonContent()}
      
      {/* Puls-effekt för success */}
      {buttonState === 'success' && (
        <div className="absolute inset-0 rounded-lg bg-green-400 opacity-25 animate-ping"></div>
      )}
    </button>
  );
}

QuickAddButton.propTypes = {
  service: PropTypes.shape({
    id: PropTypes.string.isRequired,
    titel: PropTypes.string, // Optional since we also support huvudtjanst
    huvudtjanst: PropTypes.string, // Optional since we also support titel
    pris: PropTypes.number.isRequired,
    foretagsNamn: PropTypes.string,
    kategori: PropTypes.string
  }).isRequired,
  className: PropTypes.string,
  size: PropTypes.oneOf(['small', 'medium', 'large', 'xl']),
  variant: PropTypes.oneOf(['primary', 'secondary', 'success', 'outline', 'ghost', 'minimal']),
  successTimeout: PropTypes.number,
  disabled: PropTypes.bool,
  showIcon: PropTypes.bool,
  fullWidth: PropTypes.bool,
  onSuccess: PropTypes.func,
  onError: PropTypes.func,
  selectedDate: PropTypes.string,
  selectedTime: PropTypes.string
};