
// src/pages/CompanyDashboard.jsx
import React, { useEffect, useState } from 'react';
import StatsCard from '../components/company/StatsCard';
import BookingsCalendar from '../components/company/BookingsCalendar';
import ServiceList from '../components/company/ServiceList';
import MessagesPanel from '../components/company/MessagesPanel';
import ReviewsList from '../components/ReviewsList';
import PayoutHistory from '../components/company/PayoutHistory';
import ProfileSettings from '../components/company/ProfileSettings';
import StripeOnboarding from '../components/company/StripeOnboarding';
import { usePagination, PaginationControls } from '../hooks/usePagination';
import { Calendar, Star, Mail, CreditCard, TrendingUp, Users } from 'lucide-react';
import { collection, query, where, orderBy, limit, startAfter, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, getDocs, setDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { updatePassword } from 'firebase/auth';
import CompanyContract from '../components/contracts/CompanyContract';

export default function CompanyDashboard() {
  const { user, userProfile } = useAuth();
  const toast = useToast();
  const [stats, setStats] = useState([
    { title: 'Kommande bokningar', value: 0, icon: <Calendar /> },
    { title: 'Intäkt (7d)', value: '0 kr', icon: <CreditCard /> },
    { title: 'Nya recensioner', value: 0, icon: <Star /> },
  ]);
  
  // Separerad state för olika datakällor
  const [recentBookings, setRecentBookings] = useState([]); // För kalender och snabb överblick
  const [allBookings, setAllBookings] = useState([]); // För PayoutHistory och fullständig vy
  const [services, setServices] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState(null);

  // Pagination för fullständiga bokningar
  const {
    pagination,
    updatePagination,
    goToNextPage,
    goToPrevPage,
    changePageSize,
    setLastDocForPage,
    getLastDocForPage,
    stats: paginationStats
  } = usePagination(50);

  // Hämta senaste bokningar för statistik och kalender (begränsat för prestanda)
  useEffect(() => {
    if (!userProfile?.roll || userProfile.roll !== 'foretag') return;
    
    setLoading(true);
    setBookingsError(null);
    
    const companyId = userProfile.companyId || user.uid;
    
    // Hämta senaste 100 bokningar för statistik och kalender (utan orderBy för att undvika index-kravet)
    const statsQuery = query(
      collection(db, 'bookings'),
      where('companyId', '==', companyId),
      limit(100)
    );
    
    const unsubStats = onSnapshot(statsQuery, (snapshot) => {
      try {
        const data = snapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data(),
          skapad: doc.data().skapad?.toDate?.() || new Date()
        }));

        // Sortera manuellt eftersom vi inte kan använda orderBy utan index
        data.sort((a, b) => b.skapad - a.skapad);
        
        setRecentBookings(data);
        
        // Beräkna statistik
        const now = new Date();
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        
        // Kommande bokningar
        const kommande = data.filter(b => 
          b.status !== 'cancelled' && 
          new Date(b.date || b.datum) >= now
        );
        
        // Intäkt senaste 7 dagar
        const last7d = data.filter(b => 
          b.status !== 'cancelled' && 
          b.skapad >= weekAgo
        );
        const total7d = last7d.reduce((sum, b) => sum + (b.totalAmount || b.total || 0), 0);
        
        setStats([
          { title: 'Kommande bokningar', value: kommande.length, icon: <Calendar /> },
          { title: 'Intäkt (7d)', value: `${total7d.toLocaleString('sv-SE')} kr`, icon: <CreditCard /> },
          { title: 'Total bokningar', value: data.length, icon: <TrendingUp /> },
        ]);
        
        setLoading(false);
      } catch (error) {
        console.error('Error processing recent bookings:', error);
        setBookingsError('Fel vid hämtning av bokningsstatistik');
        setLoading(false);
      }
    }, (error) => {
      console.error('Error fetching recent bookings:', error);
      setBookingsError('Kunde inte hämta bokningsdata');
      setLoading(false);
    });
    
    return () => unsubStats();
  }, [user, userProfile]);

  // Hämta alla bokningar med paginering (för PayoutHistory och fullständig vy)
  const fetchAllBookings = () => {
    if (!userProfile?.roll || userProfile.roll !== 'foretag') return;
    
    updatePagination({ loading: true });
    const companyId = userProfile.companyId || user.uid;
    
    try {
      // Bygg paginerad query (utan orderBy för att undvika index-kravet)
      let allBookingsQuery = query(
        collection(db, 'bookings'),
        where('companyId', '==', companyId),
        limit(pagination.pageSize + 1)
      );

      // Lägg till startAfter för paginering (utan orderBy för att undvika index-kravet)
      if (pagination.currentPage > 1) {
        const lastDoc = getLastDocForPage(pagination.currentPage);
        if (lastDoc) {
          allBookingsQuery = query(
            collection(db, 'bookings'),
            where('companyId', '==', companyId),
            startAfter(lastDoc),
            limit(pagination.pageSize + 1)
          );
        }
      }

      const unsubAll = onSnapshot(allBookingsQuery, (snapshot) => {
        try {
          const docs = snapshot.docs;
          const hasNextPage = docs.length > pagination.pageSize;
          const actualDocs = hasNextPage ? docs.slice(0, -1) : docs;
          
          const data = actualDocs.map(doc => ({ 
            id: doc.id, 
            ...doc.data(),
            skapad: doc.data().skapad?.toDate?.() || new Date()
          }));

          // Sortera manuellt eftersom vi inte kan använda orderBy utan index
          data.sort((a, b) => b.skapad - a.skapad);

          setAllBookings(data);

          // Spara lastDoc för paginering
          if (actualDocs.length > 0) {
            setLastDocForPage(pagination.currentPage, actualDocs[actualDocs.length - 1]);
          }

          updatePagination({
            hasNextPage,
            hasPrevPage: pagination.currentPage > 1,
            loading: false
          });

        } catch (error) {
          console.error('Error processing all bookings:', error);
          updatePagination({ loading: false });
        }
      }, (error) => {
        console.error('Error fetching all bookings:', error);
        updatePagination({ loading: false });
      });

      return unsubAll;
    } catch (error) {
      console.error('Error setting up all bookings query:', error);
      updatePagination({ loading: false });
      return () => {};
    }
  };

  // Hämta alla bokningar när pagination ändras
  useEffect(() => {
    const unsubscribe = fetchAllBookings();
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [pagination.currentPage, pagination.pageSize, userProfile]);

  // Hämta tjänster med limit
  useEffect(() => {
    if (!userProfile?.roll || userProfile.roll !== 'foretag') return;
    setServicesLoading(true);
    const q = query(
      collection(db, 'foretagTjanster'),
      where('foretagsID', '==', user.uid),
      orderBy('skapad', 'desc'),
      limit(50) // Begränsa tjänster
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setServices(data);
      setServicesLoading(false);
    });
    return () => unsub();
  }, [user, userProfile]);

  // Hämta meddelanden med limit
  useEffect(() => {
    if (!userProfile?.roll || userProfile.roll !== 'foretag') return;
    setMessagesLoading(true);
    const q = query(
      collection(db, 'messages'),
      where('foretagsId', '==', user.uid),
      orderBy('datum', 'desc'),
      limit(20) // Begränsa meddelanden
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setMessages(data);
      setMessagesLoading(false);
    });
    return () => unsub();
  }, [user, userProfile]);

  // Hantera profiluppdatering
  const handleUpdateProfile = async (updatedData) => {
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        ...updatedData,
        lastUpdated: serverTimestamp()
      });
      toast.success('Profil uppdaterad!');
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error('Kunde inte uppdatera profil');
    }
  };

  // Hantera lösenordsuppdatering
  const handleUpdatePassword = async (newPassword) => {
    try {
      await updatePassword(auth.currentUser, newPassword);
      toast.success('Lösenord uppdaterat!');
    } catch (error) {
      console.error('Error updating password:', error);
      toast.error('Kunde inte uppdatera lösenord');
    }
  };

  if (!userProfile || userProfile.roll !== 'foretag') {
    return <div className="text-center py-8">Du har inte tillgång till denna sida.</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-7xl">
        <h1 className="text-3xl font-bold mb-8">Företagspanel</h1>

        {bookingsError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-600">{bookingsError}</p>
            <button 
              onClick={() => window.location.reload()} 
              className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
            >
              Ladda om sidan
            </button>
          </div>
        )}

        {/* Statistikkort */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {stats.map((stat, index) => (
            <StatsCard
              key={index}
              title={stat.title}
              value={stat.value}
              icon={stat.icon}
              loading={loading}
            />
          ))}
        </div>

        {/* Huvudinnehåll */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <BookingsCalendar 
            bookings={recentBookings} 
            loading={loading} 
          />
          <MessagesPanel 
            messages={messages} 
            loading={messagesLoading} 
          />
        </div>

        {/* Tjänster */}
        <div className="mb-6">
          <ServiceList 
            services={services} 
            loading={servicesLoading} 
          />
        </div>

        {/* Recensioner */}
        <div className="mb-6">
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-xl font-semibold mb-4">Recensioner</h2>
            <ReviewsList foretagsID={user.uid} />
          </div>
        </div>

        {/* PayoutHistory med paginerade bokningar */}
        <div className="mb-6">
          <div className="bg-white rounded-xl shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Alla Bokningar & Ekonomi</h2>
              <span className="text-sm text-gray-500">
                Visar {allBookings.length} av alla bokningar
              </span>
            </div>
            
            {/* Pagination Controls - Top */}
            <PaginationControls
              pagination={pagination}
              stats={paginationStats}
              onNextPage={goToNextPage}
              onPrevPage={goToPrevPage}
              onPageSizeChange={changePageSize}
              className="mb-6"
            />
            
            <PayoutHistory 
              bookings={allBookings} 
              loading={pagination.loading} 
            />
            
            {/* Pagination Controls - Bottom */}
            {allBookings.length > 0 && (
              <PaginationControls
                pagination={pagination}
                stats={paginationStats}
                onNextPage={goToNextPage}
                onPrevPage={goToPrevPage}
                onPageSizeChange={changePageSize}
                className="mt-6"
              />
            )}
          </div>
        </div>

        {/* Profil och inställningar */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
  <StripeOnboarding />
  <ProfileSettings 
    userProfile={userProfile}
    onUpdateProfile={handleUpdateProfile}
    onUpdatePassword={handleUpdatePassword}
    loading={loading}
  />
</div>

{/* ✅ Contractul pentru firmă */}
{/* <div className="mt-10 border-t pt-8">
  <CompanyContract />
</div> */}


      </div>
    </div>
  );
}

// Separata komponenten för Mina Betalningar med paginering
export function ForetagBetalningar() {
  const { user, userProfile } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  // Pagination för betalningssidan
  const {
    pagination,
    updatePagination,
    goToNextPage,
    goToPrevPage,
    changePageSize,
    setLastDocForPage,
    getLastDocForPage,
    stats
  } = usePagination(50);

  const fetchBookings = () => {
    if (!userProfile?.roll || userProfile.roll !== 'foretag') return;
    
    updatePagination({ loading: true });
    const companyId = userProfile.companyId || user.uid;
    
    try {
      let q = query(
        collection(db, 'bookings'),
        where('companyId', '==', companyId),
        limit(pagination.pageSize + 1)
      );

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

      const unsub = onSnapshot(q, (snapshot) => {
        try {
          const docs = snapshot.docs;
          const hasNextPage = docs.length > pagination.pageSize;
          const actualDocs = hasNextPage ? docs.slice(0, -1) : docs;
          
          const data = actualDocs.map(doc => ({ 
            id: doc.id, 
            ...doc.data(),
            skapad: doc.data().skapad?.toDate?.() || new Date()
          }));

          // Sortera manuellt eftersom vi inte kan använda orderBy utan index
          data.sort((a, b) => b.skapad - a.skapad);

          setBookings(data);

          if (actualDocs.length > 0) {
            setLastDocForPage(pagination.currentPage, actualDocs[actualDocs.length - 1]);
          }

          updatePagination({
            hasNextPage,
            hasPrevPage: pagination.currentPage > 1,
            loading: false
          });

        } catch (error) {
          console.error('Error processing bookings:', error);
          updatePagination({ loading: false });
        }
      });

      return unsub;
    } catch (error) {
      console.error('Error setting up bookings query:', error);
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
  }, [pagination.currentPage, pagination.pageSize, userProfile]);

  return (
    <div className="container mx-auto p-6">
      <h2 className="text-xl sm:text-2xl font-bold mb-4">Mina betalningar</h2>
      
      <PaginationControls
        pagination={pagination}
        stats={stats}
        onNextPage={goToNextPage}
        onPrevPage={goToPrevPage}
        onPageSizeChange={changePageSize}
        className="mb-6"
      />
      
      <PayoutHistory bookings={bookings} loading={pagination.loading} />
      
      {bookings.length > 0 && (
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
