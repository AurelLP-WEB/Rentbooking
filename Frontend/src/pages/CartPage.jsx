import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useKundvagn } from '../context/KundvagnContext';
import { useToast } from '../context/ToastProvider';
import CartSummary from '../components/CartSummary';
import ClearCartButton from '../components/ClearCartButton';
import { 
  ArrowLeft, 
  Trash2, 
  Calendar, 
  Clock, 
  MapPin, 
  Star, 
  ShoppingBag, 
  Heart,
  Plus,
  Minus,
  Edit,
  Check,
  X,
  AlertCircle,
  Gift,
  Sparkles
} from 'lucide-react';
import PropTypes from 'prop-types';

// ===============================================
// 🎯 HELPER FUNCTIONS
// ===============================================
const formatPrice = (price) => {
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(price);
};

const formatDate = (dateString) => {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('sv-SE', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  } catch {
    return dateString;
  }
};

const formatTime = (timeString) => {
  if (!timeString) return '';
  return timeString.slice(0, 5); // HH:MM format
};

// ===============================================
// 🏷️ QUANTITY SELECTOR COMPONENT
// ===============================================
function QuantitySelector({ quantity = 1, onQuantityChange, min = 1, max = 10, disabled = false }) {
  const [localQuantity, setLocalQuantity] = useState(quantity);

  useEffect(() => {
    setLocalQuantity(quantity);
  }, [quantity]);

  const handleDecrease = useCallback(() => {
    if (localQuantity > min && !disabled) {
      const newQuantity = localQuantity - 1;
      setLocalQuantity(newQuantity);
      onQuantityChange?.(newQuantity);
    }
  }, [localQuantity, min, disabled, onQuantityChange]);

  const handleIncrease = useCallback(() => {
    if (localQuantity < max && !disabled) {
      const newQuantity = localQuantity + 1;
      setLocalQuantity(newQuantity);
      onQuantityChange?.(newQuantity);
    }
  }, [localQuantity, max, disabled, onQuantityChange]);

  return (
    <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
      <button
        onClick={handleDecrease}
        disabled={disabled || localQuantity <= min}
        className="p-2 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        aria-label="Minska antal"
      >
        <Minus className="w-3 h-3" />
      </button>
      
      <span className="px-3 py-2 text-sm font-medium bg-gray-50 min-w-[40px] text-center">
        {localQuantity}
      </span>
      
      <button
        onClick={handleIncrease}
        disabled={disabled || localQuantity >= max}
        className="p-2 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        aria-label="Öka antal"
      >
        <Plus className="w-3 h-3" />
      </button>
    </div>
  );
}

QuantitySelector.propTypes = {
  quantity: PropTypes.number,
  onQuantityChange: PropTypes.func,
  min: PropTypes.number,
  max: PropTypes.number,
  disabled: PropTypes.bool
};

// ===============================================
// 🕒 TIME SLOT EDITOR COMPONENT
// ===============================================
function TimeSlotEditor({ item, onTimeChange, onCancel }) {
  const [selectedDate, setSelectedDate] = useState(item.valdTid?.datum || '');
  const [selectedTime, setSelectedTime] = useState(item.valdTid?.tid || '');
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 90);
  const maxDateStr = maxDate.toISOString().split('T')[0];

  const timeSlots = [
    '08:00', '09:00', '10:00', '11:00', '12:00',
    '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'
  ];

  const handleSave = useCallback(async () => {
    if (!selectedDate || !selectedTime) return;
    
    setSaving(true);
    try {
      await onTimeChange(item.cartId, { datum: selectedDate, tid: selectedTime });
    } finally {
      setSaving(false);
    }
  }, [selectedDate, selectedTime, item.cartId, onTimeChange]);

  return (
    <div className="p-4 border border-blue-200 bg-blue-50 rounded-lg">
      <h4 className="font-medium text-blue-900 mb-3">Ändra bokad tid</h4>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Datum
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            min={today}
            max={maxDateStr}
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Tid
          </label>
          <select
            value={selectedTime}
            onChange={(e) => setSelectedTime(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Välj tid</option>
            {timeSlots.map(time => (
              <option key={time} value={time}>{time}</option>
            ))}
          </select>
        </div>
      </div>
      
      <div className="flex gap-2">
        <button
          onClick={handleSave}
          disabled={!selectedDate || !selectedTime || saving}
          className="flex items-center px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm"
        >
          {saving ? (
            <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2" />
          ) : (
            <Check className="w-4 h-4 mr-2" />
          )}
          Spara
        </button>
        
        <button
          onClick={onCancel}
          className="flex items-center px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
        >
          <X className="w-4 h-4 mr-2" />
          Avbryt
        </button>
      </div>
    </div>
  );
}

TimeSlotEditor.propTypes = {
  item: PropTypes.object.isRequired,
  onTimeChange: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired
};

// ===============================================
// 🛒 ENHANCED CART ITEM COMPONENT
// ===============================================
function CartItem({ 
  item, 
  onRemove, 
  onQuantityChange, 
  onTimeChange,
  onToggleFavorite,
  className = '', 
  isRemoving = false 
}) {
  const [localRemoving, setLocalRemoving] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [editingTime, setEditingTime] = useState(false);
  const [isFavorited, setIsFavorited] = useState(item.isFavorited || false);
  const { showToast } = useToast();

  const discountedPrice = useMemo(() => {
    const basePrice = item.rabatt ? item.pris * (1 - item.rabatt / 100) : item.pris;
    return basePrice * (item.quantity || 1);
  }, [item.pris, item.rabatt, item.quantity]);

  const originalPrice = useMemo(() => {
    return item.pris * (item.quantity || 1);
  }, [item.pris, item.quantity]);

  const handleRemove = useCallback(async () => {
    if (localRemoving) return;
    
    setLocalRemoving(true);
    try {
      await onRemove(item.cartId);
      showToast(`${item.titel} har tagits bort från kundvagnen`, 'success');
    } catch (error) {
      console.error('Error removing item:', error);
      showToast('Kunde inte ta bort tjänsten. Försök igen.', 'error');
      setLocalRemoving(false);
    }
  }, [item.cartId, item.titel, onRemove, localRemoving, showToast]);

  const handleToggleFavorite = useCallback(async () => {
    try {
      await onToggleFavorite?.(item.cartId);
      setIsFavorited(!isFavorited);
      showToast(
        isFavorited ? 'Borttagen från favoriter' : 'Tillagd i favoriter', 
        'success'
      );
    } catch (error) {
      showToast('Kunde inte uppdatera favoriter', 'error');
    }
  }, [item.cartId, isFavorited, onToggleFavorite, showToast]);

  const handleTimeChange = useCallback(async (cartId, newTime) => {
    try {
      await onTimeChange?.(cartId, newTime);
      setEditingTime(false);
      showToast('Tid uppdaterad', 'success');
    } catch (error) {
      showToast('Kunde inte uppdatera tid', 'error');
    }
  }, [onTimeChange, showToast]); 

  const removing = localRemoving || isRemoving;
  const hasValidTime = item.valdTid?.datum && item.valdTid?.tid;

  return (
    <div 
      className={`
        group bg-white rounded-2xl border border-gray-200 p-6 
        transition-all duration-300 hover:shadow-xl hover:border-gray-300
        ${removing ? 'opacity-50 pointer-events-none' : ''}
        ${!hasValidTime ? 'border-l-4 border-l-orange-400' : ''}
        ${className}
      `}
      role="article"
      aria-labelledby={`cart-item-${item.cartId}`}
    >
      {/* Warning for missing time */}
      {!hasValidTime && (
        <div className="flex items-center gap-2 mb-4 p-3 bg-orange-50 border border-orange-200 rounded-lg">
          <AlertCircle className="w-4 h-4 text-orange-600 flex-shrink-0" />
          <span className="text-sm text-orange-800">
            Denna tjänst saknar bokad tid. Lägg till en tid för att kunna slutföra köpet.
          </span>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Service Image */}
        <div className="w-full lg:w-36 h-36 flex-shrink-0 relative group">
          {item.bild && !imageError ? (
            <img
              src={item.bild}
              alt={`Bild för ${item.titel}`}
              className="w-full h-full object-cover rounded-xl group-hover:scale-105 transition-transform duration-300"
              onError={() => setImageError(true)}
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-blue-100 via-purple-50 to-gray-100 rounded-xl flex items-center justify-center">
              <ShoppingBag className="w-10 h-10 text-gray-400" />
            </div>
          )}
          
          {/* Discount badge */}
          {item.rabatt && (
            <div className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">
              -{item.rabatt}%
            </div>
          )}
        </div>

        {/* Service Details */}
        <div className="flex-1 min-w-0">
          {/* Header with actions */}
          <div className="flex justify-between items-start mb-4">
            <div className="flex-1 pr-4">
              <h3 
                id={`cart-item-${item.cartId}`}
                className="text-xl font-bold text-gray-900 line-clamp-2 mb-2"
              >
                {item.titel}
              </h3>
              
              {item.foretagsNamn && (
                <Link 
                  to={`/katalog/${encodeURIComponent(item.foretagsNamn)}`}
                  className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800 hover:underline font-medium"
                >
                  <Sparkles className="w-3 h-3 mr-1" />
                  {item.foretagsNamn}
                </Link>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-1">
              <button
                onClick={handleToggleFavorite}
                className={`p-2 rounded-lg transition-all duration-200 ${
                  isFavorited 
                    ? 'text-red-500 bg-red-50 hover:bg-red-100' 
                    : 'text-gray-400 hover:text-red-500 hover:bg-red-50'
                }`}
                aria-label={isFavorited ? 'Ta bort från favoriter' : 'Lägg till i favoriter'}
              >
                <Heart className={`w-4 h-4 ${isFavorited ? 'fill-current' : ''}`} />
              </button>
              
              <button
                onClick={handleRemove}
                disabled={removing}
                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all duration-200 disabled:opacity-50"
                aria-label={`Ta bort ${item.titel} från kundvagnen`}
              >
                {removing ? (
                  <div className="animate-spin w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Location & Rating */}
          <div className="flex flex-wrap items-center gap-4 mb-4 text-sm text-gray-600">
            {item.plats && (
              <div className="flex items-center bg-gray-50 px-2 py-1 rounded-lg">
                <MapPin className="w-4 h-4 mr-1 flex-shrink-0" />
                <span className="truncate">{item.plats}</span>
              </div>
            )}

            {item.betyg && (
              <div className="flex items-center bg-yellow-50 px-2 py-1 rounded-lg">
                <Star className="w-4 h-4 text-yellow-400 fill-current mr-1" />
                <span className="font-medium">
                  {item.betyg} ({item.antalRecensioner || 0})
                </span>
              </div>
            )}
          </div>

          {/* Description */}
          {item.beskrivning && (
            <p className="text-gray-600 mb-4 line-clamp-2 leading-relaxed">
              {item.beskrivning}
            </p>
          )}

          {/* Sub-services */}
          {item.undertjanster && item.undertjanster.length > 0 && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm font-semibold text-green-800 mb-2 flex items-center">
                <Gift className="w-4 h-4 mr-1" />
                Inkluderade tjänster:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {item.undertjanster.slice(0, 4).map((service, index) => (
                  <div key={index} className="flex items-center text-sm text-green-700">
                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-2 flex-shrink-0" />
                    <span className="truncate">{service}</span>
                  </div>
                ))}
              </div>
              {item.undertjanster.length > 4 && (
                <p className="text-xs text-green-600 mt-2 font-medium">
                  +{item.undertjanster.length - 4} fler tjänster
                </p>
              )}
            </div>
          )}

          {/* Time & Duration */}
          {editingTime ? (
            <TimeSlotEditor
              item={item}
              onTimeChange={handleTimeChange}
              onCancel={() => setEditingTime(false)}
            />
          ) : (
            <div className="mb-4">
              {(item.valdTid || item.duration) && (
                <div className="flex flex-wrap gap-3 text-sm p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  {item.valdTid && (
                    <>
                      <div className="flex items-center text-blue-700">
                        <Calendar className="w-4 h-4 mr-1" />
                        <span className="font-medium">{formatDate(item.valdTid.datum)}</span>
                      </div>
                      <div className="flex items-center text-blue-700">
                        <Clock className="w-4 h-4 mr-1" />
                        <span className="font-medium">{formatTime(item.valdTid.tid)}</span>
                      </div>
                    </>
                  )}
                  {item.duration && (
                    <div className="flex items-center text-blue-600">
                      <Clock className="w-4 h-4 mr-1" />
                      <span>Varaktighet: {item.duration}</span>
                    </div>
                  )}
                </div>
              )}
              
              {!hasValidTime && (
                <button
                  onClick={() => setEditingTime(true)}
                  className="text-sm text-orange-600 hover:text-orange-700 font-medium underline"
                >
                  + Lägg till bokad tid
                </button>
              )}
            </div>
          )}

          {/* Price and quantity */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pt-4 border-t border-gray-100 gap-4">
            <div className="flex items-center space-x-4">
              <div className="flex flex-col">
                {item.rabatt ? (
                  <>
                    <div className="flex items-center space-x-2">
                      <span className="text-2xl font-bold text-green-600">
                        {formatPrice(discountedPrice)}
                      </span>
                      <span className="text-sm text-gray-500 line-through">
                        {formatPrice(originalPrice)}
                      </span>
                    </div>
                    <span className="text-xs text-green-600 font-medium">
                      Du sparar {formatPrice(originalPrice - discountedPrice)}
                    </span>
                  </>
                ) : (
                  <span className="text-2xl font-bold text-gray-900">
                    {formatPrice(discountedPrice)}
                  </span>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Edit time button */}
              {hasValidTime && (
                <button
                  onClick={() => setEditingTime(true)}
                  className="flex items-center text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  <Edit className="w-3 h-3 mr-1" />
                  Ändra tid
                </button>
              )}
              
              {/* Quantity selector */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Antal:</span>
                <QuantitySelector
                  quantity={item.quantity || 1}
                  onQuantityChange={(newQuantity) => onQuantityChange?.(item.cartId, newQuantity)}
                  min={1}
                  max={10}
                  disabled={removing}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

CartItem.propTypes = {
  item: PropTypes.shape({
    cartId: PropTypes.string.isRequired,
    titel: PropTypes.string.isRequired,
    pris: PropTypes.number.isRequired,
    quantity: PropTypes.number,
    foretagsNamn: PropTypes.string,
    bild: PropTypes.string,
    beskrivning: PropTypes.string,
    undertjanster: PropTypes.arrayOf(PropTypes.string),
    valdTid: PropTypes.shape({
      datum: PropTypes.string,
      tid: PropTypes.string
    }),
    plats: PropTypes.string,
    betyg: PropTypes.number,
    antalRecensioner: PropTypes.number,
    duration: PropTypes.string,
    rabatt: PropTypes.number,
    isFavorited: PropTypes.bool
  }).isRequired,
  onRemove: PropTypes.func.isRequired,
  onQuantityChange: PropTypes.func,
  onTimeChange: PropTypes.func,
  onToggleFavorite: PropTypes.func,
  className: PropTypes.string,
  isRemoving: PropTypes.bool
};

// ===============================================
// 📭 ENHANCED EMPTY CART COMPONENT
// ===============================================
function EmptyCart({ onContinueShopping }) {
  const navigate = useNavigate();

  return (
    <div className="text-center py-20">
      {/* Animated empty state */}
      <div className="relative w-40 h-40 mx-auto mb-8">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-100 to-purple-100 rounded-full animate-pulse" />
        <div className="absolute inset-4 bg-white rounded-full flex items-center justify-center shadow-lg">
          <ShoppingBag className="w-16 h-16 text-gray-400" />
        </div>
      </div>
      
      <h2 className="text-xl sm:text-2xl font-bold mb-4">Din kundvagn</h2>
      
      <p className="text-gray-600 mb-12 max-w-lg mx-auto text-lg leading-relaxed">
        Upptäck vårt stora utbud av professionella tjänster och hitta precis det du behöver för ditt hem!
      </p>

      {/* Primary actions */}
      <div className="space-y-6">
        <button
          onClick={onContinueShopping}
          className="inline-flex items-center px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold rounded-2xl hover:from-blue-700 hover:to-purple-700 transform hover:scale-105 transition-all duration-300 shadow-lg hover:shadow-xl"
        >
          <ShoppingBag className="w-5 h-5 mr-3" />
          Utforska alla tjänster
        </button>
        
        <div className="flex flex-col sm:flex-row justify-center gap-4 text-sm">
          <Link 
            to="/erbjudanden" 
            className="text-blue-600 hover:text-blue-800 hover:underline font-medium flex items-center justify-center"
          >
            🎯 Aktuella erbjudanden
          </Link>
          <Link 
            to="/favoriter" 
            className="text-purple-600 hover:text-purple-800 hover:underline font-medium flex items-center justify-center"
          >
            💜 Mina favoriter
          </Link>
        </div>
      </div>
    </div>
  );
}

EmptyCart.propTypes = {
  onContinueShopping: PropTypes.func.isRequired
};

// ===============================================
// 🛒 MAIN CARTPAGE COMPONENT
// ===============================================
export default function CartPage() {
  const { 
    items, 
    removeById, 
    totalPrice: cartTotalPrice, 
    totalItems: cartTotalItems, 
    updateQuantity,
    updateTimeSlot,
    toggleFavorite
  } = useKundvagn();
  const navigate = useNavigate();
  const { showToast } = useToast();
  
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [removingItems, setRemovingItems] = useState(new Set());

  // ✅ FIXAT: Memoized calculations med korrekt dependencies
  const totalItems = cartTotalItems;
  const totalPrice = cartTotalPrice;
  const itemsWithMissingTime = useMemo(() => 
    items.filter(item => !item.valdTid?.datum || !item.valdTid?.tid), 
    [items]
  );

  const handleCheckout = useCallback(async () => {
    if (items.length === 0) {
      showToast('Din kundvagn är tom', 'warning');
      return;
    }

    if (itemsWithMissingTime.length > 0) {
      showToast(
        `${itemsWithMissingTime.length} tjänst(er) saknar bokad tid. Lägg till tider för att fortsätta.`, 
        'warning'
      );
      return;
    }

    setCheckoutLoading(true);
    try {
      // Simulate checkout preparation
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      navigate('/betalning', { 
        state: { 
          fromCart: true,
          items: items,
          totalPrice: totalPrice,
          timestamp: Date.now()
        }
      });
    } catch (error) {
      console.error('Checkout error:', error);
      showToast('Ett fel uppstod. Försök igen.', 'error');
    } finally {
      setCheckoutLoading(false);
    }
  }, [items, itemsWithMissingTime, navigate, showToast, totalPrice]);

  const handleContinueShopping = useCallback(() => {
    navigate('/katalog');
  }, [navigate]);

  const handleRemoveItem = useCallback(async (cartId) => {
    setRemovingItems(prev => new Set(prev).add(cartId));
    
    try {
      await removeById(cartId);
    } catch (error) {
      console.error('Error removing item:', error);
      setRemovingItems(prev => {
        const newSet = new Set(prev);
        newSet.delete(cartId);
        return newSet;
      });
      throw error;
    } finally {
      setRemovingItems(prev => {
        const newSet = new Set(prev);
        newSet.delete(cartId);
        return newSet;
      });
    }
  }, [removeById]);

  const handleQuantityChange = useCallback(async (cartId, newQuantity) => {
    try {
      await updateQuantity?.(cartId, newQuantity);
      showToast('Antal uppdaterat', 'success');
    } catch (error) {
      showToast('Kunde inte uppdatera antal', 'error');
    }
  }, [updateQuantity, showToast]);

  const handleTimeChange = useCallback(async (cartId, newTime) => {
    try {
      await updateTimeSlot?.(cartId, newTime);
    } catch (error) {
      throw error;
    }
  }, [updateTimeSlot]);

  const handleToggleFavorite = useCallback(async (cartId) => {
    try {
      await toggleFavorite?.(cartId);
    } catch (error) {
      throw error;
    }
  }, [toggleFavorite]);

  // Empty state
  if (!items || items.length === 0) {
    return (
      <div className="page-container-purple">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          {/* Header */}
          <div className="mb-8">
            <button
              onClick={() => navigate(-1)}
              className="flex items-center text-gray-600 hover:text-gray-900 mb-6 transition-colors p-3 -ml-3 rounded-xl hover:bg-white hover:shadow-md"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Tillbaka
            </button>
            <h1 className="text-5xl font-bold text-gray-900">Kundvagn</h1>
          </div>

          <EmptyCart onContinueShopping={handleContinueShopping} />
        </div>
      </div>
    );
  }

  return (
    <div className="page-container-purple">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-6 transition-colors p-3 -ml-3 rounded-xl hover:bg-white hover:shadow-md"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Tillbaka
          </button>
          
          <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center gap-6">
            <div>
              <h1 className="text-5xl font-bold text-gray-900 mb-3">
                Kundvagn
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-lg">
                <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-semibold">
                  {totalItems} {totalItems === 1 ? 'tjänst' : 'tjänster'}
                </span>
                <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full font-semibold">
                  {formatPrice(totalPrice)}
                </span>
                {itemsWithMissingTime.length > 0 && (
                  <span className="bg-orange-100 text-orange-800 px-3 py-1 rounded-full font-semibold">
                    {itemsWithMissingTime.length} utan tid
                  </span>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <ClearCartButton 
                variant="outline" 
                size="medium"
                className="shadow-lg hover:shadow-xl"
              />
            </div>
          </div>
        </div>

        {/* Warning for missing times */}
        {itemsWithMissingTime.length > 0 && (
          <div className="mb-8 p-4 bg-orange-50 border-l-4 border-orange-400 rounded-lg">
            <div className="flex items-start">
              <AlertCircle className="w-5 h-5 text-orange-600 mt-0.5 mr-3 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-orange-800">
                  Några tjänster saknar bokad tid
                </h3>
                <p className="text-orange-700 text-sm mt-1">
                  Du måste lägga till bokade tider för alla tjänster innan du kan slutföra köpet.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Progress indicator */}
        <div className="mb-12">
          <div className="flex items-center justify-center">
            <div className="flex items-center space-x-6 text-sm">
              <div className="flex items-center">
                <div className="w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold shadow-lg">
                  1
                </div>
                <span className="ml-3 font-bold text-blue-600">Kundvagn</span>
              </div>
              <div className="w-16 h-1 bg-gray-300 rounded-full"></div>
              <div className="flex items-center">
                <div className="w-10 h-10 bg-gray-300 text-gray-600 rounded-full flex items-center justify-center font-bold">
                  2
                </div>
                <span className="ml-3 text-gray-500">Kassa</span>
              </div>
              <div className="w-16 h-1 bg-gray-300 rounded-full"></div>
              <div className="flex items-center">
                <div className="w-10 h-10 bg-gray-300 text-gray-600 rounded-full flex items-center justify-center font-bold">
                  3
                </div>
                <span className="ml-3 text-gray-500">Bekräftelse</span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-2">
            <div className="space-y-6">
              {items.map((item) => (
                <CartItem
                  key={item.cartId}
                  item={item}
                  onRemove={handleRemoveItem}
                  onQuantityChange={handleQuantityChange}
                  onTimeChange={handleTimeChange}
                  onToggleFavorite={handleToggleFavorite}
                  isRemoving={removingItems.has(item.cartId)}
                />
              ))}
            </div>

            {/* Continue Shopping */}
            <div className="mt-12 pt-8 border-t border-gray-200">
              <button
                onClick={handleContinueShopping}
                className="group flex items-center text-blue-600 hover:text-blue-700 font-semibold transition-all duration-200 p-3 rounded-xl hover:bg-blue-50"
              >
                <ArrowLeft className="w-5 h-5 mr-3 group-hover:-translate-x-1 transition-transform" />
                Fortsätt handla fler tjänster
              </button>
            </div>
          </div>

          {/* Cart Summary */}
          <div className="lg:col-span-1">
            <div className="sticky top-8">
              <CartSummary 
                onCheckout={handleCheckout}
                loading={checkoutLoading}
                disabled={removingItems.size > 0 || itemsWithMissingTime.length > 0}
                missingTimeCount={itemsWithMissingTime.length}
              />
            </div>
          </div>
        </div>

        {/* Accessibility live region */}
        <div 
          aria-live="polite" 
          aria-atomic="true" 
          className="sr-only"
          id="cart-updates"
        />
      </div>
    </div>
  );
}