import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

import { useKundvagn } from '../context/KundvagnContext';
import { useToast } from '../context/ToastProvider';
import QuickAddButton from '../components/QuickAddButton';

import LoadingSpinner from '../components/LoadingSpinner';
import { 
  CalendarDays, 
  ArrowLeft, 
  RefreshCw, 
  ShoppingCart,
  Star,
  MapPin,
  Clock
} from 'lucide-react';

// Service cache för att undvika onödiga API-anrop
const serviceCache = new Map();
const CACHE_DURATION = 5 * 60 * 1000; // 5 minuter

// Utility functions
const isValidServiceId = (id) => {
  return id && typeof id === 'string' && id.length > 0 && /^[a-zA-Z0-9_-]+$/.test(id);
};

const formatPrice = (price) => {
  if (!price || price === 0) return 'Pris på förfrågan';
  return new Intl.NumberFormat('sv-SE', {
    style: 'currency',
    currency: 'SEK',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(price);
};

export default function BookingPage() {
  const { tjanstId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { addToast } = useToast();
  const { dispatch } = useKundvagn();
  const [selectedService, setSelectedService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  // ✅ VALIDERING: Kontrollera att datum och tid finns innan bokningsprocessen startas
  useEffect(() => {
    const selectedDate = location.state?.selectedDate || location.state?.date;
    const selectedTime = location.state?.selectedTime || location.state?.time;
    
    if (!selectedDate || !selectedTime) {
      // Om inget datum/tid valts, omdirigera till kalendern
      addToast('Du måste välja datum och tid först', 'warning');
      
      // Försök hitta företagsnamnet för att navigera till rätt kalender
      if (selectedService?.foretagsNamn) {
        navigate(`/foretag/${selectedService.foretagsNamn}/kalender?serviceId=${tjanstId}`, {
          state: { 
            from: 'booking-page',
            message: 'Välj datum och tid för att fortsätta med bokningen'
          }
        });
      } else {
        // Fallback till katalogen om vi inte har företagsnamnet än
        navigate('/katalog', {
          state: { 
            message: 'Välj datum och tid för att boka en tjänst'
          }
        });
      }
      return;
    }
  }, [location.state, selectedService, navigate, addToast, tjanstId]);


  const abortControllerRef = useRef(null);

  // ✅ FLYTTA isValidId UTANFÖR useCallback för att undvika dependency issues
  const isValidId = useCallback(() => {
    return isValidServiceId(tjanstId);
  }, [tjanstId]);

  const fetchService = useCallback(async (useCache = true) => {
    const validId = isValidId();
    
    if (!validId) {
      setError({
        type: 'invalid_id',
        message: 'Ogiltigt tjänst-ID',
        suggestion: 'Kontrollera att länken är korrekt eller gå till katalogen.'
      });
      setLoading(false);
      return;
    }

    // Kontrollera cache först
    if (useCache) {
      const cached = serviceCache.get(tjanstId);
      if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
        setSelectedService(cached.data);
        setLoading(false);
        return;
      }
    }

    // Avbryt föregående request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    abortControllerRef.current = new AbortController();

    try {
      setError(null);
      
      const serviceDoc = await getDoc(doc(db, 'foretagTjanster', tjanstId));
      
      if (serviceDoc.exists()) {
        const serviceData = { id: serviceDoc.id, ...serviceDoc.data() };
        
        // Validera data
        if (!serviceData.huvudtjanst || !serviceData.foretagsNamn) {
          throw new Error('Ofullständig tjänstdata');
        }

        setSelectedService(serviceData);
        
        // Spara i cache
        serviceCache.set(tjanstId, {
          data: serviceData,
          timestamp: Date.now()
        });

        // Analytics/tracking
        if (window.gtag) {
          window.gtag('event', 'view_service', {
            service_id: tjanstId,
            service_name: serviceData.huvudtjanst,
            company: serviceData.foretagsNamn
          });
        }

      } else {
        setError({
          type: 'not_found',
          message: 'Tjänsten hittades inte',
          suggestion: 'Tjänsten kanske har tagits bort eller flyttats. Prova att söka i katalogen.'
        });
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        return; // Request avbruten, inget fel
      }

      console.error('Fel vid hämtning av tjänst:', err);
      
      let errorType = 'generic';
      let message = 'Kunde inte hämta tjänstinformation';
      let suggestion = 'Kontrollera din internetanslutning och försök igen.';

      if (err.code === 'permission-denied') {
        errorType = 'permission';
        message = 'Åtkomst nekad';
        suggestion = 'Du saknar behörighet att visa denna tjänst.';
      } else if (err.code === 'unavailable') {
        errorType = 'network';
        message = 'Tjänsten är tillfälligt otillgänglig';
        suggestion = 'Försök igen om en stund.';
      }

      setError({ type: errorType, message, suggestion, originalError: err });
    } finally {
      setLoading(false);
      setIsRetrying(false);
    }
  }, [tjanstId, isValidId]);

  // ✅ UPPDATERA useEffect med korrekt dependency
  useEffect(() => {
    const validId = isValidId();
    if (validId) {
      fetchService();
    }

    // Cleanup
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchService, isValidId]);

  const handleRetry = useCallback(() => {
    if (retryCount >= 3) {
      addToast('För många försök. Kontakta kundtjänst för hjälp.', 'error');
      return;
    }

    setIsRetrying(true);
    setRetryCount(prev => prev + 1);
    setLoading(true);
    
    // Vänta lite innan retry
    setTimeout(() => {
      fetchService(false); // Skippa cache vid retry
    }, 1000);
  }, [retryCount, addToast, fetchService]);



  const goBack = useCallback(() => {
    // Intelligent navigation - gå till föregående sida eller katalog
    if (location.state?.from === 'calendar' && location.state?.calendarUrl) {
      // Tillbaka till specifik kalender
      navigate(location.state.calendarUrl);
    } else if (location.state?.from === 'calendar') {
      // Fallback - gå tillbaka i historik
      navigate(-1);
    } else if (location.state?.from && location.state.from !== 'calendar') {
      navigate(location.state.from);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/katalog');
    }
  }, [location.state, navigate]);

  const handleQuickAddSuccess = useCallback(() => {
    addToast('Tjänst tillagd i kundvagn!', 'success');
  }, [addToast]);







  const handleContinueToPayment = useCallback(() => {
    if (!selectedService) {
      addToast('Ingen tjänst vald', 'error');
      return;
    }

    // ✅ VALIDERING: Kontrollera att datum och tid finns
    const selectedDate = location.state?.selectedDate || location.state?.date;
    const selectedTime = location.state?.selectedTime || location.state?.time;
    
    if (!selectedDate || !selectedTime) {
      addToast('Du måste välja datum och tid först', 'error');
      return;
    }

    // Skapa bokningsdata
    const bookingData = {
      serviceId: selectedService.id,
      serviceName: selectedService.huvudtjanst,
      foretagsID: selectedService.foretagsID,
      foretagsNamn: selectedService.foretagsNamn,
      pris: selectedService.pris,
      selectedDate: selectedDate,
      selectedTime: selectedTime,
      timestamp: new Date().toISOString(),
      status: 'pending'
    };

    // Navigera till bekräftelsesidan med bokningsdata
    navigate('/bekrafta-bokning', {
      state: {
        bookingData,
        from: 'booking-page'
      }
    });
  }, [selectedService, location.state, navigate, addToast]);

  if (loading) {
    return (
      <div className="page-container-purple">
        <div className="container mx-auto p-6 center-container min-h-[60vh]">
          <div className="text-center bg-white rounded-2xl p-8 shadow-lg">
            <LoadingSpinner size="large" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    const getErrorIcon = () => {
      switch (error.type) {
        case 'not_found': return '🔍';
        case 'permission': return '🔒';
        case 'network': return '📡';
        case 'invalid_id': return '⚠️';
        default: return '❌';
      }
    };

    const getErrorColor = () => {
      switch (error.type) {
        case 'not_found': return 'bg-yellow-50 border-yellow-200 text-yellow-800';
        case 'permission': return 'bg-red-50 border-red-200 text-red-800';
        case 'network': return 'bg-blue-50 border-blue-200 text-blue-800';
        case 'invalid_id': return 'bg-orange-50 border-orange-200 text-orange-800';
        default: return 'bg-red-50 border-red-200 text-red-800';
      }
    };

    const getButtonColor = () => {
      switch (error.type) {
        case 'not_found': return 'bg-yellow-600 hover:bg-yellow-700';
        case 'permission': return 'bg-red-600 hover:bg-red-700';
        case 'network': return 'bg-blue-600 hover:bg-blue-700';
        case 'invalid_id': return 'bg-orange-600 hover:bg-orange-700';
        default: return 'bg-red-600 hover:bg-red-700';
      }
    };

    const getTextColor = () => {
      switch (error.type) {
        case 'not_found': return 'text-yellow-600';
        case 'permission': return 'text-red-600';
        case 'network': return 'text-blue-600';
        case 'invalid_id': return 'text-orange-600';
        default: return 'text-red-600';
      }
    };

    const colorClasses = getErrorColor();
    const buttonColorClasses = getButtonColor();
    const textColorClasses = getTextColor();

    return (
      <div className="page-container-purple">
        <div className="container mx-auto p-6">
          <div className="max-w-2xl mx-auto">
            <div className={`${colorClasses} rounded-2xl p-8 text-center shadow-lg border`}>
              <div className="text-6xl mb-4">{getErrorIcon()}</div>
              <h2 className="text-2xl font-bold mb-2">
                {error.message}
              </h2>
              <p className={`${textColorClasses} mb-6`}>
                {error.suggestion}
              </p>
              
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                {retryCount < 3 && error.type !== 'invalid_id' && error.type !== 'not_found' && (
                  <button
                    onClick={handleRetry}
                    disabled={isRetrying}
                    className={`px-6 py-3 ${buttonColorClasses} text-white rounded-xl transition-colors font-semibold flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {isRetrying ? (
                      <>
                        <LoadingSpinner size="small" className="mr-2" />
                        Försöker igen...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Försök igen {retryCount > 0 && `(${retryCount}/3)`}
                      </>
                    )}
                  </button>
                )}
                
                <button
                  onClick={() => navigate('/katalog')}
                  className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold flex items-center justify-center"
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  Gå till katalog
                </button>
                
                <button
                  onClick={goBack}
                  className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-semibold flex items-center justify-center"
                >
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Tillbaka
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container-purple-indigo">
      <div className="container mx-auto p-6">
        <div className="max-w-4xl mx-auto">
          {/* Progress Bar */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-gray-600">Bokningsprocess</span>
              <span className="text-sm font-medium text-blue-600">Steg 1 av 3</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="progress-bar w-1/3"></div>
            </div>
            <div className="flex justify-between mt-2 text-xs text-gray-500">
              <span className="font-medium text-blue-600">Välj tid</span>
              <span>Bekräftelse</span>
              <span>Betalning</span>
            </div>
          </div>

          {/* Breadcrumbs */}
          <nav className="mb-6 text-sm text-gray-600">
            <ol className="flex items-center space-x-2">
              <li>
                <button 
                  onClick={() => navigate('/')}
                  className="hover:text-blue-600 transition-colors duration-200"
                >
                  Hem
                </button>
              </li>
              <li>→</li>
              <li>
                <button 
                  onClick={() => navigate('/katalog')}
                  className="hover:text-blue-600 transition-colors duration-200"
                >
                  Katalog
                </button>
              </li>
              <li>→</li>
              <li className="text-gray-800 font-medium">Boka tid</li>
            </ol>
          </nav>

          {/* Main content */}
          <div className="bg-white rounded-3xl shadow-xl p-8 mb-8 border border-gray-100 hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center gap-4 mb-8">
              <button
                onClick={goBack}
                className="p-3 hover:bg-gray-100 rounded-xl transition-all duration-200 group"
                aria-label="Gå tillbaka"
              >
                <ArrowLeft className="w-5 h-5 text-gray-600 group-hover:text-blue-600 transition-colors duration-200" />
              </button>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
                  <CalendarDays className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">Boka tid</h1>
                  <p className="text-gray-600 text-lg">Välj datum och tid för din bokning</p>
                </div>
              </div>
            </div>

            {selectedService && (
              <div className="info-box-booking">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                  <div className="flex-1">
                    <h2 className="text-3xl font-bold text-blue-900 mb-3">
                      {selectedService.huvudtjanst}
                    </h2>
                    
                    <div className="flex flex-wrap items-center gap-6 text-blue-700 mb-4">
                      <div className="flex items-center gap-2 bg-white px-3 py-1 rounded-full shadow-sm">
                        <MapPin className="w-4 h-4" />
                        <span className="font-medium">{selectedService.foretagsNamn}</span>
                      </div>
                      
                      {selectedService.stad && (
                        <div className="flex items-center gap-2 bg-white px-3 py-1 rounded-full shadow-sm">
                          <span>📍 {selectedService.stad}</span>
                        </div>
                      )}
                      
                      {selectedService.estimatedDuration && (
                        <div className="flex items-center gap-2 bg-white px-3 py-1 rounded-full shadow-sm">
                          <Clock className="w-4 h-4" />
                          <span>{selectedService.estimatedDuration}</span>
                        </div>
                      )}
                    </div>

                    {selectedService.beskrivning && (
                      <p className="text-blue-700 leading-relaxed text-lg">
                        {selectedService.beskrivning}
                      </p>
                    )}
                    
                    {/* Visa vald datum och tid om de finns */}
                    {location.state?.selectedDate && location.state?.selectedTime && (
                      <div className="mt-4 p-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl">
                        <p className="text-green-800 font-semibold text-lg flex items-center gap-2">
                          <span className="text-2xl">📅</span>
                          Vald tid: {location.state.selectedDate}, {location.state.selectedTime}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="lg:text-right">
                    {selectedService.pris && (
                      <div className="bg-white rounded-2xl p-6 border border-blue-300 shadow-lg hover:shadow-xl transition-all duration-300">
                        <div className="flex items-center gap-2 justify-center lg:justify-end">
                          <span className="text-3xl font-bold bg-gradient-to-r from-blue-900 to-indigo-900 bg-clip-text text-transparent">
                            {formatPrice(selectedService.pris)}
                          </span>
                        </div>
                        {selectedService.priceType && (
                          <p className="text-sm text-blue-600 mt-2">
                            {selectedService.priceType}
                          </p>
                        )}
                      </div>
                    )}

                    {selectedService.rating && (
                      <div className="flex items-center gap-1 mt-3 justify-center lg:justify-end">
                        <Star className="w-5 h-5 text-yellow-500 fill-current" />
                        <span className="font-medium text-blue-700 text-lg">
                          {selectedService.rating}
                        </span>
                        {selectedService.reviewCount && (
                          <span className="text-sm text-blue-600">
                            ({selectedService.reviewCount} recensioner)
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>



          {/* Quick add section */}
          {selectedService && (
            <div className="bg-white rounded-3xl shadow-lg p-8 border border-gray-100 mb-6 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-500 rounded-2xl flex items-center justify-center shadow-lg">
                  <ShoppingCart className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-gray-800">
                    Lägg i kundvagn
                  </h3>
                  <p className="text-gray-600">
                    För att välja fler tjänster
                  </p>
                </div>
              </div>
              
              <QuickAddButton 
                service={selectedService}
                variant="secondary"
                successTimeout={3000}
                className="w-full sm:w-auto transform hover:scale-105 transition-all duration-200"
                onSuccess={handleQuickAddSuccess}
                selectedDate={location.state?.selectedDate}
                selectedTime={location.state?.selectedTime}
              />
            </div>
          )}



          {/* Fortsätt till betalning knapp */}
          <div className="sticky bottom-6 z-10">
            <div className="bg-white rounded-3xl shadow-2xl p-6 border border-gray-200">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-center sm:text-left">
                  <h4 className="text-xl font-bold text-gray-800">Klar att boka?</h4>
                  <p className="text-gray-600">Fortsätt till bokningsbekräftelse för att slutföra din bokning</p>
                </div>
                <button 
                  onClick={handleContinueToPayment}
                  className="btn-gradient-booking flex items-center justify-center gap-3"
                >
                  <span>Fortsätt till bokningsbekräftelse</span>
                  <ArrowLeft className="w-5 h-5 rotate-180" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}