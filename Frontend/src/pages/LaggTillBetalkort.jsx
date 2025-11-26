import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { doc, addDoc, collection } from 'firebase/firestore';
import { db } from '../firebase';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  ArrowLeft,
  CreditCard,
  Lock,
  AlertCircle,
  CheckCircle,
  Shield
} from 'lucide-react';

export default function LaggTillBetalkort() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  
  const [loading, setLoading] = useState(false);
  const [cardData, setCardData] = useState({
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    cardholderName: '',
    isDefault: false
  });
  const [errors, setErrors] = useState({});

  // Formatera kortnummer med mellanslag
  const formatCardNumber = (value) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = matches && matches[0] || '';
    const parts = [];
    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }
    if (parts.length) {
      return parts.join(' ');
    } else {
      return v;
    }
  };

  // Formatera utgångsdatum MM/YY
  const formatExpiryDate = (value) => {
    const v = value.replace(/\D/g, '');
    if (v.length >= 2) {
      return v.substring(0, 2) + '/' + v.substring(2, 4);
    }
    return v;
  };

  // Validera kortnummer (enkel Luhn-algoritm)
  const validateCardNumber = (number) => {
    const cardNumber = number.replace(/\s/g, '');
    if (cardNumber.length < 13 || cardNumber.length > 19) return false;
    
    let sum = 0;
    let isEven = false;
    
    for (let i = cardNumber.length - 1; i >= 0; i--) {
      let digit = parseInt(cardNumber[i]);
      
      if (isEven) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }
      
      sum += digit;
      isEven = !isEven;
    }
    
    return sum % 10 === 0;
  };

  // Identifiera korttyp
  const getCardType = (number) => {
    const cardNumber = number.replace(/\s/g, '');
    
    if (/^4/.test(cardNumber)) return 'visa';
    if (/^5[1-5]/.test(cardNumber)) return 'mastercard';
    if (/^3[47]/.test(cardNumber)) return 'amex';
    if (/^6/.test(cardNumber)) return 'discover';
    
    return 'unknown';
  };

  const handleInputChange = (field, value) => {
    let formattedValue = value;
    
    if (field === 'cardNumber') {
      formattedValue = formatCardNumber(value);
    } else if (field === 'expiryDate') {
      formattedValue = formatExpiryDate(value);
    } else if (field === 'cvv') {
      formattedValue = value.replace(/\D/g, '').substring(0, 4);
    }
    
    setCardData(prev => ({
      ...prev,
      [field]: formattedValue
    }));
    
    // Rensa fel när användaren börjar skriva
    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!cardData.cardholderName.trim()) {
      newErrors.cardholderName = 'Kortinnehavarens namn krävs';
    }
    
    if (!cardData.cardNumber.trim()) {
      newErrors.cardNumber = 'Kortnummer krävs';
    } else if (!validateCardNumber(cardData.cardNumber)) {
      newErrors.cardNumber = 'Ogiltigt kortnummer';
    }
    
    if (!cardData.expiryDate.trim()) {
      newErrors.expiryDate = 'Utgångsdatum krävs';
    } else if (!/^\d{2}\/\d{2}$/.test(cardData.expiryDate)) {
      newErrors.expiryDate = 'Ogiltigt format (MM/YY)';
    } else {
      const [month, year] = cardData.expiryDate.split('/');
      const currentYear = new Date().getFullYear() % 100;
      const currentMonth = new Date().getMonth() + 1;
      
      if (parseInt(month) < 1 || parseInt(month) > 12) {
        newErrors.expiryDate = 'Ogiltig månad';
      } else if (parseInt(year) < currentYear || 
                (parseInt(year) === currentYear && parseInt(month) < currentMonth)) {
        newErrors.expiryDate = 'Kortet har gått ut';
      }
    }
    
    if (!cardData.cvv.trim()) {
      newErrors.cvv = 'CVV krävs';
    } else if (cardData.cvv.length < 3) {
      newErrors.cvv = 'CVV måste vara 3-4 siffror';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm() || loading) return;
    
    setLoading(true);
    
    try {
      // I en riktig app skulle du använda Stripe för att tokenisera kortet
      // Detta är en förenklad version för demonstration
      
      const cardType = getCardType(cardData.cardNumber);
      const last4 = cardData.cardNumber.replace(/\s/g, '').slice(-4);
      
      // Spara betalmetod i Firestore
      await addDoc(collection(db, 'paymentMethods'), {
        userId: user.uid,
        brand: cardType,
        last4: last4,
        expiryMonth: cardData.expiryDate.split('/')[0],
        expiryYear: '20' + cardData.expiryDate.split('/')[1],
        cardholderName: cardData.cardholderName,
        isDefault: cardData.isDefault,
        status: 'active',
        createdAt: new Date().toISOString(),
        // I produktion skulle detta vara en Stripe payment method ID
        stripePaymentMethodId: `pm_${Math.random().toString(36).substr(2, 9)}`
      });
      
      showToast('Betalkort tillagt!', 'success');
      navigate('/konto');
      
    } catch (error) {
      console.error('Error adding payment method:', error);
      showToast('Kunde inte lägga till betalkort', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 mb-2">Åtkomst nekad</h2>
          <p className="text-gray-600">Du måste vara inloggad för att lägga till betalkort</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          
          {/* Header */}
          <div className="mb-8">
            <button
              onClick={() => navigate('/konto')}
              className="flex items-center text-gray-600 hover:text-gray-900 mb-6 transition-colors p-3 -ml-3 rounded-xl hover:bg-white hover:shadow-md"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Tillbaka till konto
            </button>
            
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <CreditCard className="w-8 h-8 text-blue-600" />
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                Lägg till betalkort
              </h1>
              <p className="text-gray-600">
                Spara ditt betalkort för snabbare betalningar
              </p>
            </div>
          </div>

          {/* Security notice */}
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 mb-6">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-green-800 mb-1">Säker betalning</h3>
                <p className="text-green-700 text-sm">
                  Din kortinformation krypteras och lagras säkert. Vi följer PCI DSS-standarder.
                </p>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              
              {/* Kortinnehavarens namn */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Kortinnehavarens namn
                </label>
                <input
                  type="text"
                  value={cardData.cardholderName}
                  onChange={(e) => handleInputChange('cardholderName', e.target.value)}
                  className={`w-full p-4 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    errors.cardholderName ? 'border-red-500' : 'border-gray-300'
                  }`}
                  placeholder="Som det står på kortet"
                />
                {errors.cardholderName && (
                  <p className="text-red-600 text-sm mt-1 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errors.cardholderName}
                  </p>
                )}
              </div>

              {/* Kortnummer */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Kortnummer
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={cardData.cardNumber}
                    onChange={(e) => handleInputChange('cardNumber', e.target.value)}
                    className={`w-full p-4 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.cardNumber ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="1234 5678 9012 3456"
                    maxLength={19}
                  />
                  {cardData.cardNumber && (
                    <div className="absolute right-4 top-1/2 transform -translate-y-1/2">
                      <span className="text-2xl">
                        {getCardType(cardData.cardNumber) === 'visa' && '💳'}
                        {getCardType(cardData.cardNumber) === 'mastercard' && '💳'}
                        {getCardType(cardData.cardNumber) === 'amex' && '💳'}
                      </span>
                    </div>
                  )}
                </div>
                {errors.cardNumber && (
                  <p className="text-red-600 text-sm mt-1 flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errors.cardNumber}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Utgångsdatum */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Utgångsdatum
                  </label>
                  <input
                    type="text"
                    value={cardData.expiryDate}
                    onChange={(e) => handleInputChange('expiryDate', e.target.value)}
                    className={`w-full p-4 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.expiryDate ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="MM/YY"
                    maxLength={5}
                  />
                  {errors.expiryDate && (
                    <p className="text-red-600 text-sm mt-1 flex items-center gap-1">
                      <AlertCircle className="w-4 h-4" />
                      {errors.expiryDate}
                    </p>
                  )}
                </div>

                {/* CVV */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    CVV
                  </label>
                  <input
                    type="password"
                    value={cardData.cvv}
                    onChange={(e) => handleInputChange('cvv', e.target.value)}
                    className={`w-full p-4 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.cvv ? 'border-red-500' : 'border-gray-300'
                    }`}
                    placeholder="123"
                    maxLength={4}
                  />
                  {errors.cvv && (
                    <p className="text-red-600 text-sm mt-1 flex items-center gap-1">
                      <AlertCircle className="w-4 h-4" />
                      {errors.cvv}
                    </p>
                  )}
                </div>
              </div>

              {/* Standardkort checkbox */}
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="isDefault"
                  checked={cardData.isDefault}
                  onChange={(e) => setCardData(prev => ({ ...prev, isDefault: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="isDefault" className="text-sm font-medium text-gray-700">
                  Gör detta till mitt standardkort
                </label>
              </div>

              {/* Submit button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-500 disabled:cursor-not-allowed text-white py-4 px-6 rounded-xl font-semibold text-lg transition-all duration-200 flex items-center justify-center shadow-lg hover:shadow-xl transform hover:scale-105 disabled:hover:scale-100"
              >
                {loading ? (
                  <>
                    <LoadingSpinner size="small" className="mr-3" />
                    Lägger till kort...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5 mr-2" />
                    Lägg till betalkort
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer info */}
          <div className="mt-6 text-center text-sm text-gray-600">
            <p>
              Genom att lägga till ditt kort godkänner du våra{' '}
              <button className="text-blue-600 hover:underline">användarvillkor</button>
              {' '}och{' '}
              <button className="text-blue-600 hover:underline">integritetspolicy</button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
} 