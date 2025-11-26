import React, { useEffect, useState } from 'react';
import { collection, query, where, orderBy, limit, startAfter, onSnapshot, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useToast } from '../context/ToastProvider';
import { useAuth } from '../AuthProvider';
import { usePagination, PaginationControls } from '../hooks/usePagination';
import { 
  Users, 
  CheckCircle, 
  XCircle, 
  MessageCircle, 
  Calendar, 
  Clock, 
  Trash2, 
  Loader 
} from 'lucide-react';

export default function AdminAllaKunder() {
  const [customers, setCustomers] = useState([]);
  const [kontaktmeddelanden, setKontaktmeddelanden] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('kunder');
  const [processing, setProcessing] = useState(new Set());
  const [error, setError] = useState(null);
  const toast = useToast();
  const { user } = useAuth();

  // Pagination hook för kunder
  const {
    pagination,
    updatePagination,
    goToNextPage,
    goToPrevPage,
    changePageSize,
    setLastDocForPage,
    getLastDocForPage,
    stats
  } = usePagination(50); // 50 kunder per sida

  // Processing state helper
  const updateProcessingState = (id, isProcessing) => {
    setProcessing(prev => {
      const newProcessing = new Set(prev);
      if (isProcessing) {
        newProcessing.add(id);
      } else {
        newProcessing.delete(id);
      }
      return newProcessing;
    });
  };

  // Hämta kunder med paginering
  const fetchCustomers = () => {
    setLoading(true);
    setError(null);
    updatePagination({ loading: true });

    try {
      // Bygg grundquery (använder endast where och limit för att undvika index-kravet)
      let q = query(
        collection(db, 'users'),
        where('roll', '==', 'kund'),
        limit(pagination.pageSize + 1) // +1 för att kontrollera om det finns fler
      );

      // Lägg till startAfter för paginering (ej första sidan)
      if (pagination.currentPage > 1) {
        const lastDoc = getLastDocForPage(pagination.currentPage);
        if (lastDoc) {
          q = query(
            collection(db, 'users'),
            where('roll', '==', 'kund'),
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
          
          const customersList = actualDocs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            skapad: doc.data().skapad?.toDate?.() || new Date()
          }));

          // Sortera manuellt eftersom vi inte kan använda orderBy utan index
          customersList.sort((a, b) => b.skapad - a.skapad);

          setCustomers(customersList);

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
          console.error('Error processing customers:', err);
          setError('Fel vid bearbetning av kunddata');
          setLoading(false);
          updatePagination({ loading: false });
        }
      }, (err) => {
        console.error('Error fetching customers:', err);
        setError('Fel vid hämtning av kunder');
        setLoading(false);
        updatePagination({ loading: false });
      });

      return unsubscribe;

    } catch (err) {
      console.error('Error setting up customers query:', err);
      setError('Fel vid konfiguration av kundsökning');
      setLoading(false);
      updatePagination({ loading: false });
      return () => {};
    }
  };

  useEffect(() => {
    if (activeTab === 'kunder') {
      const unsubscribe = fetchCustomers();
      return () => {
        if (unsubscribe) {
          unsubscribe();
        }
      };
    }
  }, [activeTab, pagination.currentPage, pagination.pageSize]);

  useEffect(() => {
    // Hämta kontaktmeddelanden i realtid
    const unsubKontakt = onSnapshot(
      query(collection(db, 'kontaktmeddelanden'), orderBy('skapad', 'desc')),
      (snapshot) => {
        try {
          const kontaktList = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            skapad: doc.data().skapad?.toDate?.() || new Date()
          }));
          setKontaktmeddelanden(kontaktList);
        } catch (error) {
          console.error('Kontaktmeddelanden error:', error);
          toast.error('Fel vid hämtning av kontaktmeddelanden');
        }
      },
      (error) => {
        console.error('Kontaktmeddelanden snapshot error:', error);
        toast.error('Kunde inte hämta kontaktmeddelanden');
      }
    );

    return () => {
      unsubKontakt();
    };
  }, [toast]);

  // Kontaktmeddelandefunktioner
  const markeraKontaktLäst = async (id) => {
    updateProcessingState(id, true);
    
    try {
      await updateDoc(doc(db, 'kontaktmeddelanden', id), { 
        läst: true,
        status: 'läst',
        lästDatum: new Date(),
        lästAv: user.email
      });
      
      toast.success('Meddelande markerat som läst');
    } catch (error) {
      console.error('Fel vid markering som läst:', error);
      toast.error('Kunde inte markera som läst');
    } finally {
      updateProcessingState(id, false);
    }
  };

  const markeraKontaktBesvarad = async (id) => {
    updateProcessingState(id, true);
    
    try {
      await updateDoc(doc(db, 'kontaktmeddelanden', id), { 
        besvarad: true,
        status: 'besvarad',
        besvaradDatum: new Date(),
        besvaradAv: user.email
      });
      
      toast.success('Meddelande markerat som besvarat');
    } catch (error) {
      console.error('Fel vid markering som besvarad:', error);
      toast.error('Kunde inte markera som besvarat');
    } finally {
      updateProcessingState(id, false);
    }
  };

  const taBortKontaktmeddelande = async (id) => {
    if (window.confirm('Är du säker på att du vill ta bort detta meddelande?')) {
      updateProcessingState(id, true);
      
      try {
        await deleteDoc(doc(db, 'kontaktmeddelanden', id));
        toast.success('Meddelande borttaget');
      } catch (error) {
        console.error('Fel vid borttagning:', error);
        toast.error('Kunde inte ta bort meddelande');
      } finally {
        updateProcessingState(id, false);
      }
    }
  };

  const taBortKund = async (customerId) => {
    if (window.confirm('Är du säker på att du vill ta bort denna kund? Detta går inte att ångra.')) {
      updateProcessingState(customerId, true);
      
      try {
        await deleteDoc(doc(db, 'users', customerId));
        setCustomers(prev => prev.filter(c => c.id !== customerId));
        toast.success('Kund borttagen');
      } catch (error) {
        console.error('Fel vid borttagning av kund:', error);
        toast.error('Kunde inte ta bort kund');
      } finally {
        updateProcessingState(customerId, false);
      }
    }
  };

  // Tab navigation
  const tabs = [
    { key: 'kunder', label: 'Kunder', icon: Users, count: customers.length },
    { key: 'kontakt', label: 'Kontaktmeddelanden', icon: MessageCircle, count: kontaktmeddelanden.length }
  ];

  if (error && activeTab === 'kunder') {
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
    <div className="max-w-6xl mx-auto py-10">
      <div className="flex items-center gap-3 mb-6">
        <Users className="w-6 h-6 text-blue-600" />
        <h1 className="text-2xl font-bold">Alla Kunder</h1>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
                  activeTab === tab.key
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="w-5 h-5" />
                {tab.label}
                {tab.count > 0 && (
                  <span className="bg-gray-100 text-gray-600 py-1 px-2 rounded-full text-xs ml-1">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Kunder Tab */}
      {activeTab === 'kunder' && (
        <>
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
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p>Laddar kunder...</p>
              </div>
            ) : customers.length === 0 ? (
              <div className="text-center py-12">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">Inga kunder hittades på denna sida.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Kund
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Kontakt
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Registrerat
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Åtgärder
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {customers.map((customer) => (
                      <tr key={customer.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {customer.namn || customer.displayName || 'Ej angivet'}
                            </div>
                            <div className="text-sm text-gray-500">
                              ID: {customer.id}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{customer.email}</div>
                          <div className="text-sm text-gray-500">{customer.telefon || '-'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {customer.skapad ? customer.skapad.toLocaleDateString('sv-SE') : 'Okänt'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium flex items-center gap-1 w-fit">
                            <CheckCircle className="w-3 h-3" /> Aktiv
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <button
                            onClick={() => taBortKund(customer.id)}
                            disabled={processing.has(customer.id)}
                            className="text-red-600 hover:text-red-900 px-2 py-1 rounded border border-red-300 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                          >
                            {processing.has(customer.id) ? (
                              <Loader className="w-3 h-3 animate-spin" />
                            ) : (
                              <Trash2 className="w-3 h-3" />
                            )}
                            Ta bort
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pagination Controls - Bottom */}
          {!loading && customers.length > 0 && (
            <PaginationControls
              pagination={pagination}
              stats={stats}
              onNextPage={goToNextPage}
              onPrevPage={goToPrevPage}
              onPageSizeChange={changePageSize}
              className="mt-6"
            />
          )}
        </>
      )}

      {/* Kontaktmeddelanden Tab */}
      {activeTab === 'kontakt' && (
        <div className="bg-white rounded-xl shadow">
          {kontaktmeddelanden.length === 0 ? (
            <div className="text-center py-12">
              <MessageCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">Inga kontaktmeddelanden hittades.</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {kontaktmeddelanden.map((meddelande) => (
                <div key={meddelande.id} className={`p-6 ${meddelande.läst ? 'bg-gray-50' : 'bg-white'}`}>
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-lg font-medium text-gray-900">
                          {meddelande.namn || 'Okänd avsändare'}
                        </h3>
                        {!meddelande.läst && (
                          <span className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                            Nytt
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-600 mb-2">
                        <strong>E-post:</strong> {meddelande.email}
                      </p>
                      <p className="text-sm text-gray-600 mb-2">
                        <strong>Telefon:</strong> {meddelande.telefon || 'Ej angivet'}
                      </p>
                      <p className="text-gray-800 mb-3">{meddelande.meddelande}</p>
                      <p className="text-xs text-gray-500">
                        Skickat: {meddelande.skapad ? meddelande.skapad.toLocaleString('sv-SE') : 'Okänt'}
                      </p>
                      {meddelande.läst && (
                        <p className="text-xs text-gray-500">
                          Läst av: {meddelande.lästAv} den {meddelande.lästDatum?.toLocaleDateString?.('sv-SE') || 'okänt datum'}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2 ml-4">
                      {!meddelande.läst && (
                        <button
                          onClick={() => markeraKontaktLäst(meddelande.id)}
                          disabled={processing.has(meddelande.id)}
                          className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                        >
                          {processing.has(meddelande.id) ? (
                            <Loader className="w-3 h-3 animate-spin" />
                          ) : (
                            <CheckCircle className="w-3 h-3" />
                          )}
                          Markera som läst
                        </button>
                      )}
                      <button
                        onClick={() => taBortKontaktmeddelande(meddelande.id)}
                        disabled={processing.has(meddelande.id)}
                        className="px-3 py-1 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                      >
                        {processing.has(meddelande.id) ? (
                          <Loader className="w-3 h-3 animate-spin" />
                        ) : (
                          <Trash2 className="w-3 h-3" />
                        )}
                        Ta bort
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
} 