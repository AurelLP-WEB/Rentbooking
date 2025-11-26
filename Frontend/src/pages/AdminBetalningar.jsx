import React, { useEffect, useState, useMemo } from 'react';
import { collection, query, orderBy, limit, startAfter, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { usePagination, PaginationControls } from '../hooks/usePagination';
import { DollarSign, Calendar, Building2, Users, TrendingUp } from 'lucide-react';

export default function AdminBetalningar() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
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
  } = usePagination(50); // 50 bokningar per sida

  // Hämta bokningar med paginering
  const fetchBookings = () => {
    setLoading(true);
    setError(null);
    updatePagination({ loading: true });

    try {
      // Bygg grundquery
      let q = query(
        collection(db, 'bookings'),
        orderBy('skapad', 'desc'),
        limit(pagination.pageSize + 1) // +1 för att kontrollera om det finns fler
      );

      // Lägg till startAfter för paginering (ej första sidan)
      if (pagination.currentPage > 1) {
        const lastDoc = getLastDocForPage(pagination.currentPage);
        if (lastDoc) {
          q = query(
            collection(db, 'bookings'),
            orderBy('skapad', 'desc'),
            startAfter(lastDoc),
            limit(pagination.pageSize + 1)
          );
        }
      }

      const unsubscribe = onSnapshot(q, (querySnapshot) => {
        try {
          const docs = querySnapshot.docs;
          const hasNextPage = docs.length > pagination.pageSize;
          
          // Ta bort extra dokument som bara användes för att kontrollera hasNextPage
          const actualDocs = hasNextPage ? docs.slice(0, -1) : docs;
          
          const bookingsList = actualDocs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            skapad: doc.data().skapad?.toDate?.() || new Date(),
            datum: doc.data().datum || ''
          }));

          setBookings(bookingsList);

          // Spara lastDoc för denna sida i cachen
          if (actualDocs.length > 0) {
            setLastDocForPage(pagination.currentPage, actualDocs[actualDocs.length - 1]);
          }

          // Uppdatera pagination state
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
      }, (err) => {
        console.error('Error fetching bookings:', err);
        setError('Fel vid hämtning av bokningar');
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
  }, [pagination.currentPage, pagination.pageSize]);

  // Beräkna total provision från visade bokningar
  const totalProvision = useMemo(() =>
    bookings.reduce((sum, b) => sum + (b.platformFeeAmount || 0), 0),
    [bookings]
  );

  // Beräkna statistik för visade bokningar
  const stats_display = useMemo(() => {
    const totalAmount = bookings.reduce((sum, b) => sum + (b.totalPris || 0), 0);
    const completedBookings = bookings.filter(b => b.status === 'completed' || b.status === 'bekräftad').length;
    const pendingBookings = bookings.filter(b => b.status === 'pending' || !b.status).length;
    
    return {
      totalAmount,
      completedBookings,
      pendingBookings,
      totalProvision
    };
  }, [bookings, totalProvision]);

  if (error) {
    return (
      <div className="max-w-6xl mx-auto py-10">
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
    <div className="max-w-7xl mx-auto py-10">
      <div className="flex items-center gap-3 mb-6">
        <DollarSign className="w-6 h-6 text-green-600" />
        <h1 className="text-2xl font-bold">Betalningar & Provision</h1>
      </div>

      {/* Statistikkort */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total omsättning (denna sida)</p>
              <p className="text-2xl font-bold text-gray-900">
                {stats_display.totalAmount.toLocaleString('sv-SE')} kr
              </p>
            </div>
            <TrendingUp className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total provision (denna sida)</p>
              <p className="text-2xl font-bold text-green-600">
                {stats_display.totalProvision.toLocaleString('sv-SE')} kr
              </p>
            </div>
            <DollarSign className="w-8 h-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Slutförda bokningar</p>
              <p className="text-2xl font-bold text-green-600">{stats_display.completedBookings}</p>
            </div>
            <Building2 className="w-8 h-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Väntande bokningar</p>
              <p className="text-2xl font-bold text-yellow-600">{stats_display.pendingBookings}</p>
            </div>
            <Calendar className="w-8 h-8 text-yellow-600" />
          </div>
        </div>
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

      <div className="bg-white rounded-xl shadow overflow-hidden">
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto mb-4"></div>
            <p>Laddar betalningar...</p>
          </div>
        ) : bookings.length === 0 ? (
          <div className="text-center py-12">
            <DollarSign className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">Inga betalningar hittades på denna sida.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Datum
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Bokning
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Företag
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Kund
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Provision
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {bookings.map(booking => (
                  <tr key={booking.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {booking.skapad ? booking.skapad.toLocaleDateString('sv-SE') : 'Okänt'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {booking.tjanst || 'Okänd tjänst'}
                        </div>
                        <div className="text-sm text-gray-500">
                          {booking.datum} {booking.tid}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {booking.foretagsNamn || booking.companyName || 'Okänt företag'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {booking.kundNamn || booking.customerName || 'Okänd kund'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {(booking.totalPris || 0).toLocaleString('sv-SE')} kr
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-green-600">
                      {(booking.platformFeeAmount || 0).toLocaleString('sv-SE')} kr
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        booking.status === 'completed' || booking.status === 'bekräftad'
                          ? 'bg-green-100 text-green-800'
                          : booking.status === 'cancelled' || booking.status === 'avbokad'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {booking.status === 'completed' || booking.status === 'bekräftad' ? 'Slutförd' :
                         booking.status === 'cancelled' || booking.status === 'avbokad' ? 'Avbokad' :
                         'Väntande'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination Controls - Bottom */}
      {!loading && bookings.length > 0 && (
        <PaginationControls
          pagination={pagination}
          stats={stats}
          onNextPage={goToNextPage}
          onPrevPage={goToPrevPage}
          onPageSizeChange={changePageSize}
          className="mt-6"
        />
      )}
    </div>
  );
} 