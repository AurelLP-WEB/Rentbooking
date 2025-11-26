import React, { useState, useCallback } from 'react';
import { useKundvagn } from '../context/KundvagnContext';
import PropTypes from 'prop-types';
import { Clock, Calendar, MapPin, Star, ShoppingCart, Check } from 'lucide-react';
import { db } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

export const addService = async (serviceData) => {
  try {
    const docRef = await addDoc(collection(db, 'services'), {
      ...serviceData,
      createdAt: serverTimestamp()
    });
    console.log('Service added with ID: ', docRef.id);
    return docRef.id;
  } catch (error) {
    console.error('Error adding service:', error);
    throw error;
  }
};
const TjanstKort = React.memo(function TjanstKort({
  id,
  titel,
  beskrivning,
  undertjanster = [],
  foretagsNamn,
  foretagsEmail,   // 👈 adaugă aici
  foretagId,
  pris,
  valdTid,
  bild,
  betyg,
  antalRecensioner,
  plats,
  duration,
  kategori,
  rabatt,
  className = ''
}) {
  const { dispatch, items } = useKundvagn();
  const [isAdding, setIsAdding] = useState(false);
  const [added, setAdded] = useState(false);

  // Check if already in cart
  const isInCart = items.some(item => 
    item.id === id && 
    item.valdTid?.datum === valdTid?.datum && 
    item.valdTid?.tid === valdTid?.tid
  );

  const handleAddToCart = useCallback(async () => {
    if (isInCart || isAdding) return;
    
    setIsAdding(true);
    
    try {
      dispatch({
        type: 'ADD_ITEM',
        payload: {
          id,
          titel,
          beskrivning,
          undertjanster,
          foretagsNamn,
          foretagsEmail,   // 👈 adaugă aici
          foretagId,
          pris,
          valdTid,
          bild,
          kategori,
          addedAt: new Date().toISOString()
        },
      });
      
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    } catch (error) {
      console.error('Error adding to cart:', error);
    } finally {
      setIsAdding(false);
    }
  }, [id, titel, beskrivning, undertjanster, foretagsNamn, foretagId, pris, valdTid, bild, kategori, isInCart, isAdding, dispatch]);

  const formatPrice = (price) => {
    return new Intl.NumberFormat('sv-SE', {
      style: 'currency',
      currency: 'SEK'
    }).format(price);
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('sv-SE', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    });
  };

  // Price calculation
  const discountedPrice = rabatt ? pris * (1 - rabatt / 100) : pris;

  return (
    <div className={`bg-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden border border-gray-100 ${className}`}>
      {/* Header med bild */}
      {bild && (
        <div className="relative h-48 bg-gray-200">
          <img 
            src={bild} 
            alt={titel}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
          {/* Discount badge */}
          {rabatt && (
            <div className="absolute top-3 right-3 bg-red-500 text-white px-2 py-1 rounded-full text-sm font-semibold">
              -{rabatt}%
            </div>
          )}
          {kategori && (
            <div className="absolute top-3 left-3 bg-black bg-opacity-50 text-white px-2 py-1 rounded-full text-xs">
              {kategori}
            </div>
          )}
        </div>
      )}

      <div className="p-6">
        {/* Header section */}
        <div className="flex justify-between items-start mb-3">
          <div className="flex-1">
            <h3 className="text-xl font-bold text-gray-900 mb-1">{titel}</h3>
            <div className="flex items-center text-sm text-gray-600">
              <MapPin className="w-4 h-4 mr-1" />
              <span>{foretagsNamn}</span>
              {plats && <span className="ml-2">• {plats}</span>}
            </div>
          </div>
          
          {(betyg || antalRecensioner) && (
            <div className="flex items-center ml-4">
              <Star className="w-4 h-4 text-yellow-400 fill-current" />
              <span className="ml-1 text-sm font-medium">{typeof betyg === 'number' ? betyg.toFixed(1) : 'N/A'}</span>
              {typeof antalRecensioner === 'number' && antalRecensioner > 0 && (
                <span className="ml-1 text-xs text-gray-500">({antalRecensioner})</span>
              )}
            </div>
          )}
        </div>

        {/* Beskrivning */}
        {beskrivning && (
          <p className="text-gray-600 text-sm mb-4 line-clamp-2">
            {beskrivning}
          </p>
        )}

        {/* Undertjänster */}
        {undertjanster.length > 0 && (
          <div className="mb-4">
            <h4 className="text-sm font-semibold text-gray-700 mb-2">Inkluderar:</h4>
            <ul className="space-y-1">
              {undertjanster.slice(0, 3).map((tjänst, index) => (
                <li key={index} className="flex items-center text-sm text-gray-600">
                  <Check className="w-3 h-3 text-green-500 mr-2 flex-shrink-0" />
                  {tjänst}
                </li>
              ))}
              {undertjanster.length > 3 && (
                <li className="text-xs text-gray-500 ml-5">
                  +{undertjanster.length - 3} till
                </li>
              )}
            </ul>
          </div>
        )}

        {/* Tid och duration info */}
        <div className="flex items-center justify-between mb-4 text-sm">
          {valdTid?.datum && valdTid?.tid && (
            <div className="flex items-center text-gray-600">
              <Calendar className="w-4 h-4 mr-1" />
              <span>{formatDate(valdTid.datum)}</span>
              <Clock className="w-4 h-4 ml-3 mr-1" />
              <span>{valdTid.tid}</span>
            </div>
          )}
          
          {duration && (
            <div className="flex items-center text-gray-500">
              <Clock className="w-4 h-4 mr-1" />
              <span>{duration}</span>
            </div>
          )}
        </div>

        {/* Pris section */}
        <div className="flex items-center justify-between mb-4 pt-4 border-t border-gray-100">
          <div className="flex flex-col">
            {rabatt ? (
              <>
                <span className="text-lg font-bold text-green-600">
                  {formatPrice(discountedPrice)}
                </span>
                <span className="text-sm text-gray-500 line-through">
                  {formatPrice(pris)}
                </span>
              </>
            ) : (
              <span className="text-xl font-bold text-gray-900">
                {formatPrice(pris)}
              </span>
            )}
          </div>

          {/* Add to cart button */}
          <button
            onClick={handleAddToCart}
            disabled={isInCart || isAdding}
            className={`
              flex items-center px-6 py-2 rounded-lg font-semibold transition-all duration-200
              ${isInCart 
                ? 'bg-green-100 text-green-700 border border-green-200' 
                : added
                ? 'bg-green-600 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white hover:shadow-md'
              }
              ${isAdding ? 'opacity-75 cursor-not-allowed' : ''}
            `}
          >
            {isAdding ? (
              <div className="flex items-center">
                <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full mr-2"></div>
                Lägger till...
              </div>
            ) : isInCart ? (
              <div className="flex items-center">
                <Check className="w-4 h-4 mr-2" />
                I kundvagn
              </div>
            ) : added ? (
              <div className="flex items-center">
                <Check className="w-4 h-4 mr-2" />
                Tillagd!
              </div>
            ) : (
              <div className="flex items-center">
                <ShoppingCart className="w-4 h-4 mr-2" />
                Lägg till
              </div>
            )}
          </button>
        </div>
      </div>
    </div>
  );
});

TjanstKort.propTypes = {
  id: PropTypes.string.isRequired,
  titel: PropTypes.string.isRequired,
  beskrivning: PropTypes.string,
  undertjanster: PropTypes.arrayOf(PropTypes.string),
  foretagsNamn: PropTypes.string.isRequired,
  foretagsEmail: PropTypes.string,
 foretagId: PropTypes.string.isRequired,
  pris: PropTypes.number.isRequired,
  valdTid: PropTypes.shape({
    datum: PropTypes.string.isRequired,
    tid: PropTypes.string.isRequired,
  }),
  bild: PropTypes.string,
  betyg: PropTypes.number,
  antalRecensioner: PropTypes.number,
  plats: PropTypes.string,
  duration: PropTypes.string,
  kategori: PropTypes.string,
  rabatt: PropTypes.number,
  className: PropTypes.string,
};

export default TjanstKort;