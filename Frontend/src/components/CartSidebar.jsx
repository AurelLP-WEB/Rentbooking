import React, { useState, useEffect, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useKundvagn, useCartStats } from '../context/KundvagnContext';
import { useNavigate } from 'react-router-dom';
import { X, ShoppingCart, Trash2, Calendar, Clock, MapPin, Building2, Package } from 'lucide-react';
import { useToast } from '../context/ToastProvider';

const KundvagnSidebar = React.memo(function KundvagnSidebar({ isOpen: isOpenProp, setIsOpen: setIsOpenProp }) {
  const { items = [], removeById, clearCart } = useKundvagn();
  const { totalPrice } = useCartStats();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [isOpenState, setIsOpenState] = useState(false);
  const isOpen = typeof isOpenProp === 'boolean' ? isOpenProp : isOpenState;
  const setIsOpen = setIsOpenProp || setIsOpenState;
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Förhindra body scroll när sidebar är öppen
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // Stäng sidebar när man navigerar
  useEffect(() => {
    const handleRouteChange = () => setIsOpen(false);
    window.addEventListener('popstate', handleRouteChange);
    return () => window.removeEventListener('popstate', handleRouteChange);
  }, []);

  const toggleSidebar = useCallback(() => setIsOpen(!isOpen), [isOpen, setIsOpen]);
  const closeSidebar = useCallback(() => setIsOpen(false), [setIsOpen]);

  const handleRemoveItem = useCallback((item) => {
    if (removeById && (item.cartId || item.id)) {
      removeById(item.cartId || item.id);
      addToast('Produkt borttagen från kundvagn', 'success');
    } else {
      addToast('Kunde inte ta bort produkt', 'error');
    }
  }, [removeById, addToast]);

  const handleClearCart = useCallback(() => {
    if (clearCart) {
      clearCart();
      setShowClearConfirm(false);
      addToast('Kundvagnen har tömts', 'success');
    }
  }, [clearCart, addToast]);

  const formatPrice = useCallback((price) => {
    return new Intl.NumberFormat('sv-SE', {
      style: 'currency',
      currency: 'SEK'
    }).format(price || 0);
  }, []);

  const formatDate = useCallback((dateStr) => {
    if (!dateStr) return 'Datum ej valt';
    try {
      return new Date(dateStr).toLocaleDateString('sv-SE', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return 'Ogiltigt datum';
    }
  }, []);

  const navigateAndClose = useCallback((path, options = {}) => {
    navigate(path, options);
    closeSidebar();
  }, [navigate, closeSidebar]);

  return (
    <>
      {/* Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-60 z-40 transition-opacity duration-300"
          onClick={closeSidebar}
          aria-label="Stäng kundvagn"
        />
      )}

      {/* Sidebar */}
      <div 
        className={`
          fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-50 
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : 'translate-x-full'}
        `}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-blue-50 to-blue-100">
            <div>
              <h2 className="text-xl font-bold text-gray-800 flex items-center">
                <ShoppingCart className="w-5 h-5 mr-2 text-blue-600" />
                Kundvagn
              </h2>
              <p className="text-sm text-gray-600">
                {items.length} {items.length === 1 ? 'tjänst' : 'tjänster'} 
                {items.length > 0 && ` • ${formatPrice(totalPrice)}`}
              </p>
            </div>
            <button
              onClick={closeSidebar}
              className="p-2 hover:bg-white hover:bg-opacity-50 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Stäng kundvagn"
            >
              <X className="w-5 h-5 text-gray-600" />
            </button>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto">
            {items.length === 0 ? (
              // Empty state
              <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                <div className="w-24 h-24 mb-6 bg-gray-100 rounded-full flex items-center justify-center">
                  <ShoppingCart className="w-12 h-12 text-gray-400" />
                </div>
                <h3 className="text-xl font-semibold text-gray-700 mb-2">
                  Din kundvagn är tom
                </h3>
                <p className="text-gray-500 mb-6 max-w-sm">
                  Upptäck våra professionella städtjänster och lägg till dem i din kundvagn för att boka
                </p>
                <div className="space-y-3 w-full max-w-xs">
                  <button
                    onClick={() => navigateAndClose('/katalog')}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg font-medium transition-colors"
                  >
                    Bläddra tjänster
                  </button>
                  <button
                    onClick={() => navigateAndClose('/erbjudanden')}
                    className="w-full bg-yellow-100 hover:bg-yellow-200 text-yellow-800 py-2 px-4 rounded-lg font-medium transition-colors"
                  >
                    Se erbjudanden
                  </button>
                </div>
              </div>
            ) : (
              // Items list
              <div className="p-4 space-y-4">
                {items.map((item, idx) => (
                  <div 
                    key={item.cartId || item.id || idx} 
                    className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow"
                  >
                    {/* Item header */}
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-800 mb-1 line-clamp-2">
                          {item.titel}
                        </h4>
                        {item.kategori && (
                          <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full font-medium">
                            {item.kategori}
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => handleRemoveItem(item)}
                        className="ml-3 p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        aria-label={`Ta bort ${item.titel}`}
                        title="Ta bort från kundvagn"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    
                    {/* Item details */}
                    <div className="space-y-2 text-sm">
                      {/* Företag */}
                      {item.foretagsNamn && (
                        <div className="flex items-center text-gray-600">
                          <Building2 className="w-4 h-4 mr-2 text-gray-400" />
                          <span>{item.foretagsNamn}</span>
                        </div>
                      )}
                      
                      {/* Tid och datum */}
                      {item.valdTid && (
                        <div className="flex items-center text-gray-600">
                          <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                          <span>
                            {formatDate(item.valdTid.datum)}
                            {item.valdTid.tid && ` kl ${item.valdTid.tid}`}
                          </span>
                        </div>
                      )}
                      
                      {/* Duration */}
                      {item.duration && (
                        <div className="flex items-center text-gray-600">
                          <Clock className="w-4 h-4 mr-2 text-gray-400" />
                          <span>{item.duration}</span>
                        </div>
                      )}
                      
                      {/* Plats */}
                      {item.plats && (
                        <div className="flex items-center text-gray-600">
                          <MapPin className="w-4 h-4 mr-2 text-gray-400" />
                          <span>{item.plats}</span>
                        </div>
                      )}
                      
                      {/* Undertjänster */}
                      {item.undertjanster && item.undertjanster.length > 0 && (
                        <div className="flex items-start text-gray-600">
                          <Package className="w-4 h-4 mr-2 mt-0.5 text-gray-400" />
                          <div className="flex-1">
                            <span className="text-xs text-gray-500 block mb-1">Inkluderar:</span>
                            <div className="text-xs space-y-1">
                              {item.undertjanster.slice(0, 2).map((under, i) => (
                                <div key={i} className="text-gray-600">
                                  • {typeof under === 'string' ? under : under.namn}
                                </div>
                              ))}
                              {item.undertjanster.length > 2 && (
                                <div className="text-gray-500">
                                  +{item.undertjanster.length - 2} till
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                    
                    {/* Pris */}
                    <div className="flex justify-between items-center pt-3 mt-3 border-t border-gray-100">
                      <span className="text-sm text-gray-600">Pris:</span>
                      <span className="text-lg font-bold text-blue-600">
                        {formatPrice((item.finalPrice || item.pris || 0) * (item.quantity || 1))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer - bara när det finns items */}
          {items.length > 0 && (
            <div className="border-t bg-gray-50 p-6">
              {/* Total */}
              <div className="p-4 bg-white rounded-lg border">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm text-gray-600">
                    {items.length} tjänst{items.length !== 1 ? 'er' : ''}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-lg font-semibold text-gray-900">Totalt:</span>
                                      <span className="text-xl font-bold text-blue-600">{formatPrice(totalPrice)}</span>
                </div>
                <div className="text-xs text-gray-500 mt-2 text-center">
                  Inkl. moms • Slutpris fastställs vid bokning
                </div>
              </div>
              
              {/* Action buttons */}
              <div className="space-y-3">
                <button
                  onClick={() => navigateAndClose('/betalning', { state: { fromCart: true, items, totalPrice } })}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 px-4 rounded-lg font-semibold transition-colors shadow-md hover:shadow-lg"
                >
                  Gå till betalning ({formatPrice(totalPrice)})
                </button>
                
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => navigateAndClose('/kundvagn')}
                    className="bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 px-4 rounded-lg font-medium transition-colors text-sm"
                  >
                    Visa detaljer
                  </button>
                  
                  <button
                    onClick={() => setShowClearConfirm(true)}
                    className="bg-red-100 hover:bg-red-200 text-red-700 py-2 px-4 rounded-lg font-medium transition-colors text-sm"
                  >
                    Töm kundvagn
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Clear confirmation modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full">
            <h3 className="text-lg font-semibold mb-3">Töm kundvagn?</h3>
            <p className="text-gray-600 mb-6">
              Är du säker på att du vill ta bort alla tjänster från kundvagnen? 
              Denna åtgärd kan inte angras.
            </p>
            <div className="flex space-x-3">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 px-4 rounded-lg font-medium transition-colors"
              >
                Avbryt
              </button>
              <button
                onClick={handleClearCart}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-lg font-medium transition-colors"
              >
                Töm kundvagn
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
});

KundvagnSidebar.propTypes = {
  isOpen: PropTypes.bool,
  setIsOpen: PropTypes.func
};

export default KundvagnSidebar;