import React, { useState, useEffect, useLayoutEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, query, where, onSnapshot, doc, getDoc, deleteDoc, setDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { 
  ArrowLeft, 
  Star, 
  MapPin, 
  Phone, 
  Mail, 
  Globe, 
  Clock, 
  Users, 
  Calendar,
  Heart,
  Share2,
  MessageCircle,
  Award,
  CheckCircle,
  Building2,
  X,
  Send
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import OSMMap from '../components/OSMMap';
import ReviewsList from '../components/ReviewsList';

export default function ForetagDetalj() {
  const { foretagsNamn } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  
  const [activeTab, setActiveTab] = useState('tjanster');
  const [foretag, setForetag] = useState(null);
  const [services, setServices] = useState([]);
  const [staff, setStaff] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favError, setFavError] = useState(null);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [messageSending, setMessageSending] = useState(false);

  // useLayoutEffect körs synkront innan renderingen
  useLayoutEffect(() => {
    // Använd flera metoder för att säkerställa scroll till toppen
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  // Extra säkerhetsåtgärd när komponenten mountas
  useEffect(() => {
    scrollToTop();
    
    // Tvinga scroll omedelbart
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    
    // Extra säkerhetsåtgärd med fördröjning
    const timer = setTimeout(() => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }, 50);
    
    return () => clearTimeout(timer);
  }, []);

  // Hjälpfunktion för att scrolla till toppen
  const scrollToTop = () => {
    // Använd requestAnimationFrame för att säkerställa att DOM har uppdaterats
    requestAnimationFrame(() => {
      // Använd flera metoder för att säkerställa scroll till toppen
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      
      // Tvinga scroll med scrollIntoView
      const firstElement = document.querySelector('header, .bg-white, body > *:first-child');
      if (firstElement) {
        firstElement.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
      
      // Extra säkerhetsåtgärd - sätt scroll-behavior till auto
      const originalScrollBehavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, 0);
      setTimeout(() => {
        document.documentElement.style.scrollBehavior = originalScrollBehavior;
      }, 100);
    });
  };

  // Global navigation listener för att tvinga scroll till toppen
  useEffect(() => {
    const handleNavigation = () => {
      // Tvinga scroll till toppen vid navigation
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    // Lyssna på popstate (när användaren navigerar)
    window.addEventListener('popstate', handleNavigation);
    
    // Lyssna på pushstate (när programmet navigerar)
    const originalPushState = window.history.pushState;
    window.history.pushState = function(...args) {
      originalPushState.apply(window.history, args);
      handleNavigation();
    };

    return () => {
      window.removeEventListener('popstate', handleNavigation);
      window.history.pushState = originalPushState;
    };
  }, []);

  // Hämta företagsdata
  useEffect(() => {
    
    if (!foretagsNamn) {
      setError('Företagsnamn saknas');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    let unsubscribeReviews = null;

    // Hämta företagsprofil - försök först med foretagsNamn, sedan med namn
    const foretagQuery = query(
      collection(db, 'foretagsProfil'),
      where('godkand', '==', true)
    );

    const unsubscribeForetag = onSnapshot(
      foretagQuery,
      (snapshot) => {
        if (snapshot.empty) {
          setError('Företag hittades inte');
          setLoading(false);
          return;
        }

        // Hitta företaget som matchar namnet
        const foretagDoc = snapshot.docs.find(doc => {
          const data = doc.data();
          return data.foretagsNamn === foretagsNamn || 
                 data.namn === foretagsNamn ||
                 data.foretag === foretagsNamn;
        });

        if (!foretagDoc) {
          setError('Företag hittades inte');
          setLoading(false);
          return;
        }

        const foretagData = foretagDoc.data();
        setForetag({
          id: foretagDoc.id,
          ...foretagData,
          namn: foretagData.foretagsNamn || foretagData.namn || foretagData.foretag,
          foretagsNamn: foretagData.foretagsNamn || foretagData.namn || foretagData.foretag,
          image: foretagData.loggaURL || foretagData.logotypURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(foretagData.foretagsNamn || foretagData.namn || foretagData.foretag)}`,
          rating: foretagData.medelbetyg || foretagData.betyg || 0,
          reviewCount: foretagData.antalRecensioner || 0,
        });

        // Hämta anställda
        if (foretagData.anstallda && Array.isArray(foretagData.anstallda)) {
          setStaff(foretagData.anstallda);
        }

        // Hämta recensioner
        const reviewsQuery = query(
          collection(db, 'recensioner'),
          where('foretagsNamn', '==', foretagData.foretagsNamn || foretagData.namn || foretagData.foretag)
        );

        unsubscribeReviews = onSnapshot(
          reviewsQuery,
          (reviewsSnapshot) => {
            const reviewsList = reviewsSnapshot.docs.map(doc => ({
              id: doc.id,
              ...doc.data(),
              createdAt: doc.data().createdAt?.toDate?.() || new Date(doc.data().createdAt)
            }));
            setReviews(reviewsList);
          },
          (error) => {
            console.error('Fel vid hämtning av recensioner:', error);
          }
        );

        setLoading(false);
      },
      (error) => {
        console.error('Fel vid hämtning av företag:', error);
        setError('Kunde inte ladda företagsinformation');
        setLoading(false);
      }
    );

    return () => {
      unsubscribeForetag();
      if (unsubscribeReviews) {
        unsubscribeReviews();
      }
    };
  }, [foretagsNamn]);

  // Förbättrad scroll-to-top funktionalitet
  useEffect(() => {
    // Scroll till toppen när loading ändras
    if (!loading) {
      // Omedelbar scroll
      scrollToTop();
      
      // Fördröjd scroll för att säkerställa att innehållet har laddats
      setTimeout(() => {
        scrollToTop();
      }, 100);
      
      // Extra säkerhetsåtgärd efter längre fördröjning
      setTimeout(() => {
        scrollToTop();
      }, 300);
      
      // Ytterligare säkerhetsåtgärd
      setTimeout(() => {
        scrollToTop();
      }, 500);
      
      // Sista säkerhetsåtgärd
      setTimeout(() => {
        scrollToTop();
      }, 1000);
    }
  }, [loading]);

  // Scroll till toppen när foretag-data laddas
  useEffect(() => {
    if (foretag) {
      scrollToTop();
    }
  }, [foretag]);

  // Scroll till toppen när activeTab ändras
  useEffect(() => {
    scrollToTop();
  }, [activeTab]);

  // Hämta tjänster när foretag laddats och id finns
  useEffect(() => {
    if (!foretag?.id) return;
    
    let unsubscribeByName = null;
    
    // Försök först med ID, sedan med namn som backup
    const servicesQuery = query(
      collection(db, 'foretagTjanster'),
      where('foretagsID', '==', foretag.id)
    );
    
    // Backup query med företagsnamn
    const servicesQueryByName = query(
      collection(db, 'foretagTjanster'),
      where('foretagsNamn', '==', foretag.foretagsNamn)
    );
    
    const unsubscribeServices = onSnapshot(
      servicesQuery,
      (servicesSnapshot) => {
        const servicesList = servicesSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        // Om inga tjänster hittades med ID, försök med namn som backup
        if (servicesList.length === 0) {
          unsubscribeByName = onSnapshot(
            servicesQueryByName,
            (nameSnapshot) => {
              const servicesListByName = nameSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
              }));
              
              setServices(servicesListByName);
            }
          );
        } else {
          setServices(servicesList);
        }
      },
      (error) => {
        console.error('Fel vid hämtning av tjänster:', error);
      }
    );
    
    return () => {
      unsubscribeServices();
      if (unsubscribeByName) {
        unsubscribeByName();
      }
    };
  }, [foretag?.id]);

  // Kontrollera om företaget är favorit
  useEffect(() => {
    if (!user?.uid || !foretag?.foretagsNamn) return;

    const favoriteQuery = query(
      collection(db, 'favoriter'),
      where('userId', '==', user.uid),
      where('foretagsNamn', '==', foretag.foretagsNamn)
    );

    const unsubscribe = onSnapshot(
      favoriteQuery,
      (snapshot) => {
        setIsFavorite(!snapshot.empty);
      }
    );

    return () => unsubscribe();
  }, [user?.uid, foretag?.foretagsNamn]);

  // Toggle favorit
  const toggleFavorite = async () => {
    if (!user?.uid) {
      navigate('/login');
      return;
    }
    if (!foretag?.foretagsNamn) return;

    setFavError(null);

    try {
      const favoriteRef = doc(db, 'favoriter', `${user.uid}_${foretag.foretagsNamn}`);
      if (isFavorite) {
        await deleteDoc(favoriteRef);
      } else {
        const favData = {
          userId: user.uid,
          foretagsNamn: foretag.foretagsNamn,
          foretagId: foretag?.id,
          loggaURL: foretag?.image,
          kategori: (foretag?.kategorier && foretag.kategorier[0]) ? foretag.kategorier[0] : '',
          plats: typeof foretag?.adress === 'string' 
            ? foretag.adress 
            : foretag.adress?.gata && foretag.adress?.postnummer && foretag.adress?.stad
              ? `${foretag.adress.gata}, ${foretag.adress.postnummer} ${foretag.adress.stad}`
              : foretag.adress?.stad || 'Plats okänd',
          createdAt: new Date().toISOString()
        };
        console.log('Sparar favorit:', favData);
        await setDoc(favoriteRef, favData);
      }
    } catch (error) {
      console.error('Fel vid favorit-toggle:', error);
      setFavError(error.message || 'Kunde inte spara favorit');
    }
  };

  // Boka tjänst
  const bookService = (service) => {
    // Navigera till kalendern för att välja datum först
    navigate(`/foretag/${foretagsNamn}/kalender?serviceId=${service.id}`);
  };

  // Skicka meddelande till företaget
  const handleSendMessage = async () => {
    if (!messageText.trim() || !user?.uid || !foretag?.id) return;
    
    setMessageSending(true);
    
    try {
      await addDoc(collection(db, 'meddelanden'), {
        kundId: user.uid,
        kundNamn: user.displayName || user.email || 'Kund',
        foretagsID: foretag.id,
        foretagsNamn: foretag.foretagsNamn || foretag.namn,
        message: messageText.trim(),
        meddelande: messageText.trim(), // Behåll för bakåtkompatibilitet
        datum: serverTimestamp(),
        createdAt: serverTimestamp(),
        read: false,
        type: 'customer_message',
        fran: 'kund' // Lägg till för att företagssidan ska kunna identifiera meddelandet
      });
      
      setMessageText('');
      setShowMessageModal(false);
      toast.success('Meddelande skickat!');
    } catch (error) {
      console.error('Fel vid skickning av meddelande:', error);
      toast.error('Kunde inte skicka meddelande');
    } finally {
      setMessageSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Fel</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => navigate('/sok')}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            Tillbaka till sök
          </button>
        </div>
      </div>
    );
  }

  if (!foretag) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Företag hittades inte</h2>
          <button
            onClick={() => navigate('/sok')}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            Tillbaka till sök
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/katalog')}
              className="p-2 hover:bg-gray-100 rounded-full"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1">
              <h1 className="text-xl font-semibold">{foretag.namn}</h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleFavorite}
                disabled={!foretag}
                className={`p-2 rounded-full transition-colors duration-150 ${
                  isFavorite 
                    ? 'text-red-500 bg-red-50' 
                    : 'text-gray-400 hover:text-red-500 hover:bg-red-50'
                }`}
                aria-label={isFavorite ? 'Ta bort från favoriter' : 'Lägg till i favoriter'}
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
              {favError && (
                <div className="text-red-600 text-sm mb-2">{favError}</div>
              )}
              <button 
                onClick={() => setShowMessageModal(true)}
                className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-full"
                aria-label="Skicka meddelande"
              >
                <MessageCircle className="w-5 h-5" />
              </button>
              <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full">
                <Share2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Företagsinfo */}
      <div className="bg-white">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <div className="flex gap-6">
            <img
              src={foretag.image}
              alt={foretag.namn}
              className="w-24 h-24 rounded-xl object-cover border"
            />
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">{foretag.namn}</h2>
              <div className="flex items-center gap-4 mb-3">
                <div className="flex items-center gap-1">
                  <Star className="w-5 h-5 text-yellow-400 fill-current" />
                  <span className="font-semibold">{typeof foretag.rating === 'number' ? foretag.rating.toFixed(1) : 'N/A'}</span>
                  <span className="text-gray-600">({typeof foretag.reviewCount === 'number' ? foretag.reviewCount : 0} betyg)</span>
                </div>
                {foretag.verifierad && (
                  <div className="flex items-center gap-1 text-green-600">
                    <CheckCircle className="w-4 h-4" />
                    <span className="text-sm">Verifierad</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1 text-gray-600 mb-2">
                <MapPin className="w-4 h-4" />
                <span>
                  {typeof foretag.adress === 'string' 
                    ? foretag.adress 
                    : foretag.adress?.gata && foretag.adress?.postnummer && foretag.adress?.stad
                      ? `${foretag.adress.gata}, ${foretag.adress.postnummer} ${foretag.adress.stad}`
                      : foretag.adress?.stad || 'Plats okänd'
                  }
                </span>
              </div>
              <p className="text-gray-700 mb-4">{foretag.beskrivning}</p>
              
              {/* Kontaktinfo */}
              <div className="flex flex-wrap gap-4 text-sm">
                {foretag.telefon && (
                  <div className="flex items-center gap-1 text-gray-600">
                    <Phone className="w-4 h-4" />
                    <span>{foretag.telefon}</span>
                  </div>
                )}
                {foretag.email && (
                  <div className="flex items-center gap-1 text-gray-600">
                    <Mail className="w-4 h-4" />
                    <span>{foretag.email}</span>
                  </div>
                )}
                {foretag.hemsida && (
                  <div className="flex items-center gap-1 text-blue-600">
                    <Globe className="w-4 h-4" />
                    <a href={foretag.hemsida} target="_blank" rel="noopener noreferrer">
                      Hemsida
                    </a>
                  </div>
                )}
                {foretag.oeppettider && (
                  <div className="flex items-center gap-1 text-gray-600">
                    <Clock className="w-4 h-4" />
                    <span>{foretag.oeppettider}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4">
          <div className="flex gap-8">
            {[
                          { id: 'tjanster', label: 'Tjänster', icon: Calendar },
            { id: 'personal', label: 'Personal', icon: Users },
            { id: 'recensioner', label: 'Recensioner', icon: Star },
            { id: 'om', label: 'Om', icon: Building2 }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 py-4 px-2 border-b-2 font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tab content */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        {activeTab === 'tjanster' && (
          <div className="space-y-4">
            <h3 className="text-xl font-semibold mb-4">Boka tjänst</h3>
            {services.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                Inga tjänster tillgängliga just nu
              </div>
            ) : (
              services.map((service) => (
                <div key={service.id} className="bg-white rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <h4 className="font-semibold text-lg">
                        {service.undertjanst || service.huvudtjanst || service.titel || 'Tjänst'}
                      </h4>
                      <p className="text-gray-600 text-sm mb-1">
                        {service.huvudtjanst && service.undertjanst && service.huvudtjanst !== service.undertjanst 
                          ? `${service.huvudtjanst} - ${service.undertjanst}` 
                          : service.huvudtjanst || service.undertjanst
                        }
                      </p>
                      {service.beskrivning && (
                        <p className="text-gray-600 text-sm mb-2">{service.beskrivning}</p>
                      )}
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span className="font-medium text-blue-600">
                          {service.pris} {service.enhet || 'kr'}
                        </span>
                        {service.estimertTid && (
                          <span>⏱️ {service.estimertTid} timmar</span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => bookService(service)}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Boka
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'personal' && (
          <div>
            <h3 className="text-xl font-semibold mb-4">Personal</h3>
            {staff.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                Ingen personal information tillgänglig
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {staff.map((person, index) => (
                  <div key={index} className="bg-white rounded-lg border p-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={person.bild || `https://ui-avatars.com/api/?name=${encodeURIComponent(person.namn)}`}
                        alt={person.namn}
                        className="w-12 h-12 rounded-full object-cover"
                      />
                      <div>
                        <h4 className="font-semibold">{person.namn}</h4>
                        <p className="text-gray-600 text-sm">{person.beskrivning}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'recensioner' && (
          <div>
            <h3 className="text-xl font-semibold mb-4">Recensioner</h3>
                            <ReviewsList foretagsID={foretag.id} />
          </div>
        )}

        {activeTab === 'om' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-xl font-semibold mb-4">Om företaget</h3>
              <p className="text-gray-700 leading-relaxed">{foretag.beskrivning}</p>
            </div>

            {foretag.kategorier && foretag.kategorier.length > 0 && (
              <div>
                <h4 className="font-semibold mb-2">Specialiteter</h4>
                <div className="flex flex-wrap gap-2">
                  {foretag.kategorier.map((kategori, index) => (
                    <span
                      key={index}
                      className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm"
                    >
                      {kategori}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {foretag.lat && foretag.lng && (
              <div>
                <h4 className="font-semibold mb-2">Plats</h4>
                <OSMMap
                  center={[foretag.lat, foretag.lng]}
                  zoom={15}
                  height="300px"
                  markers={[{
                    lat: foretag.lat,
                    lng: foretag.lng,
                    type: 'company',
                    popup: foretag.namn
                  }]}
                />
              </div>
            )}

            {foretag.arbetstider && (
              <div>
                <h4 className="font-semibold mb-2">Öppettider</h4>
                <div className="bg-gray-50 rounded-lg p-4">
                  {Object.entries(foretag.arbetstider).map(([day, hours]) => (
                    <div key={day} className="flex justify-between py-1">
                      <span className="capitalize">{day}</span>
                      <span>
                        {hours.start && hours.slut 
                          ? `${hours.start} - ${hours.slut}`
                          : 'Stängt'
                        }
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Meddelande Modal */}
      {showMessageModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full">
            {/* Modal Header */}
            <div className="p-6 border-b border-gray-100">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">
                  Skicka meddelande till {foretag?.namn}
                </h3>
                <button
                  onClick={() => {
                    setShowMessageModal(false);
                    setMessageText('');
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              {!user ? (
                <div className="text-center">
                  <p className="text-gray-600 mb-4">Du måste vara inloggad för att skicka meddelanden</p>
                  <button
                    onClick={() => {
                      setShowMessageModal(false);
                      navigate('/login');
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Logga in
                  </button>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Meddelande:
                  </label>
                  <textarea
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Skriv ditt meddelande här..."
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  />
                  
                  {/* Modal Footer */}
                  <div className="flex gap-3 mt-4">
                    <button
                      onClick={() => {
                        setShowMessageModal(false);
                        setMessageText('');
                      }}
                      className="flex-1 px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                      Avbryt
                    </button>
                    <button
                      onClick={handleSendMessage}
                      disabled={!messageText.trim() || messageSending}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {messageSending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Skickar...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          Skicka
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 