import React, { useEffect, useState } from 'react';
import { db } from '../firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { 
  adminCollections, 
  getSystemConfig, 
  getCollectionStats, 
  performAdminHealthCheck 
} from '../utils/adminUtils';
import { Shield, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

// Import de refaktorerade komponenterna
import { AdminStats, SystemDashboard } from './admin/components/AdminStats';
import BookingsManagement from './admin/components/BookingsManagement';
import AdminCharts from './admin/components/AdminCharts';
import StripeConnection from './admin/components/StripeConnection';
import ProvisionManagement from './admin/components/ProvisionManagement';

export default function AdminPanel() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();

  // App state
  const [appState, setAppState] = useState({
    loading: true,
    initialized: false,
    error: null,
    processing: new Set()
  });

  // Data state
  const [dataState, setDataState] = useState({
    bokningar: [],
    tjanster: [],
    recensioner: [],
    systemConfig: null,
    collectionStats: null,
    healthStatus: null
  });

  // Behörighetskontroll
  useEffect(() => {
    if (!user) return;

    if (!isAdmin) {
      toast.error('Du har inte behörighet att komma åt denna sida');
      return;
    }

    setAppState(prev => ({ ...prev, initialized: true }));
  }, [user, isAdmin, toast]);

  // Hämta admin-data
  const loadAdminData = async () => {
    try {
      const [config, stats, health] = await Promise.all([
        getSystemConfig(),
        getCollectionStats(),
        performAdminHealthCheck()
      ]);
      
      setDataState(prev => ({ 
        ...prev, 
        systemConfig: config,
        collectionStats: stats,
        healthStatus: health
      }));
    } catch (error) {
      console.error('Failed to load admin data:', error);
      setAppState(prev => ({ ...prev, error: 'Kunde inte ladda admin-data' }));
    }
  };

  // Hämta real-time data
  useEffect(() => {
    if (!appState.initialized || !isAdmin) return;

    setAppState(prev => ({ ...prev, loading: true, error: null }));

    // Ladda admin-data
    loadAdminData();

    const unsubscribers = [];

    // Bokningar
    const unsubBokningar = onSnapshot(
      collection(db, adminCollections.BOOKINGS),
      (snapshot) => {
        try {
          const bokningarList = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            datum: doc.data().datum || '',
            tid: doc.data().tid || '',
            skapad: doc.data().skapad?.toDate?.() || new Date()
          }));

          setDataState(prev => ({ ...prev, bokningar: bokningarList }));
        } catch (error) {
          console.error('Bokningar error:', error);
          toast.error('Fel vid hämtning av bokningar');
        }
      },
      (error) => {
        console.error('Bokningar snapshot error:', error);
        toast.error('Kunde inte hämta bokningar');
        setAppState(prev => ({ ...prev, error: 'Kunde inte hämta bokningar' }));
      }
    );

    // Tjänster
    const unsubTjanster = onSnapshot(
      collection(db, 'services'),
      (snapshot) => {
        try {
          const tjansterList = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));

          setDataState(prev => ({ ...prev, tjanster: tjansterList }));
        } catch (error) {
          console.error('Tjänster error:', error);
          toast.error('Fel vid hämtning av tjänster');
        }
      },
      (error) => {
        console.error('Tjänster snapshot error:', error);
        toast.error('Kunde inte hämta tjänster');
      }
    );

    // Recensioner
    const unsubRecensioner = onSnapshot(
      collection(db, 'recensioner'),
      (snapshot) => {
        try {
          const recensionerList = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            tidpunkt: doc.data().tidpunkt?.toDate?.() || new Date()
          }));

          setDataState(prev => ({ ...prev, recensioner: recensionerList }));
          setAppState(prev => ({ ...prev, loading: false }));
        } catch (error) {
          console.error('Recensioner error:', error);
          toast.error('Fel vid hämtning av recensioner');
          setAppState(prev => ({ ...prev, loading: false }));
        }
      },
      (error) => {
        console.error('Recensioner snapshot error:', error);
        toast.error('Kunde inte hämta recensioner');
        setAppState(prev => ({ ...prev, loading: false }));
      }
    );

    unsubscribers.push(unsubBokningar, unsubTjanster, unsubRecensioner);

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }, [appState.initialized, isAdmin, toast]);

  // Processing state helper
  const updateProcessingState = (bookingId, isProcessing) => {
    setAppState(prev => {
      const newProcessing = new Set(prev.processing);
      if (isProcessing) {
        newProcessing.add(bookingId);
      } else {
        newProcessing.delete(bookingId);
      }
      return { ...prev, processing: newProcessing };
    });
  };

  // Early returns
  if (!user) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-6"></div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Laddar...</h3>
          <p className="text-gray-600">Kontrollerar behörigheter</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-gray-100 flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Shield className="w-10 h-10 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Åtkomst nekad</h2>
          <p className="text-gray-600 mb-6">
            Du har inte behörighet att komma åt adminpanelen. 
            Endast administratörer kan komma åt denna sida.
          </p>
          <button
            onClick={() => window.history.back()}
            className="inline-flex items-center px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-xl font-semibold transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Gå tillbaka
          </button>
        </div>
      </div>
    );
  }

  if (appState.loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="container mx-auto px-4 py-8 flex items-center justify-center min-h-96">
          <div className="text-center">
            <div className="animate-spin w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-6"></div>
            <h3 className="text-2xl font-semibold text-gray-900 mb-2">Laddar adminpanel...</h3>
            <p className="text-gray-600">Hämtar data från databasen</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        
        {/* Page Header */}
        <header className="bg-white rounded-3xl shadow-xl p-8 mb-8 border border-gray-100">
          <div className="text-center">
            <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-blue-600" />
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              Adminpanel
            </h1>
            <p className="text-gray-600 mb-4">
              Övergripande kontroll och hantering av plattformen
            </p>
            <div className="text-sm text-gray-500">
              Inloggad som: <span className="font-medium text-gray-700">{user.email}</span> 
              <span className="mx-2">•</span>
              <span className="font-medium text-blue-600">Administratör</span>
            </div>
          </div>
        </header>

        {/* Statistics Cards */}
        <AdminStats 
          bokningar={dataState.bokningar}
          tjanster={dataState.tjanster}
          recensioner={dataState.recensioner}
        />

        {/* Charts Section */}
        <AdminCharts 
          bokningar={dataState.bokningar}
        />

        {/* System Dashboard */}
        <SystemDashboard 
          systemConfig={dataState.systemConfig}
          collectionStats={dataState.collectionStats}
          healthStatus={dataState.healthStatus}
        />

        {/* Stripe Connection */}
        <StripeConnection />

        {/* Provision Management */}
        <ProvisionManagement 
          bokningar={dataState.bokningar}
          processing={appState.processing}
          updateProcessingState={updateProcessingState}
        />

        {/* Bookings Management */}
        <BookingsManagement 
          bokningar={dataState.bokningar}
          processing={appState.processing}
          updateProcessingState={updateProcessingState}
        />

        {/* Admin Links */}
        <div className="space-y-6">
          <Link
            to="/admin/foretag"
            className="block bg-blue-600 hover:bg-blue-700 text-white rounded-2xl p-8 text-2xl font-bold shadow-lg transition-colors"
          >
            <span className="flex items-center gap-4">
              <span>Alla företag</span>
            </span>
            <span className="block text-base font-normal mt-2">Godkänn eller avvisa företag</span>
          </Link>
          <Link
            to="/admin/kunder"
            className="block bg-green-600 hover:bg-green-700 text-white rounded-2xl p-8 text-2xl font-bold shadow-lg transition-colors"
          >
            <span className="flex items-center gap-4">
              <span>Alla kunder</span>
            </span>
            <span className="block text-base font-normal mt-2">Visa och hantera alla kunder</span>
          </Link>
          <Link
            to="/admin/betalningar"
            className="block bg-purple-600 hover:bg-purple-700 text-white rounded-2xl p-8 text-2xl font-bold shadow-lg transition-colors"
          >
            <span className="flex items-center gap-4">
              <span>Alla betalningar</span>
            </span>
            <span className="block text-base font-normal mt-2">Visa och hantera alla betalningar</span>
          </Link>
        </div>
      </div>
    </div>
  );
} 