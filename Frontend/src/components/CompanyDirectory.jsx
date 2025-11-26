import React, { useState, useEffect, useCallback } from 'react';
import { collection, query, where, getDocs, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { Heart } from 'lucide-react';
import Categories from './Categories';
import ClientContract from "../components/contracts/ClientContract";

const ForetagsKatalog = React.memo(() => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [allCompanies, setAllCompanies] = useState([]);
  const [filteredCompanies, setFilteredCompanies] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState(new Set());
  const [favoriteLoading, setFavoriteLoading] = useState(new Set());

  // Hämta användarens favoriter
  useEffect(() => {
    if (!user?.uid) {
      setFavorites(new Set());
      return;
    }

    const favoritesQuery = query(
      collection(db, 'favoriter'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      favoritesQuery,
      (snapshot) => {
        const favoriteSet = new Set();
        snapshot.docs.forEach(doc => {
          const data = doc.data();
          favoriteSet.add(data.foretagsNamn);
        });
        setFavorites(favoriteSet);
      },
      (error) => {
        console.error('Fel vid hämtning av favoriter:', error);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // Hämta företag från Firebase
  const fetchCompanies = useCallback(async () => {
    try {
      setLoading(true);
      
      const companiesRef = collection(db, 'foretagsProfil');
      const q = query(companiesRef, where('godkand', '==', true));
      const snapshot = await getDocs(q);
      
      const companiesData = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          name: data.foretagsNamn || data.namn || 'Företag',
          foretagsNamn: data.foretagsNamn || data.namn || 'Företag',
          category: data.kategori || '',
          description: data.beskrivning || '',
          address: data.adress || '',
          rating: data.medelbetyg || data.betyg || 0,
          image: data.loggaURL || data.logotypURL || null
        };
      });

      setAllCompanies(companiesData);
      
    } catch (error) {
      console.error('Error fetching companies:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Filtrera företag baserat på vald kategori
  const applyFilters = useCallback(() => {
    let filtered = allCompanies;

    if (selectedCategory) {
      filtered = filtered.filter(company => company.category === selectedCategory);
    }

    setFilteredCompanies(filtered);
  }, [allCompanies, selectedCategory]);

  // Förbättrad sökfunktion med fuzzy search och tidig matchning
  const fuzzySearch = (text, searchTerm) => {
    // Säkerhetskontroll för searchTerm
    if (!searchTerm || typeof searchTerm !== 'string' || searchTerm.length < 2) return false;
    
    // Säkerhetskontroll för text
    if (!text || typeof text !== 'string') return false;
    
    const searchLower = searchTerm.toLowerCase().trim();
    const textLower = text.toLowerCase();
    
    // Exakt matchning först
    if (textLower.includes(searchLower)) return true;
    
    // Fuzzy search för felstavningar
    const searchWords = searchLower.split(' ').filter(word => word.length >= 2);
    const textWords = textLower.split(' ');
    
    // Kontrollera om minst 70% av sökorden matchar
    let matchCount = 0;
    for (const searchWord of searchWords) {
      for (const textWord of textWords) {
        // Kontrollera om orden liknar varandra (Levenshtein distance)
        if (levenshteinDistance(searchWord, textWord) <= Math.max(1, Math.floor(searchWord.length * 0.3))) {
          matchCount++;
          break;
        }
      }
    }
    
    return matchCount >= Math.ceil(searchWords.length * 0.7);
  };

  // Levenshtein distance för fuzzy search
  const levenshteinDistance = (str1, str2) => {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  };

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);

  useEffect(() => {
    applyFilters();
  }, [applyFilters]);

  // Scrolla till toppen när sidan laddas
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Toggle favorit funktion
  const toggleFavorite = async (company) => {
    if (!user?.uid) {
      toast.error('Du måste vara inloggad för att lägga till favoriter');
      navigate('/login');
      return;
    }

    if (favoriteLoading.has(company.foretagsNamn)) return;

    setFavoriteLoading(prev => new Set(prev).add(company.foretagsNamn));

    try {
      const favoriteRef = doc(db, 'favoriter', `${user.uid}_${company.foretagsNamn}`);
      
      if (favorites.has(company.foretagsNamn)) {
        // Ta bort från favoriter
        await deleteDoc(favoriteRef);
        toast.success(`${company.name} borttagen från favoriter`);
      } else {
        // Lägg till i favoriter
        const favData = {
          userId: user.uid,
          foretagsNamn: company.foretagsNamn,
          foretagId: company.id,
          loggaURL: company.image,
          kategori: company.category || '',
          plats: company.address || 'Plats okänd',
          createdAt: new Date().toISOString()
        };
        
        await setDoc(favoriteRef, favData);
        toast.success(`${company.name} tillagd i favoriter`);
      }
    } catch (error) {
      console.error('Fel vid favorit-toggle:', error);
      toast.error('Kunde inte uppdatera favoriter');
    } finally {
      setFavoriteLoading(prev => {
        const newSet = new Set(prev);
        newSet.delete(company.foretagsNamn);
        return newSet;
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <div className="text-center">
            <p>Laddar företag...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header beskrivning */}
        <div className="text-center mb-12">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            Välkommen till BokaRent
          </h1>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto leading-relaxed">
            Hitta professionella tjänsteleverantörer i din närhet. Från hemstädning till trädgårdsarbete – 
            boka enkelt och säkert genom vårt verifierade nätverk av lokala företag.
          </p>
        </div>

        {/* Kategorier sektion */}
        <div className="mb-12">
          <Categories 
            valdKategori={selectedCategory}
            setValdKategori={setSelectedCategory}
          />
        </div>

        {/* Resultat-räknare */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl md:text-2xl font-semibold text-gray-900">
              {selectedCategory ? `${selectedCategory} (${filteredCompanies.length})` : `Alla företag (${filteredCompanies.length})`}
            </h2>
            {selectedCategory && (
              <button
                onClick={() => setSelectedCategory('')}
                className="text-blue-600 hover:text-blue-700 font-medium transition-colors"
              >
                Visa alla kategorier
              </button>
            )}
          </div>
        </div>

        {/* Företagslista */}
        {filteredCompanies.length > 0 ? (
          <div className="space-y-4">
            {filteredCompanies.map(company => (
              <div 
                key={company.id}
                className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow border border-gray-200 p-4"
              >
                <div className="flex items-center justify-between">
                  {/* Vänster: Företagsikon */}
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                      <span className="text-lg font-bold text-blue-700">
                        {company.name.substring(0, 2).toUpperCase()}
                      </span>
                    </div>
                    
                    {/* Mitten: Företagsinformation */}
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">
                        {company.name}
                      </h3>
                      
                      {/* Stjärnbetyg */}
                      <div className="flex items-center mb-2">
                        <span>⭐</span>
                        <span className="ml-1 text-sm text-gray-600">-</span>
                      </div>
                      
                      {/* Beskrivning */}
                      <p className="text-gray-600 text-sm">
                        {company.description || 'Ingen beskrivning tillgänglig'}
                      </p>
                      
                      <p className="text-xs text-gray-500 mt-1">
                        Plats okänd
                      </p>
                    </div>
                  </div>
                  
                  {/* Höger: Knappar */}
                  <div className="flex flex-col space-y-2 ml-4">
                    <button 
                      onClick={() => toggleFavorite(company)}
                      disabled={favoriteLoading.has(company.foretagsNamn)}
                      className={`flex items-center gap-2 text-sm font-medium transition-colors ${
                        favorites.has(company.foretagsNamn)
                          ? 'text-red-600 hover:text-red-700'
                          : 'text-blue-600 hover:text-blue-700'
                      } ${favoriteLoading.has(company.foretagsNamn) ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {favoriteLoading.has(company.foretagsNamn) ? (
                        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Heart className={`w-4 h-4 ${favorites.has(company.foretagsNamn) ? 'fill-current' : ''}`} />
                      )}
                      {favorites.has(company.foretagsNamn) ? 'Ta bort favorit' : 'Lägg till favorit'}
                    </button>
                    <button 
                      onClick={() => navigate(`/foretag/${company.foretagsNamn}`)}
                      className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 transition-colors"
                    >
                      Visa företag
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <div className="text-gray-500">
              <div className="w-24 h-24 bg-gray-200 rounded-full mx-auto mb-6 flex items-center justify-center">
                <span className="text-4xl">🏢</span>
              </div>
              <h3 className="text-xl font-semibold mb-2 text-gray-700">
                {selectedCategory ? `Inga företag inom ${selectedCategory}` : 'Inga företag hittades'}
              </h3>
              <p className="text-gray-500 mb-6">
                {selectedCategory 
                  ? 'Prova en annan kategori eller kom tillbaka senare.' 
                  : 'Företag håller på att laddas eller så är tjänsten tillfälligt otillgänglig.'
                }
              </p>
              {selectedCategory && (
                <button
                  onClick={() => setSelectedCategory('')}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  Visa alla kategorier
                </button>
              )}
            </div>
          </div>
        )}
         {/* Villkor för kunder */}
        {/* <div className="mt-12 border-t pt-8">
          <ClientContract />
        </div> */}
      </div>
    </div>
  );
});

ForetagsKatalog.displayName = 'ForetagsKatalog';

export default ForetagsKatalog;