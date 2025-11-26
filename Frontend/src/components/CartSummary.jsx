import React from 'react';
import PropTypes from 'prop-types';
import { useCartStats } from '../context/KundvagnContext';
import { ShoppingCart, CreditCard, Info } from 'lucide-react';

export default function CartSummary({ 
  className = '',
  showCheckoutButton = true,
  onCheckout,
  loading = false,
  disabled = false,
  showTax = true,
  discountAmount = 0,
  promoCode = null,
  missingTimeCount = 0
}) {
  const { itemCount, totalPrice, isEmpty } = useCartStats();
  
  if (isEmpty) {
    return (
      <div className={`bg-gray-50 p-6 rounded-lg text-center ${className}`}>
        <ShoppingCart className="w-12 h-12 text-gray-400 mx-auto mb-3" />
        <h3 className="text-lg font-medium text-gray-600 mb-2">
          Din kundvagn är tom
        </h3>
        <p className="text-gray-500 text-sm">
          Lägg till tjänster för att komma igång
        </p>
      </div>
    );
  }
  
  const formatPrice = (price) => {
    return new Intl.NumberFormat('sv-SE', {
      style: 'currency',
      currency: 'SEK'
    }).format(price);
  };

  // Beräkna moms (25% i Sverige)
  const taxRate = 0.25;
  const subtotal = totalPrice - discountAmount;
  const taxAmount = subtotal * taxRate / (1 + taxRate);
  const netAmount = subtotal - taxAmount;
  
  return (
    <div className={`bg-white border border-gray-200 rounded-lg p-6 shadow-sm ${className}`}>
      <h3 className="text-lg font-semibold mb-4 flex items-center">
        <ShoppingCart className="w-5 h-5 mr-2" />
        Ordersammanfattning
      </h3>
      
      <div className="space-y-3 mb-4">
        <div className="flex justify-between items-center">
          <span className="text-gray-600">Antal tjänster:</span>
          <span className="font-medium">{itemCount} st</span>
        </div>
        
        <div className="flex justify-between items-center">
          <span className="text-gray-600">Delsumma:</span>
          <span className="font-medium">{formatPrice(totalPrice)}</span>
        </div>

        {/* Rabattkod */}
        {discountAmount > 0 && (
          <div className="flex justify-between items-center text-green-600">
            <span>Rabatt ({promoCode}):</span>
            <span>-{formatPrice(discountAmount)}</span>
          </div>
        )}

        {/* Momsuppdelning */}
        {showTax && (
          <div className="text-sm text-gray-500 border-t pt-2">
            <div className="flex justify-between">
              <span>Netto (exkl. moms):</span>
              <span>{formatPrice(netAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Moms (25%):</span>
              <span>{formatPrice(taxAmount)}</span>
            </div>
          </div>
        )}
        
        <div className="border-t pt-3">
          <div className="flex justify-between items-center">
            <span className="text-lg font-semibold">Totalt att betala:</span>
            <span className="text-xl font-bold text-blue-600">
              {formatPrice(subtotal)}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1 flex items-center">
            <Info className="w-3 h-3 mr-1" />
            Inklusive moms • Säker betalning
          </p>
        </div>
      </div>
      
      {showCheckoutButton && (
        <button
          onClick={onCheckout}
          disabled={loading || isEmpty || disabled}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center"
          aria-describedby="checkout-total"
        >
          {loading ? (
            <div className="flex items-center">
              <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
              Bearbetar...
            </div>
          ) : disabled && missingTimeCount > 0 ? (
            <div className="flex items-center">
              <Info className="w-4 h-4 mr-2" />
              Lägg till tider ({missingTimeCount})
            </div>
          ) : (
            <div className="flex items-center">
              <CreditCard className="w-4 h-4 mr-2" />
              Bekräfta bokning • {formatPrice(subtotal)}
            </div>
          )}
        </button>
      )}

      {/* Betalningsinfo */}
      <div className="mt-3 text-xs text-gray-500 text-center">
        Vi accepterar kort, Swish och faktura
      </div>
    </div>
  );
}

CartSummary.propTypes = {
  className: PropTypes.string,
  showCheckoutButton: PropTypes.bool,
  onCheckout: PropTypes.func,
  loading: PropTypes.bool,
  disabled: PropTypes.bool,
  showTax: PropTypes.bool,
  discountAmount: PropTypes.number,
  promoCode: PropTypes.string,
  missingTimeCount: PropTypes.number
};