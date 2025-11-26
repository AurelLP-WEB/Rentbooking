import React, { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { MapPin, AlertCircle, CheckCircle, X } from 'lucide-react';

export default function LocationPermission({ onLocationUpdate, children }) {
  const [locationStatus, setLocationStatus] = useState('idle'); // 'idle', 'requesting', 'granted', 'denied', 'error'
  const [userLocation, setUserLocation] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const onLocationUpdateRef = useRef(onLocationUpdate);

  // Uppdatera ref när onLocationUpdate ändras
  useEffect(() => {
    onLocationUpdateRef.current = onLocationUpdate;
  }, [onLocationUpdate]);

  // Ladda sparad plats från localStorage
  useEffect(() => {
    const savedLocation = localStorage.getItem('userLocation');
    if (savedLocation) {
      try {
        const location = JSON.parse(savedLocation);
        setUserLocation(location);
        setLocationStatus('granted');
        if (onLocationUpdateRef.current && typeof onLocationUpdateRef.current === 'function') {
          onLocationUpdateRef.current(location);
        }
      } catch (error) {
        console.error('Fel vid laddning av sparad plats:', error);
        localStorage.removeItem('userLocation');
      }
    }
  }, []); // Ingen dependencies - körs bara en gång

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('error');
      setErrorMessage('Din webbläsare stöder inte platsåtkomst');
      return;
    }

    setLocationStatus('requesting');
    setErrorMessage('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        setUserLocation(location);
        setLocationStatus('granted');
        // Spara plats i localStorage
        localStorage.setItem('userLocation', JSON.stringify(location));
        if (onLocationUpdateRef.current && typeof onLocationUpdateRef.current === 'function') {
          onLocationUpdateRef.current(location);
        }
      },
      (error) => {
        console.log('Geolocation error:', error);
        setLocationStatus('denied');
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setErrorMessage('Platsåtkomst nekades. Tillåt platsåtkomst i din webbläsare för att se närmaste företag.');
            break;
          case error.POSITION_UNAVAILABLE:
            setErrorMessage('Platsinformation är inte tillgänglig just nu.');
            break;
          case error.TIMEOUT:
            setErrorMessage('Tidsgräns överskriden vid hämtning av plats.');
            break;
          default:
            setErrorMessage('Ett fel uppstod vid hämtning av din plats.');
        }
      },
      { 
        enableHighAccuracy: true, 
        timeout: 10000, 
        maximumAge: 300000 
      }
    );
  };

  const deactivateLocation = () => {
    setUserLocation(null);
    setLocationStatus('idle');
    setErrorMessage('');
    // Ta bort sparad plats från localStorage
    localStorage.removeItem('userLocation');
    if (onLocationUpdateRef.current && typeof onLocationUpdateRef.current === 'function') {
      onLocationUpdateRef.current(null);
    }
  };

  // Ingen automatisk förfrågan - användaren måste klicka manuellt

  if (locationStatus === 'granted') {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
        <div className="flex items-start">
          <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 mr-3 flex-shrink-0" />
          <div className="flex-1">
            <h3 className="font-semibold text-green-800 mb-1">
              Platsåtkomst aktiverad
            </h3>
            <p className="text-green-700 text-sm mb-3">
              Din plats används för att visa närmaste företag.
              {userLocation && (
                <span className="block text-xs mt-1">
                  Koordinater: {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
                </span>
              )}
            </p>
            <div className="flex gap-2">
              <button
                onClick={requestLocation}
                className="inline-flex items-center px-3 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
              >
                <MapPin className="w-4 h-4 mr-2" />
                Uppdatera plats
              </button>
              <button
                onClick={deactivateLocation}
                className="inline-flex items-center px-3 py-2 bg-gray-600 text-white text-sm font-medium rounded-lg hover:bg-gray-700 transition-colors"
              >
                <X className="w-4 h-4 mr-2" />
                Avaktivera
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (locationStatus === 'requesting') {
    return (
      <div className="flex items-center justify-center p-4 bg-blue-50 rounded-lg mb-4">
        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mr-3"></div>
        <span className="text-blue-700">Hämtar din plats...</span>
      </div>
    );
  }

  // Visa alltid knappen när platsåtkomst inte är aktiverad
  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
      <div className="flex items-start">
        <MapPin className="w-5 h-5 text-blue-600 mt-0.5 mr-3 flex-shrink-0" />
        <div className="flex-1">
          <h3 className="font-semibold text-blue-800 mb-1">
            Aktivera platsåtkomst
          </h3>
          <p className="text-blue-700 text-sm mb-3">
            {errorMessage || 'För att visa närmaste företag behöver vi din plats.'}
          </p>
          <button
            onClick={requestLocation}
            className="inline-flex items-center px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
          >
            <MapPin className="w-4 h-4 mr-2" />
            Aktivera platsåtkomst
          </button>
        </div>
      </div>
    </div>
  );
}

LocationPermission.propTypes = {
  onLocationUpdate: PropTypes.func,
  children: PropTypes.node
}; 