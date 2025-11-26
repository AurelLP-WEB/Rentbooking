import React, { useEffect, useState } from 'react';
import { collection, query, where, orderBy, limit, startAfter, onSnapshot, updateDoc, doc, serverTimestamp, addDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { usePagination, PaginationControls } from '../hooks/usePagination';
import { Shield, Building2, CheckCircle, XCircle, Clock } from 'lucide-react';

export default function AdminAllaForetag() {
  const [companies, setCompanies] = useState([]);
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
  } = usePagination(50); // 50 företag per sida

  useEffect(() => {
    const unsubscribe = fetchCompanies();
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [pagination.currentPage, pagination.pageSize]);

  const fetchCompanies = () => {
    setLoading(true);
    setError(null);
    updatePagination({ loading: true });

    try {
      // Bygg grundquery (använder endast where och limit för att undvika index-kravet)
      let q = query(
        collection(db, 'users'),
        where('roll', '==', 'foretag'),
        limit(pagination.pageSize + 1) // +1 för att kontrollera om det finns fler
      );

      // Lägg till startAfter för paginering (ej första sidan)
      if (pagination.currentPage > 1) {
        const lastDoc = getLastDocForPage(pagination.currentPage);
        if (lastDoc) {
          q = query(
            collection(db, 'users'),
            where('roll', '==', 'foretag'),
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
          
          const companiesList = actualDocs.map(doc => ({
            id: doc.id,
            ...doc.data(),
            skapad: doc.data().skapad?.toDate?.() || new Date()
          }));

          // Sortera manuellt eftersom vi inte kan använda orderBy utan index
          companiesList.sort((a, b) => b.skapad - a.skapad);

          setCompanies(companiesList);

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
          console.error('Error processing companies:', err);
          setError('Fel vid bearbetning av företagsdata');
          setLoading(false);
          updatePagination({ loading: false });
        }
      }, (err) => {
        console.error('Error fetching companies:', err);
        setError('Fel vid hämtning av företag');
        setLoading(false);
        updatePagination({ loading: false });
      });

      // Returnera unsubscribe-funktionen
      return unsubscribe;

    } catch (err) {
      console.error('Error setting up companies query:', err);
      setError('Fel vid konfiguration av företagssökning');
      setLoading(false);
      updatePagination({ loading: false });
      return () => {}; // Tom unsubscribe-funktion vid fel
    }
  };

  // Godkänn företag
  const approveCompany = async (companyId) => {
    await updateDoc(doc(db, 'users', companyId), {
      godkand: true,
      godkandDatum: serverTimestamp(),
      avslagen: false,
      status: 'approved',
      lastUpdated: serverTimestamp()
    });
    setCompanies(prev => prev.map(c => c.id === companyId ? { ...c, godkand: true, avslagen: false, status: 'approved' } : c));
  };

  // Avslå företag
  const rejectCompany = async (companyId) => {
    await updateDoc(doc(db, 'users', companyId), {
      godkand: false,
      avslagen: true,
      avslagDatum: serverTimestamp(),
      status: 'rejected',
      lastUpdated: serverTimestamp()
    });
    setCompanies(prev => prev.map(c => c.id === companyId ? { ...c, godkand: false, avslagen: true, status: 'rejected' } : c));
  };

  // Ångra godkännande av företag
  const revokeApproval = async (companyId) => {
    if (window.confirm('Är du säker på att du vill ångra godkännande för detta företag?')) {
      try {
        // Uppdatera företagsstatus
        await updateDoc(doc(db, 'users', companyId), {
          godkand: false,
          avslagen: false,
          godkandDatum: null,
          godkandAv: null,
          status: 'pending',
          lastUpdated: serverTimestamp()
        });

        // Skapa notifikation för företaget
        await addDoc(collection(db, 'notifications'), {
          userId: companyId,
          type: 'company_approval_revoked',
          title: 'Godkännande återkallat',
          message: 'Ditt företags godkännande har återkallats av administratören. Du kan inte längre erbjuda tjänster till kunder.',
          read: false,
          createdAt: serverTimestamp()
        });

        setCompanies(prev => prev.map(c => c.id === companyId ? { ...c, godkand: false, avslagen: false, status: 'pending' } : c));
        alert('Godkännande har återkallats och företaget har meddelats.');
      } catch (error) {
        console.error('Error revoking approval:', error);
        alert('Ett fel uppstod när godkännandet skulle återkallas.');
      }
    }
  };

  // Ångra avslag av företag
  const revokeRejection = async (companyId) => {
    if (window.confirm('Är du säker på att du vill ångra avslag för detta företag? Företaget kommer att få en ny chans att bli godkänt.')) {
      try {
        // Uppdatera företagsstatus
        await updateDoc(doc(db, 'users', companyId), {
          godkand: false,
          avslagen: false,
          avslagDatum: null,
          avslagAv: null,
          avslagAnledning: null,
          status: 'pending',
          lastUpdated: serverTimestamp()
        });

        // Skapa notifikation för företaget
        await addDoc(collection(db, 'notifications'), {
          userId: companyId,
          type: 'company_rejection_revoked',
          title: 'Avslag återkallat',
          message: 'Ditt företags avslag har återkallats av administratören. Du kan nu få en ny chans att bli godkänd.',
          read: false,
          createdAt: serverTimestamp()
        });

        setCompanies(prev => prev.map(c => c.id === companyId ? { ...c, godkand: false, avslagen: false, status: 'pending' } : c));
        alert('Avslag har återkallats och företaget har meddelats.');
      } catch (error) {
        console.error('Error revoking rejection:', error);
        alert('Ett fel uppstod när avslaget skulle återkallas.');
      }
    }
  };

  const getStatusBadge = (company) => {
    if (company.godkand) {
      return <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium flex items-center gap-1">
        <CheckCircle className="w-3 h-3" /> Godkänt
      </span>;
    } else if (company.avslagen) {
      return <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium flex items-center gap-1">
        <XCircle className="w-3 h-3" /> Avslaget
      </span>;
    } else {
      return <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-medium flex items-center gap-1">
        <Clock className="w-3 h-3" /> Väntar
      </span>;
    }
  };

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
    <div className="max-w-6xl mx-auto py-10">
      <div className="flex items-center gap-3 mb-6">
        <Shield className="w-6 h-6 text-blue-600" />
        <h1 className="text-2xl font-bold">Alla Företag</h1>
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
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p>Laddar företag...</p>
          </div>
        ) : companies.length === 0 ? (
          <div className="text-center py-12">
            <Building2 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">Inga företag hittades på denna sida.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Företag
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Kontakt
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Registrerat
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Åtgärder
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {companies.map((company) => (
                  <tr key={company.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {company.foretagsNamn || company.namn || 'Ej angivet'}
                        </div>
                        <div className="text-sm text-gray-500">
                          {company.beskrivning && company.beskrivning.length > 50 
                            ? `${company.beskrivning.substring(0, 50)}...` 
                            : company.beskrivning}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{company.email}</div>
                      <div className="text-sm text-gray-500">{company.telefon}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(company)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {company.skapad ? company.skapad.toLocaleDateString('sv-SE') : 'Okänt'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex gap-2">
                        {!company.godkand && !company.avslagen && (
                          <>
                            <button
                              onClick={() => approveCompany(company.id)}
                              className="text-green-600 hover:text-green-900 px-2 py-1 rounded border border-green-300 hover:bg-green-50"
                            >
                              Godkänn
                            </button>
                            <button
                              onClick={() => rejectCompany(company.id)}
                              className="text-red-600 hover:text-red-900 px-2 py-1 rounded border border-red-300 hover:bg-red-50"
                            >
                              Avslå
                            </button>
                          </>
                        )}
                        {company.godkand && (
                          <button
                            onClick={() => revokeApproval(company.id)}
                            className="text-orange-600 hover:text-orange-900 px-2 py-1 rounded border border-orange-300 hover:bg-orange-50"
                          >
                            Återkalla godkännande
                          </button>
                        )}
                        {company.avslagen && (
                          <button
                            onClick={() => revokeRejection(company.id)}
                            className="text-blue-600 hover:text-blue-900 px-2 py-1 rounded border border-blue-300 hover:bg-blue-50"
                          >
                            Återkalla avslag
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination Controls - Bottom */}
      {!loading && companies.length > 0 && (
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