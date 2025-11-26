// src/components/Favoriter.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { onSnapshot, collection, deleteDoc, doc, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { Heart, Trash2, ExternalLink, MapPin, Star, AlertTriangle } from 'lucide-react';

// Hjälpfunktion för att formatera plats
const formatPlats = (plats) => {
  if (!plats) return null;
  
  if (typeof plats === 'string') {
    return plats;
  }
  
  if (typeof plats === 'object') {
    // Hantera objekt-format för plats
    if (plats.gata && plats.postnummer && plats.stad) {
      return `${plats.gata}, ${plats.postnummer} ${plats.stad}`;
    } else if (plats.stad) {
      return plats.stad;
    } else if (plats.gata) {
      return plats.gata;
    }
  }
  
  return 'Plats okänd';
};

// Hjälpfunktion för att säkert rendera text
const safeRender = (value, fallback = '') => {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value.toString();
  if (typeof value === 'object') return fallback;
  return fallback;
};

export default function Favorites() {
  const { user } = useAuth();
  const [favoriter, setFavoriter] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingIds, setDeletingIds] = useState(new Set());
  const navigate = useNavigate();

  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    setError(null);

    const q = query(
      collection(db, 'favoriter'),
      where('userId', '==', user.uid)
    );
    
    const unsubscribe = onSnapshot(q, 
      snapshot => {
        const lista = snapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data() 
        }));
        setFavoriter(lista);
        setLoading(false);
      },
      error => {
        console.error('Fel vid hämtning av favoriter:', error);
        setError('Kunde inte ladda favoriter');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // Scrolla till toppen när sidan laddas
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const taBortFavorit = async (favId) => {
    if (deletingIds.has(favId)) return;
    
    setDeletingIds(prev => new Set(prev).add(favId));
    
    try {
      await deleteDoc(doc(db, 'favoriter', favId));
      // Optimistisk uppdatering - tas bort automatiskt via onSnapshot
    } catch (error) {
      console.error('Kunde inte ta bort favorit:', error);
      setError('Kunde inte ta bort favorit');
    } finally {
      setDeletingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(favId);
        return newSet;
      });
    }
  };

  const handleVisaForetag = (favorit) => {
    const foretagId = favorit.foretagId || encodeURIComponent(favorit.foretagsNamn);
    navigate(`/foretag/${foretagId}`);
  };

  if (!user) {
    return (
      <div className="container mx-auto p-4 text-center max-w-md">
        <div className="bg-white rounded-lg shadow-sm p-8">
          <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-xl font-semibold mb-2">Logga in för att se favoriter</h2>
          <p className="text-gray-600 mb-4">
            Spara dina favoritföretag och kom åt dem snabbt
          </p>
          <button
            onClick={() => navigate('/login')}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Logga in
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container mx-auto p-4 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p>Laddar favoriter...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-4">
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
          <div className="flex items-center">
            <AlertTriangle className="w-5 h-5 mr-2" />
            {error}
          </div>
          <button
            onClick={() => window.location.reload()}
            className="mt-2 text-sm underline hover:no-underline"
          >
            Försök igen
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Heart className="w-6 h-6 text-red-500 mr-2 fill-current" />
          <h2 className="text-2xl font-bold">Mina favoritföretag</h2>
        </div>
        <div className="text-sm text-gray-600">
          {favoriter.length} {favoriter.length === 1 ? 'favorit' : 'favoriter'}
        </div>
      </div>
      
      {favoriter.length === 0 ? (
        <div className="text-center py-12">
          <div className="bg-white rounded-lg shadow-sm p-8 max-w-md mx-auto">
            <Heart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-600 mb-2">
              Inga favoriter än
            </h3>
            <p className="text-gray-500 mb-6">
              Utforska företag och lägg till dina favoriter genom att klicka på hjärtat
            </p>
            <button
              onClick={() => navigate('/katalog')}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Utforska företag
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {favoriter.map((f) => {
            const formattedPlats = formatPlats(f.plats);
            
            return (
              <div key={f.id} className="bg-white shadow-md rounded-lg overflow-hidden hover:shadow-lg transition-shadow">
                {/* Företagslogga */}
                <div className="h-32 bg-gray-50 flex items-center justify-center p-4">
                  <img
                    src={safeRender(f.loggaURL) || 'https://via.placeholder.com/200x100?text=Ingen+bild'}
                    alt={`${safeRender(f.foretagsNamn)} logotyp`}
                    className="max-h-full max-w-full object-contain"
                    loading="lazy"
                    onError={(e) => {
                      e.target.src = 'https://via.placeholder.com/200x100?text=Ingen+bild';
                    }}
                  />
                </div>
                
                <div className="p-4">
                  <h3 className="text-lg font-semibold mb-2 truncate" title={safeRender(f.foretagsNamn)}>
                    {safeRender(f.foretagsNamn, 'Okänt företag')}
                  </h3>
                  
                  {f.kategori && (
                    <div className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded mb-2 inline-block">
                      {safeRender(f.kategori)}
                    </div>
                  )}
                  
                  {formattedPlats && (
                    <div className="flex items-center text-gray-500 text-sm mb-2">
                      <MapPin className="w-3 h-3 mr-1" />
                      {formattedPlats}
                    </div>
                  )}
                  
                  {f.betyg && (
                    <div className="flex items-center text-sm mb-2">
                      <Star className="w-4 h-4 text-yellow-400 fill-current mr-1" />
                      <span className="font-medium">{safeRender(f.betyg)}</span>
                      {f.antalRecensioner && (
                        <span className="text-gray-500 ml-1">
                          ({safeRender(f.antalRecensioner)})
                        </span>
                      )}
                    </div>
                  )}
                  
                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                    {safeRender(f.beskrivning, 'Ingen beskrivning tillgänglig')}
                  </p>
                  
                  <div className="flex justify-between gap-2">
                    <button
                      onClick={() => handleVisaForetag(f)}
                      className="flex items-center text-blue-600 hover:text-blue-800 text-sm font-medium transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 mr-1" />
                      Visa företag
                    </button>
                    
                    <button
                      onClick={() => taBortFavorit(f.id)}
                      disabled={deletingIds.has(f.id)}
                      className="flex items-center text-red-600 hover:text-red-800 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {deletingIds.has(f.id) ? (
                        <div className="w-4 h-4 mr-1 animate-spin border border-red-600 border-t-transparent rounded-full"></div>
                      ) : (
                        <Trash2 className="w-4 h-4 mr-1" />
                      )}
                      Ta bort
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
