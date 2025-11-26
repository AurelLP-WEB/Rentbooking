import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import PropTypes from 'prop-types';
import { AlertCircle } from 'lucide-react';

// Lägg till dessa imports för att fixa marker icons:
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// Fix för Leaflet marker icons i React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

export default function OSMMap({ 
  center = [59.3293, 18.0686], // Stockholm default
  zoom = 10,
  height = "400px",
  markers = [],
  onMarkerClick,
  className = "",
  showControls = true,
  enableGeolocation = false
}) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const [userLocation, setUserLocation] = useState(null);
  const [geolocationError, setGeolocationError] = useState('');

  // Geolocation
  useEffect(() => {
    if (enableGeolocation) {
      if (!navigator.geolocation) {
        setGeolocationError('Din webbläsare stöder inte platsåtkomst');
        return;
      }

      setGeolocationError(''); // Rensa tidigare fel

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setUserLocation([latitude, longitude]);
          setGeolocationError(''); // Rensa fel vid lyckad hämtning
        },
        (error) => {
          console.log('Geolocation error:', error);
          
          switch (error.code) {
            case error.PERMISSION_DENIED:
              setGeolocationError('Platsåtkomst nekades. Tillåt platsdelning i webbläsaren för att se din position på kartan.');
              break;
            case error.POSITION_UNAVAILABLE:
              setGeolocationError('Platsinformation är inte tillgänglig just nu.');
              break;
            case error.TIMEOUT:
              setGeolocationError('Tidsgräns överskriden vid hämtning av plats.');
              break;
            default:
              setGeolocationError('Ett fel uppstod vid hämtning av din plats.');
          }
        },
        { 
          enableHighAccuracy: true, 
          timeout: 10000, 
          maximumAge: 300000 
        }
      );
    }
  }, [enableGeolocation]);

  useEffect(() => {
    // Skapa karta bara om den inte redan finns
    if (!mapInstanceRef.current) {
      const map = L.map(mapRef.current, {
        center: userLocation || center,
        zoom: zoom,
        zoomControl: showControls,
        scrollWheelZoom: true,
        dragging: true,
        touchZoom: true,
        doubleClickZoom: true,
      });

      // Lägg till OpenStreetMap tiles
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      mapInstanceRef.current = map;
    }

    // Uppdatera center och zoom
    mapInstanceRef.current.setView(center, zoom);

    // Rensa alla markers
    mapInstanceRef.current.eachLayer((layer) => {
      if (layer instanceof L.Marker) {
        mapInstanceRef.current.removeLayer(layer);
      }
    });

    // User location marker
    if (userLocation) {
      const userIcon = L.divIcon({
        className: 'user-location-marker',
        html: '<div style="background: #3b82f6; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 6px rgba(0,0,0,0.3);"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
      });

      L.marker(userLocation, { icon: userIcon })
        .addTo(mapInstanceRef.current)
        .bindPopup("Din nuvarande position");
    }

    // Lägg till nya markers
    markers.forEach((markerData) => {
      let markerIcon = null;

      // Custom marker baserat på typ
      if (markerData.type === 'company') {
        markerIcon = L.divIcon({
          className: 'company-marker',
          html: '<div style="background: #10b981; color: white; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; border: 2px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.3);">🏢</div>',
          iconSize: [34, 34],
          iconAnchor: [17, 17]
        });
      } else if (markerData.type === 'customer') {
        markerIcon = L.divIcon({
          className: 'customer-marker',
          html: '<div style="background: #3b82f6; color: white; width: 25px; height: 25px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; border: 2px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.3);">🏠</div>',
          iconSize: [29, 29],
          iconAnchor: [14.5, 14.5]
        });
      }

      const marker = L.marker([markerData.lat, markerData.lng], 
        markerIcon ? { icon: markerIcon } : {}
      ).addTo(mapInstanceRef.current);

      if (markerData.popup) {
        marker.bindPopup(markerData.popup);
      }

      if (onMarkerClick) {
        marker.on('click', () => onMarkerClick(markerData));
      }
    });

    // Lägg till cirkel för tjänsteområde
    markers.forEach((markerData) => {
      if (markerData.type === 'service-area') {
        L.circle([markerData.lat, markerData.lng], {
          color: 'blue',
          fillColor: '#3b82f6',
          fillOpacity: 0.1,
          radius: markerData.radius || 5000
        }).addTo(mapInstanceRef.current);
      }
    });

    // Fit bounds om vi har markers
    if (markers.length > 1) {
      const group = new L.featureGroup(
        markers.map(m => L.marker([m.lat, m.lng]))
      );
      mapInstanceRef.current.fitBounds(group.getBounds().pad(0.1));
    }

    // Cleanup vid unmount
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [center, zoom, markers, onMarkerClick, showControls, userLocation]);

  return (
    <div className={`relative ${className}`}>
      {/* Geolocation error message */}
      {enableGeolocation && geolocationError && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 mb-3">
          <div className="flex items-start">
            <AlertCircle className="w-4 h-4 text-orange-600 mt-0.5 mr-2 flex-shrink-0" />
            <div className="text-orange-700 text-sm">
              {geolocationError}
            </div>
          </div>
        </div>
      )}
      
      <div 
        ref={mapRef}
        className="rounded-lg overflow-hidden border shadow-md"
        style={{ height }}
      />
      
      {/* Loading indicator */}
      {!mapInstanceRef.current && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 rounded-lg">
          <div className="text-gray-500">Laddar karta...</div>
        </div>
      )}
    </div>
  );
}

OSMMap.propTypes = {
  center: PropTypes.arrayOf(PropTypes.number),
  zoom: PropTypes.number,
  height: PropTypes.string,
  markers: PropTypes.arrayOf(
    PropTypes.shape({
      lat: PropTypes.number.isRequired,
      lng: PropTypes.number.isRequired,
      popup: PropTypes.string,
      type: PropTypes.string, // LÄGG TILL DENNA
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    })
  ),
  onMarkerClick: PropTypes.func,
  className: PropTypes.string,
  showControls: PropTypes.bool,
  enableGeolocation: PropTypes.bool,
};
