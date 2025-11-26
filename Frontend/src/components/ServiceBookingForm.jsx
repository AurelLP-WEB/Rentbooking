import React, { useState, useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useParams, useNavigate } from 'react-router-dom';
import {
  collection,
  query,
  where,
  onSnapshot
} from 'firebase/firestore';
import { db } from '../firebase';
import CalendarPicker from '../components/CalendarPicker';
import { useToast } from '../context/ToastProvider';
import { useAuth } from '../AuthProvider';
import { validateBooking, getBusinessHours, isHoliday } from '../utils/bookingValidation';
import { AlertTriangle, Clock, Calendar, Info } from 'lucide-react';
import { getCompanyEmail } from '../utils/firebaseHelpers';

export default function ServiceBookingForm({ serviceId, onComplete, service }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [datum, setDatum] = useState(new Date());
  const [tid, setTid] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [bookedTimes, setBookedTimes] = useState([]);
  const [validationResults, setValidationResults] = useState(null);
  const [businessHours, setBusinessHours] = useState(null);
  const [isValidating, setIsValidating] = useState(false);
const [foretagsEmail, setForetagsEmail] = useState('');

  // Använd service från props istället för att ladda från Firestore
  const selectedTjanst = service;

  
  const loadingServices = false;

  // Lyssna på bokade tider för valt datum
  useEffect(() => {
    if (!serviceId || !datum) return;
    
    const dateStr = datum.toISOString().split('T')[0];
    const q = query(
      collection(db, 'bookings'),
      where('serviceId', '==', serviceId),
      where('datum', '==', dateStr),
      where('status', 'in', ['confirmed', 'pending'])
    );
    
    const unsubscribe = onSnapshot(q, snapshot => {
      setBookedTimes(snapshot.docs.map(doc => doc.data().tid));
    });
    
    return () => unsubscribe();
  }, [serviceId, datum]);

  // Memoized timeslots för bättre prestanda
  const timeslots = useMemo(() => {
    const slots = [];
    for (let h = 8; h <= 17; h++) {
      ['00', '30'].forEach(min => {
        const time = `${h.toString().padStart(2, '0')}:${min}`;
        slots.push(time);
      });
    }
    return slots;
  }, []);

  // 📅 ENHANCED: Comprehensive booking validation
  const validateBookingForm = async () => {
    if (!user) return { isValid: false, errors: ['Du måste vara inloggad'] };
    if (!serviceId) return { isValid: false, errors: ['Välj en tjänst'] };
    if (!tid) return { isValid: false, errors: ['Välj en tid'] };
    
    try {
      setIsValidating(true);
      
      const bookingData = {
        companyId: service?.foretagsID,
        serviceId,
        date: datum.toISOString().split('T')[0],
        time: tid,
        duration: 60, // Default 1 hour
        customerId: user.uid
      };

      const validation = await validateBooking(bookingData);
      setValidationResults(validation);
      
      return validation;
    } catch (error) {
      console.error('Validation error:', error);
      return { 
        isValid: false, 
        errors: ['Ett fel uppstod vid validering av bokningen'] 
      };
    } finally {
      setIsValidating(false);
    }
  };

  // Ladda företagets arbetstider
  useEffect(() => {
    const loadBusinessHours = async () => {
      if (service?.foretagsID) {
        try {
          const hours = await getBusinessHours(service.foretagsID);
          setBusinessHours(hours);
        } catch (error) {
          console.warn('Failed to load business hours:', error);
        }
      }
    };

    loadBusinessHours();
  }, [service?.foretagsID]);

  // Real-time validation när datum/tid ändras
  useEffect(() => {
    if (datum && tid && service) {
      const debounceValidation = setTimeout(() => {
        validateBookingForm();
      }, 500);

      return () => clearTimeout(debounceValidation);
    }
  }, [datum, tid, service?.foretagsID]);

  const handleProceedToConfirm = async () => {
    const validation = await validateBookingForm();
    
    if (!validation.isValid) {
      setError(validation.errors[0]);
      addToast(validation.errors[0], 'error');
      return;
    }
    
    if (validation.warnings.length > 0) {
      addToast(validation.warnings[0], 'warning');
    }
    
    setError(null);
    setLoading(true);
      const companyEmail = await getCompanyEmail(service?.foretagsID);

    navigate(`/bekrafta-bokning/${service?.foretagsID}/${serviceId}`, {
      state: { 
        date: datum.toISOString(), 
        time: tid,
        service: selectedTjanst,
        validationResults: validation
      }
    });
  };

  if (loadingServices) {
    return (
      <div className="max-w-md w-full mx-auto p-4 sm:p-6">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      </div>
    );
  }

  if (error && !service) {
    return (
      <div className="max-w-md w-full mx-auto p-4 sm:p-6">
        <div className="text-red-500 text-center bg-red-50 p-4 rounded">{error}</div>
        <button 
          onClick={() => navigate(-1)}
          className="mt-4 w-full bg-gray-500 text-white py-2 px-4 rounded hover:bg-gray-600"
        >
          Gå tillbaka
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-md w-full mx-auto p-4 sm:p-6 bg-white rounded-lg shadow">
      <h2 className="text-2xl font-bold mb-6">Boka Tid</h2>
      
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {/* Tjänsten är redan vald från kalendern */}
        {selectedTjanst && (
          <div className="bg-blue-50 p-4 rounded-lg mb-4">
            <h3 className="font-medium text-blue-900">Vald tjänst:</h3>
            <p className="text-blue-700">{selectedTjanst.undertjanst || selectedTjanst.huvudtjanst} - {selectedTjanst.pris} kr</p>
          </div>
        )}

        <div>
          <label className="block font-medium mb-2">Datum *</label>
          <CalendarPicker
            date={datum}
            onChange={(newDate) => {
              setDatum(newDate);
              setTid(''); // Nollställ tid när datum ändras
              setError(null); // Rensa fel
            }}
            minDate={new Date()}
            maxDate={new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)} // 2 månader framåt
          />
        </div>

        <div>
          <label htmlFor="tid-select" className="block font-medium mb-2">Tid *</label>
          <select
            id="tid-select"
            value={tid}
            onChange={e => {
              setTid(e.target.value);
              setError(null); // Rensa fel
            }}
            disabled={!serviceId}
            className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            required
          >
            <option value="">Välj tid</option>
            {timeslots.map(t => {
              const isBooked = bookedTimes.includes(t);
              const isPast = datum.toDateString() === new Date().toDateString() && 
                           new Date(`1970-01-01T${t}:00`) <= new Date(`1970-01-01T${new Date().toTimeString().slice(0,5)}:00`);
              const isDisabled = isBooked || isPast;
              
              return (
                <option 
                  key={t} 
                  value={t}
                  disabled={isDisabled}
                >
                  {t} {isBooked ? '(Upptagen)' : isPast ? '(Passerad)' : ''}
                </option>
              );
            })}
          </select>
        </div>

        {selectedTjanst && (
          <div className="bg-gray-50 p-4 rounded">
            <h3 className="font-semibold mb-2">{selectedTjanst.titel || selectedTjanst.namn}</h3>
            {selectedTjanst.beskrivning && (
              <p className="text-sm text-gray-600 mb-2">{selectedTjanst.beskrivning}</p>
            )}
            <p className="text-lg font-semibold text-blue-600">
              Pris: {selectedTjanst.pris} kr
            </p>
          </div>
        )}

        {/* 📅 ENHANCED: Validation Results Panel */}
        {validationResults && (
          <div className="space-y-3">
            {/* Errors */}
            {validationResults.errors.length > 0 && (
              <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg">
                <div className="flex items-start">
                  <AlertTriangle className="w-5 h-5 text-red-600 mr-3 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-red-800 mb-1">Bokningsfel</h4>
                    <ul className="text-sm text-red-700 space-y-1">
                      {validationResults.errors.map((error, index) => (
                        <li key={index}>• {error}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Warnings */}
            {validationResults.warnings.length > 0 && (
              <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 rounded-r-lg">
                <div className="flex items-start">
                  <Clock className="w-5 h-5 text-yellow-600 mr-3 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-yellow-800 mb-1">Observera</h4>
                    <ul className="text-sm text-yellow-700 space-y-1">
                      {validationResults.warnings.map((warning, index) => (
                        <li key={index}>• {warning}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Suggestions */}
            {validationResults.suggestions.length > 0 && (
              <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-r-lg">
                <div className="flex items-start">
                  <Info className="w-5 h-5 text-blue-600 mr-3 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-blue-800 mb-1">Förslag</h4>
                    <ul className="text-sm text-blue-700 space-y-1">
                      {validationResults.suggestions.map((suggestion, index) => (
                        <li key={index}>• {suggestion}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Business Hours Info */}
            {businessHours && datum && (
              <div className="bg-gray-50 border border-gray-200 p-3 rounded-lg">
                <div className="flex items-center mb-2">
                  <Calendar className="w-4 h-4 text-gray-600 mr-2" />
                  <span className="text-sm font-medium text-gray-700">Öppettider</span>
                </div>
                {(() => {
                  const dayOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][datum.getDay()];
                  const dayHours = businessHours[dayOfWeek];
                  
                  if (dayHours?.closed) {
                    return <p className="text-sm text-gray-600">Stängt denna dag</p>;
                  }
                  
                  return (
                    <p className="text-sm text-gray-600">
                      {dayHours?.open} - {dayHours?.close}
                    </p>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* Validation Spinner */}
        {isValidating && (
          <div className="flex items-center justify-center py-4">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span className="ml-2 text-sm text-gray-600">Validerar bokning...</span>
          </div>
        )}

        <button
          disabled={!serviceId || !tid || loading}
          onClick={handleProceedToConfirm}
          className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? 'Behandlar...' : 'Gå vidare till bekräftelse'}
        </button>
      </div>
    </div>
  );
}

ServiceBookingForm.propTypes = {
  serviceId: PropTypes.string,
  onComplete: PropTypes.func,
  service: PropTypes.shape({
    id: PropTypes.string,
    titel: PropTypes.string,
    pris: PropTypes.number,
    foretagsNamn: PropTypes.string
  })
}; 