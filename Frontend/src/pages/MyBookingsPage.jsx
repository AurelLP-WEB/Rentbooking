import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Users, ArrowRight, Search, CheckCircle, Star, MessageCircle } from 'lucide-react';
import { collection, query, where, orderBy, limit, startAfter, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { usePagination, PaginationControls } from '../hooks/usePagination';
import ReviewForm from '../components/ReviewForm';
import LoadingSpinner from '../components/LoadingSpinner';

export default function MyBookingsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [aktivFlik, setAktivFlik] = useState('kommande');
  const [bokningar, setBokningar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showRecensionForm, setShowRecensionForm] = useState(null);
  const [error, setError] = useState(null);

  // Pagination hook
  const {
    pagination,
    updatePagination,
    goToNextPage,
    goToPrevPage,
    changePageSize,
    setLastDocForPage,
    getLastDocForPage,
    stats
  } = usePagination(25); // 25 bokningar per sida för kundvy

  // Hämta användarens bokningar med paginering
  const fetchBookings = () => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    updatePagination({ loading: true });

    try {
      // Försök använda den fullständiga queryn med orderBy
      let q = query(
        collection(db, 'bookings'),
        where('customerId', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(pagination.pageSize + 1) // +1 för att kontrollera om det finns fler
      );

      // Lägg till startAfter för paginering
      if (pagination.currentPage > 1) {
        const lastDoc = getLastDocForPage(pagination.currentPage);
        if (lastDoc) {
          q = query(
            collection(db, 'bookings'),
            where('customerId', '==', user.uid),
            orderBy('createdAt', 'desc'),
            startAfter(lastDoc),
            limit(pagination.pageSize + 1)
          );
        }
      }

      const unsubscribe = onSnapshot(q, (snapshot) => {
        try {
          const docs = snapshot.docs;
          const hasNextPage = docs.length > pagination.pageSize;
          const actualDocs = hasNextPage ? docs.slice(0, -1) : docs;
          
          const data = actualDocs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            datum: doc.data().date?.toDate?.() || doc.data().datum?.toDate?.() || new Date(doc.data().createdAt),
            skapad: doc.data().createdAt?.toDate?.() || doc.data().skapad?.toDate?.() || new Date()
          }));
          
          setBokningar(data);

          // Spara lastDoc för paginering
          if (actualDocs.length > 0) {
            setLastDocForPage(pagination.currentPage, actualDocs[actualDocs.length - 1]);
          }

          updatePagination({
            hasNextPage,
            hasPrevPage: pagination.currentPage > 1,
            loading: false
          });

          setLoading(false);
        } catch (err) {
          console.error('Error processing bookings:', err);
          setError('Fel vid bearbetning av bokningsdata');
          setLoading(false);
          updatePagination({ loading: false });
        }
      }, (error) => {
        console.error('Fel vid hämtning av bokningar:', error);
        setError('Kunde inte hämta bokningar');
        setLoading(false);
        updatePagination({ loading: false });
      });

      return unsubscribe;
    } catch (err) {
      console.error('Error setting up bookings query:', err);
      setError('Fel vid konfiguration av bokningssökning');
      setLoading(false);
      updatePagination({ loading: false });
      return () => {};
    }
  };

  useEffect(() => {
    const unsubscribe = fetchBookings();
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [user, pagination.currentPage, pagination.pageSize]);

  // Filtrera bokningar baserat på status
  const kommandeBookings = bokningar.filter(booking => {
    const now = new Date();
    return booking.datum > now || booking.status === 'pending' || booking.status === 'confirmed';
  });

  const tidigareBookings = bokningar.filter(booking => {
    const now = new Date();
    return booking.datum <= now && booking.status !== 'pending' && booking.status !== 'confirmed';
  });

  const avbokadeBookings = bokningar.filter(booking => 
    booking.status === 'cancelled' || booking.status === 'avbokad'
  );

  const aktuellaBokningar = aktivFlik === 'kommande' ? kommandeBookings :
                           aktivFlik === 'tidigare' ? tidigareBookings :
                           avbokadeBookings;

  const formatDate = (date) => {
    if (!date) return '';
    return new Intl.DateTimeFormat('sv-SE', {
      weekday: 'long',
      year: 'numeric', 
      month: 'long',
      day: 'numeric'
    }).format(date);
  };

  const formatTime = (time) => {
    if (!time) return '';
    return time;
  };

  if (error) {
    return (
      <div className="max-w-4xl mx-auto py-10">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600">{error}</p>
          <button 
            onClick={() => window.location.reload()} 
            className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Ladda om sidan
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto py-10 px-4">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Mina bokningar</h1>
        


        {/* Fliknavigation */}
        <div className="border-b border-gray-200 mb-8">
          <nav className="-mb-px flex space-x-8">
            {[
              { key: 'kommande', label: 'Kommande', count: kommandeBookings.length, icon: Calendar },
              { key: 'tidigare', label: 'Tidigare', count: tidigareBookings.length, icon: CheckCircle },
              { key: 'avbokade', label: 'Avbokade', count: avbokadeBookings.length, icon: MessageCircle }
            ].map(({ key, label, count, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setAktivFlik(key)}
                className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
                  aktivFlik === key
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="w-5 h-5" />
                {label}
                {count > 0 && (
                  <span className="bg-gray-100 text-gray-600 py-1 px-2 rounded-full text-xs ml-1">
                    {count}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Pagination Controls - Top */}
        <PaginationControls
          pagination={pagination}
          stats={stats}
          onNextPage={goToNextPage}
          onPrevPage={goToPrevPage}
          onPageSizeChange={changePageSize}
          className="mb-6"
        />

        {/* Bokningslista */}
        {loading ? (
          <div className="text-center py-12">
            <LoadingSpinner />
            <p className="text-gray-600 mt-4">Laddar dina bokningar...</p>
          </div>
        ) : aktuellaBokningar.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-12 h-12 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {aktivFlik === 'kommande' ? 'Inga kommande bokningar' :
               aktivFlik === 'tidigare' ? 'Inga tidigare bokningar' :
               'Inga avbokade bokningar'}
            </h3>
            <p className="text-gray-600 mb-6">
              {aktivFlik === 'kommande' ? 'Du har inga kommande bokningar på denna sida.' :
               aktivFlik === 'tidigare' ? 'Du har inga tidigare bokningar på denna sida.' :
               'Du har inga avbokade bokningar på denna sida.'}
            </p>
            {aktivFlik === 'kommande' && (
              <button
                onClick={() => navigate('/services')}
                className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 mx-auto"
              >
                <Search className="w-5 h-5" />
                Boka en tjänst
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {aktuellaBokningar.map((booking) => (
              <div key={booking.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                        <Calendar className="w-6 h-6 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {booking.serviceName || booking.tjanst || 'Bokning'}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {booking.companyName || booking.foretagsNamn || 'Företag'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-sm font-medium text-gray-700">Datum & Tid</p>
                        <p className="text-gray-900">
                          {formatDate(booking.datum)}
                        </p>
                        <p className="text-gray-600">
                          {formatTime(booking.time || booking.tid)}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-700">Status</p>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          booking.status === 'confirmed' || booking.status === 'bekräftad' ? 'bg-green-100 text-green-800' :
                          booking.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                          booking.status === 'cancelled' || booking.status === 'avbokad' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {booking.status === 'confirmed' || booking.status === 'bekräftad' ? 'Bekräftad' :
                           booking.status === 'pending' ? 'Väntande' :
                           booking.status === 'cancelled' || booking.status === 'avbokad' ? 'Avbokad' :
                           booking.status || 'Okänd'}
                        </span>
                      </div>
                    </div>

                    {booking.totalAmount && (
                      <div className="mb-4">
                        <p className="text-sm font-medium text-gray-700">Kostnad</p>
                        <p className="text-lg font-semibold text-gray-900">
                          {booking.totalAmount.toLocaleString('sv-SE')} kr
                        </p>
                      </div>
                    )}

                    {booking.beskrivning && (
                      <div className="mb-4">
                        <p className="text-sm font-medium text-gray-700">Beskrivning</p>
                        <p className="text-gray-600">{booking.beskrivning}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 ml-6">
                    {aktivFlik === 'tidigare' && !booking.hasReview && (
                      <button
                        onClick={() => setShowRecensionForm(booking)}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 text-sm"
                      >
                        <Star className="w-4 h-4" />
                        Lämna recension
                      </button>
                    )}
                    
                    <button
                      onClick={() => navigate(`/booking/${booking.id}`)}
                      className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2 text-sm"
                    >
                      Visa detaljer
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination Controls - Bottom */}
        {!loading && aktuellaBokningar.length > 0 && (
          <PaginationControls
            pagination={pagination}
            stats={stats}
            onNextPage={goToNextPage}
            onPrevPage={goToPrevPage}
            onPageSizeChange={changePageSize}
            className="mt-6"
          />
        )}

        {/* Recensionsformulär modal */}
        {showRecensionForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
              <ReviewForm
                booking={showRecensionForm}
                onClose={() => setShowRecensionForm(null)}
                onSubmit={() => {
                  setShowRecensionForm(null);
                  // Uppdatera booking för att visa att recension lämnats
                  setBokningar(prev => prev.map(b => 
                    b.id === showRecensionForm.id ? { ...b, hasReview: true } : b
                  ));
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}