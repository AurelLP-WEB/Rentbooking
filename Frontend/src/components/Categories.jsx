// src/components/Kategorier.jsx
// src/components/Kategorier.jsx
import React, { useEffect, useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { Package, X } from 'lucide-react';

// Visa varje kategori som bild + namn i ett rutnät
const Kategorier = React.memo(function Kategorier({ valdKategori, setValdKategori }) {
  const [kategorier, setKategorier] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [visaAlla, setVisaAlla] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'kategorier'),
      snapshot => {
        const data = snapshot.docs.map(doc => ({
          id: doc.id,
          namn: doc.data().namn || doc.id,
          bildUrl: doc.data().bildUrl || null,
          beskrivning: doc.data().beskrivning || '',
          antalTjanster: doc.data().antalTjanster || 0
        }));
        setKategorier(data);
        setLoading(false);
        setError(null);
      },
      error => {
        console.error('Fel vid hämtning av kategorier:', error);
        setError('Kunde inte ladda kategorier');
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const getFallbackImage = useCallback((categoryName) => {
    const icons = {
      'Hemstäd': '🏠',
      'Kontorsstäd': '🏢', 
      'Fönsterputs': '🪟',
      'Trädgård': '🌱',
      'Biltvättning': '🚗',
      'Storstädning': '🧽',
      'Flyttstäd': '📦',
      'Byggstäd': '🏗️'
    };
    const icon = icons[categoryName] || '🧹';
    return `data:image/svg+xml,${encodeURIComponent(`
      <svg width="150" height="150" xmlns="http://www.w3.org/2000/svg">
        <rect width="150" height="150" fill="#f8fafc" stroke="#e2e8f0" stroke-width="2"/>
        <text x="75" y="65" font-size="32" text-anchor="middle" 
              dominant-baseline="middle">${icon}</text>
        <text x="75" y="110" font-size="10" text-anchor="middle" 
              fill="#64748b" font-family="system-ui">${categoryName}</text>
      </svg>
    `)}`;
  }, []);

  const handleKategoriClick = useCallback((kategoriNamn) => {
    setValdKategori(kategoriNamn === valdKategori ? '' : kategoriNamn);
  }, [valdKategori, setValdKategori]);

  const handleClearFilter = useCallback(() => {
    setValdKategori('');
  }, [setValdKategori]);

  const handleToggleVisaAlla = useCallback(() => {
    setVisaAlla(v => !v);
  }, []);

  const handleRetry = useCallback(() => {
    window.location.reload();
  }, []);

  // Loading state
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <h3 className="text-lg font-semibold text-gray-700 mb-2">
            Kategorier
          </h3>
          <p className="text-sm text-gray-500">
            Välj en kategori för att filtrera tjänster
          </p>
        </div>
        
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="flex flex-col items-center animate-pulse">
              <div className="h-20 w-20 bg-gray-200 rounded-xl mb-3"></div>
              <div className="h-4 w-16 bg-gray-200 rounded"></div>
              <div className="h-3 w-12 bg-gray-200 rounded mt-1"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="text-center py-12">
        <div className="w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
          <X className="w-8 h-8 text-red-500" />
        </div>
        <h3 className="text-lg font-medium text-gray-700 mb-2">
          {error}
        </h3>
        <p className="text-gray-500 mb-4">
          Det gick inte att ladda kategorier just nu
        </p>
        <button
          onClick={handleRetry}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Försök igen
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center">
        <h3 className="text-lg font-semibold text-gray-800 mb-2">
          Välj kategori
        </h3>
        <p className="text-sm text-gray-600">
          {valdKategori 
            ? `Visar tjänster inom: ${valdKategori}` 
            : 'Filtrera tjänster efter kategori'
          }
        </p>
      </div>

      {/* Rensa filter-knapp */}
      {valdKategori && (
        <div className="flex justify-center">
          <button
            onClick={handleClearFilter}
            className="flex items-center px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full text-sm transition-colors shadow-sm"
          >
            <X className="w-4 h-4 mr-2" />
            Rensa filter
          </button>
        </div>
      )}
      
      {/* Kategorier grid */}
      {kategorier.length > 0 ? (
        <>
          <div className="grid grid-cols-3 gap-x-6 gap-y-8">
  {(visaAlla ? kategorier : kategorier.slice(0, 6)).map(kat => (
    <div 
      key={kat.id} 
      className="flex flex-col items-center"
    >
      <button
  onClick={() => handleKategoriClick(kat.namn)}
  className={`
    w-full h-48   // 👉 casete foarte înalte
    flex items-center justify-center 
    rounded-lg bg-blue-100 shadow 
    transition-transform duration-200
    ${kat.namn === valdKategori ? 'ring-2 ring-blue-500 scale-105' : 'hover:scale-105'}
  `}
  title={kat.beskrivning || `Välj ${kat.namn}`}
>
  {kat.bildUrl ? (
  <img
    src={kat.bildUrl}
    alt={kat.namn}
    className="w-full h-full object-cover rounded-lg"
  />
) : (
  <span className="text-5xl">🧹</span>
)}

</button>




      <span
  className={`mt-3 text-lg font-bold text-center
    ${kat.namn === valdKategori ? 'text-blue-700' : 'text-gray-900'}
  `}
>
  {kat.namn.charAt(0).toUpperCase() + kat.namn.slice(1)}
</span>

    </div>
  ))}
</div>

          {kategorier.length > 6 && (
            <div className="flex justify-center mt-4">
              <button
                onClick={handleToggleVisaAlla}
                className="px-6 py-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors text-sm font-medium"
              >
                {visaAlla ? 'Visa färre' : 'Se alla kategorier'}
              </button>
            </div>
          )}
        </>
      ) : (
        // Empty state
        <div className="text-center py-16">
          <div className="w-20 h-20 mx-auto mb-6 bg-gray-100 rounded-full flex items-center justify-center">
            <Package className="w-10 h-10 text-gray-400" />
          </div>
          <h3 className="text-xl font-medium text-gray-700 mb-3">
            Inga kategorier tillgängliga
          </h3>
          <p className="text-gray-500 max-w-md mx-auto">
            Kategorier kommer att visas här när de läggs till av administratörer. 
            Kontakta support om du tror detta är ett fel.
          </p>
        </div>
      )}

      {/* Stats footer */}
      {kategorier.length > 0 && (
        <div className="text-center text-sm text-gray-500">
          Visar {kategorier.length} kategori{kategorier.length !== 1 ? 'er' : ''}
          {valdKategori && ` • Filtrerat på: ${valdKategori}`}
        </div>
      )}
    </div>
  );
});

Kategorier.propTypes = {
  valdKategori: PropTypes.string.isRequired,
  setValdKategori: PropTypes.func.isRequired,
};

export default Kategorier;