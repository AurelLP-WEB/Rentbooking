// src/pages/ForetagKundbokningar.jsx
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  collection,
  query,
  where,
  limit,
  startAfter,
  onSnapshot,
  deleteDoc,
  doc,
  updateDoc,
  addDoc,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { usePagination, PaginationControls } from '../hooks/usePagination';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  Search,
  Filter,
  AlertCircle,
  Users
} from 'lucide-react';

// Components
import BookingDetailModal from '../components/booking/BookingDetailModal';
import BookingCard from '../components/booking/BookingCard';
import BookingStats from '../components/booking/BookingStats';

// Constants and utilities
import { DEFAULT_PAGE_SIZE, END_OF_DAY_HOUR, END_OF_DAY_MINUTE, END_OF_DAY_SECOND, END_OF_DAY_MILLISECOND } from '../constants/bookingConstants';

export default function ForetagKundbokningar() {
  const { user, userProfile } = useAuth();
  const toast = useToast();
  
  // State
  const [allBookings, setAllBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [error, setError] = useState(null);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('created_desc');

  // Pagination
  const {
    pagination,
    updatePagination,
    goToNextPage,
    goToPrevPage,
    changePageSize,
    setLastDocForPage,
    getLastDocForPage,
    stats
  } = usePagination(DEFAULT_PAGE_SIZE);

  // Authorization check
  useEffect(() => {
    if (!user) {
      toast.error('Du måste vara inloggad');
      return;
    }
    if (userProfile?.roll !== 'foretag') {
      toast.error('Endast företag har tillgång till denna sida');
    }
  }, [user, userProfile, toast]);

  // Fetch bookings with pagination
  const fetchBookings = useCallback(() => {
    if (!userProfile?.roll || userProfile.roll !== 'foretag') {
      return () => {}; // Return cleanup function
    }
    
    updatePagination({ loading: true });
    setError(null);
    
    const companyId = userProfile.companyId || user.uid;
    
    try {
      let q = query(
        collection(db, 'bookings'),
        where('companyId', '==', companyId),
        limit(pagination.pageSize + 1)
      );

      // Add pagination
      if (pagination.currentPage > 1) {
        const lastDoc = getLastDocForPage(pagination.currentPage);
        if (lastDoc) {
          q = query(
            collection(db, 'bookings'),
            where('companyId', '==', companyId),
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
            skapad: doc.data().skapad?.toDate?.() || new Date()
          }));

          // Manual sorting since we can't use orderBy without composite index
          data.sort((a, b) => {
            switch (sortBy) {
              case 'created_asc':
                return a.skapad - b.skapad;
              case 'amount_desc':
                return (b.total || 0) - (a.total || 0);
              case 'amount_asc':
                return (a.total || 0) - (b.total || 0);
              case 'name_asc':
                return (a.userDisplayName || '').localeCompare(b.userDisplayName || '');
              case 'name_desc':
                return (b.userDisplayName || '').localeCompare(a.userDisplayName || '');
              default: // created_desc
                return b.skapad - a.skapad;
            }
          });

          setAllBookings(data);

          if (actualDocs.length > 0) {
            setLastDocForPage(pagination.currentPage, actualDocs[actualDocs.length - 1]);
          }

          updatePagination({
            hasNextPage,
            hasPrevPage: pagination.currentPage > 1,
            loading: false
          });

          setLoading(false);

        } catch (error) {
          console.error('Error processing bookings:', error);
          setError('Fel vid bearbetning av bokningar');
          updatePagination({ loading: false });
          setLoading(false);
        }
      }, (error) => {
        console.error('Error fetching bookings:', error);
        setError('Kunde inte hämta bokningar');
        updatePagination({ loading: false });
        setLoading(false);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error setting up bookings query:', error);
      setError('Fel vid anslutning till databasen');
      updatePagination({ loading: false });
      setLoading(false);
      return () => {}; // Return cleanup function
    }
  }, [pagination.currentPage, pagination.pageSize, userProfile, user, sortBy, updatePagination, getLastDocForPage, setLastDocForPage]);

  // Effect to fetch bookings
  useEffect(() => {
    const unsubscribe = fetchBookings();
    return unsubscribe;
  }, [fetchBookings]);

  // Filter bookings
  const filteredBookings = useMemo(() => {
    return allBookings.filter(booking => {
      // Search filter
      if (searchTerm) {
        const searchText = [
          booking.userDisplayName || '',
          booking.userName || '',
          booking.userEmail || '',
          booking.id || '',
          booking.items?.[0]?.titel || '',
          booking.serviceName || ''
        ].join(' ').toLowerCase();
        
        if (!searchText.includes(searchTerm.toLowerCase())) {
          return false;
        }
      }

      // Status filter
      if (statusFilter && booking.status !== statusFilter) {
        return false;
      }

      // Date filters
      if (dateFrom) {
        const bookingDate = new Date(booking.items?.[0]?.valdTid?.datum || booking.date || booking.skapad);
        if (bookingDate < new Date(dateFrom)) {
          return false;
        }
      }

      if (dateTo) {
        const bookingDate = new Date(booking.items?.[0]?.valdTid?.datum || booking.date || booking.skapad);
        const toDate = new Date(dateTo);
        toDate.setHours(END_OF_DAY_HOUR, END_OF_DAY_MINUTE, END_OF_DAY_SECOND, END_OF_DAY_MILLISECOND);
        if (bookingDate > toDate) {
          return false;
        }
      }

      return true;
    });
  }, [allBookings, searchTerm, statusFilter, dateFrom, dateTo]);

  // Actions
  const handleUpdateBooking = async (bookingId, updateData) => {
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        ...updateData,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid
      });
      
      toast.success('Bokning uppdaterad!');
    } catch (error) {
      console.error('Error updating booking:', error);
      toast.error('Kunde inte uppdatera bokning');
    }
  };

  const handleDeleteBooking = async (bookingId) => {
    if (!window.confirm('Är du säker på att du vill ta bort denna bokning?')) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'bookings', bookingId));
      toast.success('Bokning borttagen!');
    } catch (error) {
      console.error('Error deleting booking:', error);
      toast.error('Kunde inte ta bort bokning');
    }
  };

  const handleSendMessage = async (booking, messageText) => {
    try {
      await addDoc(collection(db, 'messages'), {
        bookingId: booking.id,
        fromCompany: true,
        fromUserId: user.uid,
        toUserId: booking.userId,
        fromName: userProfile.foretagsNamn || userProfile.namn || 'Företag',
        toName: booking.userDisplayName || booking.userName || 'Kund',
        message: messageText,
        timestamp: serverTimestamp(),
        read: false,
        type: 'booking_message'
      });
      
      toast.success('Meddelande skickat!');
    } catch (error) {
      console.error('Error sending message:', error);
      toast.error('Kunde inte skicka meddelande');
    }
  };

  const handleCallCustomer = (booking) => {
    if (booking.userPhone) {
      window.open(`tel:${booking.userPhone}`, '_self');
      toast.info(`Ringer ${booking.userDisplayName || 'kund'}...`);
    } else {
      toast.warning('Inget telefonnummer tillgängligt');
    }
  };

  const handleQuickMessage = async (booking) => {
    const message = prompt('Skriv ett snabbt meddelande till kunden:');
    if (message && message.trim()) {
      await handleSendMessage(booking, message.trim());
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto p-6">
          <LoadingSpinner />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto p-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-red-800 mb-2">Fel vid laddning</h2>
            <p className="text-red-600 mb-4">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Ladda om sidan
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <div className="container mx-auto p-4 md:p-6">
        <div className="max-w-7xl mx-auto">
          
          {/* Header */}
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-6 mb-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-100 to-purple-100 rounded-2xl flex items-center justify-center">
                  <Users className="w-8 h-8 text-blue-600" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Kundbokningar</h1>
                  <p className="text-gray-600">
                    Hantera och följ upp alla kundbokningar för ditt företag
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                    showFilters 
                      ? 'bg-blue-600 text-white' 
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <Filter className="w-4 h-4" />
                  Filter
                </button>
              </div>
            </div>

            {/* Stats */}
            <BookingStats bookings={allBookings} />
          </div>

          {/* Filters */}
          {showFilters && (
            <div className="bg-white rounded-xl shadow border border-gray-100 p-6 mb-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Sök
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Sök kund, email, tjänst..."
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Status
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Alla statusar</option>
                    <option value="pending">Väntande</option>
                    <option value="confirmed">Bekräftad</option>
                    <option value="completed">Slutförd</option>
                    <option value="cancelled">Avbokad</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Från datum
                  </label>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Till datum
                  </label>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                <div className="flex items-center gap-2">
                  <label className="block text-sm font-medium text-gray-700">
                    Sortera efter:
                  </label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="created_desc">Nyast först</option>
                    <option value="created_asc">Äldst först</option>
                    <option value="amount_desc">Högst belopp</option>
                    <option value="amount_asc">Lägst belopp</option>
                    <option value="name_asc">Namn A-Z</option>
                    <option value="name_desc">Namn Z-A</option>
                  </select>
                </div>
                
                <button
                  onClick={() => {
                    setSearchTerm('');
                    setStatusFilter('');
                    setDateFrom('');
                    setDateTo('');
                    setSortBy('created_desc');
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Rensa filter
                </button>
              </div>
            </div>
          )}

          {/* Results Summary */}
          <div className="bg-white rounded-xl shadow border border-gray-100 p-4 mb-6">
            <div className="flex items-center justify-between">
              <p className="text-gray-600">
                Visar <span className="font-semibold">{filteredBookings.length}</span> av <span className="font-semibold">{allBookings.length}</span> bokningar
              </p>
              
              <PaginationControls
                pagination={pagination}
                stats={stats}
                onNextPage={goToNextPage}
                onPrevPage={goToPrevPage}
                onPageSizeChange={changePageSize}
                className="!p-0"
              />
            </div>
          </div>

          {/* Bookings List */}
          <div className="space-y-6 mb-6">
            {filteredBookings.length === 0 ? (
              <div className="bg-white rounded-xl shadow border border-gray-100 p-12 text-center">
                <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-600 mb-2">Inga bokningar hittades</h3>
                <p className="text-gray-500">
                  {searchTerm || statusFilter || dateFrom || dateTo 
                    ? 'Prova att ändra dina filterinställningar' 
                    : 'Du har inga kundbokningar än'
                  }
                </p>
              </div>
            ) : (
              <div className="grid gap-6">
                {filteredBookings.map(booking => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    onView={setSelectedBooking}
                    onQuickUpdate={handleUpdateBooking}
                    onQuickDelete={handleDeleteBooking}
                    onQuickMessage={handleQuickMessage}
                    onQuickCall={handleCallCustomer}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Bottom Pagination */}
          {filteredBookings.length > 0 && (
            <div className="bg-white rounded-xl shadow border border-gray-100 p-4">
              <PaginationControls
                pagination={pagination}
                stats={stats}
                onNextPage={goToNextPage}
                onPrevPage={goToPrevPage}
                onPageSizeChange={changePageSize}
              />
            </div>
          )}
        </div>
      </div>

      {/* Detail Modal */}
      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onUpdate={handleUpdateBooking}
          onDelete={handleDeleteBooking}
          onMessage={handleSendMessage}
          onCall={handleCallCustomer}
        />
      )}
    </div>
  );
} 