import React, { useMemo, useState } from 'react';
import { 
  Calendar,
  DollarSign,
  Users,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Clock,
  Trash2,
  Loader
} from 'lucide-react';
import { useAuth } from '../../../AuthProvider';
import { useToast } from '../../../context/ToastProvider';
import { 
  adminCollections, 
  logAdminAction
} from '../../../utils/adminUtils';
import { 
  updateDoc,
  deleteDoc,
  doc
} from 'firebase/firestore';
import { db } from '../../../firebase';

// Förbättrad sökfunktion med fuzzy search
const fuzzySearch = (text, searchTerm) => {
  if (!searchTerm || typeof searchTerm !== 'string' || searchTerm.length < 2) return false;
  if (!text || typeof text !== 'string') return false;
  
  const searchLower = searchTerm.toLowerCase().trim();
  const textLower = text.toLowerCase();
  
  // Exakt matchning först
  if (textLower.includes(searchLower)) return true;
  
  // Fuzzy search för felstavningar
  const searchWords = searchLower.split(' ').filter(word => word.length >= 2);
  const textWords = textLower.split(' ');
  
  let matchCount = 0;
  for (const searchWord of searchWords) {
    for (const textWord of textWords) {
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

// Delete Confirmation Dialog
function DeleteConfirmDialog({ booking, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
        <div className="flex items-center mb-6">
          <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mr-4">
            <AlertCircle className="w-6 h-6 text-red-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-900">Bekräfta radering</h3>
        </div>
        
        <p className="text-gray-700 mb-6 leading-relaxed">
          Är du säker på att du vill radera bokningen för <strong>"{booking.foretagsNamn}"</strong>?
          <br />
          <span className="text-sm text-red-600 mt-2 block">
            ⚠️ Denna åtgärd kan inte ångras.
          </span>
        </p>
        
        <div className="flex space-x-4">
          <button
            onClick={onCancel}
            className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all duration-200"
          >
            Avbryt
          </button>
          <button
            onClick={() => onConfirm(booking.id)}
            className="flex-1 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-all duration-200 shadow-lg hover:shadow-xl"
          >
            Radera bokning
          </button>
        </div>
      </div>
    </div>
  );
}

// Bokningsfilter komponent
function BookingFilters({ 
  searchTerm, 
  setSearchTerm, 
  filterStatus, 
  setFilterStatus, 
  selectedDate, 
  setSelectedDate,
  sortBy,
  setSortBy,
  sortOrder,
  setSortOrder,
  onResetFilters,
  totalBookings 
}) {
  return (
    <div className="bg-white rounded-3xl shadow-lg p-6 mb-8 border border-gray-100">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
        
        {/* Search & Filters */}
        <div className="flex flex-col sm:flex-row gap-4 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Sök bokningar..."
              className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200"
            />
          </div>
          
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 bg-white"
          >
            <option value="">Alla status</option>
            <option value="Betald">Betald</option>
            <option value="Ej betald">Ej betald</option>
            <option value="Betala på plats">Betala på plats</option>
          </select>
          
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 bg-white"
          />
        </div>
        
        {/* Actions */}
        <div className="flex items-center space-x-4">
          <button
            onClick={onResetFilters}
            className="px-6 py-3 bg-gray-500 hover:bg-gray-600 text-white rounded-xl font-semibold transition-all duration-200 flex items-center"
          >
            <RefreshCw className="w-5 h-5 mr-2" />
            Återställ
          </button>
          
          {totalBookings > 0 && (
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [newSortBy, newSortOrder] = e.target.value.split('-');
                setSortBy(newSortBy);
                setSortOrder(newSortOrder);
              }}
              className="px-4 py-2 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 bg-white"
            >
              <option value="datum-desc">Senaste datum</option>
              <option value="datum-asc">Äldsta datum</option>
              <option value="pris-desc">Högsta pris</option>
              <option value="pris-asc">Lägsta pris</option>
              <option value="foretagsNamn-asc">Företag A-Ö</option>
              <option value="foretagsNamn-desc">Företag Ö-A</option>
            </select>
          )}
        </div>
      </div>
    </div>
  );
}

// Huvud BookingsManagement komponent
function BookingsManagement({ bokningar, processing, updateProcessingState }) {
  const { user } = useAuth();
  const toast = useToast();
  
  // UI state
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [sortBy, setSortBy] = useState('datum');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [selectedBokningar, setSelectedBokningar] = useState(new Set());

  // Filtered bokningar
  const filteredBokningar = useMemo(() => {
    return bokningar
      .filter(bokning => {
        if (!searchTerm || searchTerm.length < 2) return true;
        const searchFields = [
          bokning.foretagsNamn || '',
          bokning.kundNamn || '',
          bokning.tjanst || '',
          bokning.kundEmail || ''
        ];
        return searchFields.some(field => fuzzySearch(field, searchTerm));
      })
      .filter(bokning => {
        if (!filterStatus) return true;
        return bokning.betalningsstatus === filterStatus;
      })
      .filter(bokning => {
        if (!selectedDate) return true;
        return bokning.datum === selectedDate;
      })
      .sort((a, b) => {
        const multiplier = sortOrder === 'desc' ? -1 : 1;
        switch (sortBy) {
          case 'datum':
            return multiplier * (new Date(a.datum || 0).getTime() - new Date(b.datum || 0).getTime());
          case 'pris':
            return multiplier * ((a.pris || 0) - (b.pris || 0));
          case 'foretagsNamn':
            return multiplier * (a.foretagsNamn || '').localeCompare(b.foretagsNamn || '', 'sv-SE');
          default:
            return 0;
        }
      });
  }, [bokningar, searchTerm, filterStatus, selectedDate, sortBy, sortOrder]);

  // Actions
  const markeraBetald = async (id) => {
    updateProcessingState(id, true);
    
    try {
      await updateDoc(doc(db, adminCollections.BOOKINGS, id), { 
        betalningsstatus: 'Betald',
        betaladDatum: new Date(),
        uppdateradAv: user.email
      });
      
      await logAdminAction('booking_marked_paid', {
        bookingId: id,
        userId: user?.uid,
        userEmail: user?.email,
        action: 'markera_betald',
        timestamp: new Date().toISOString()
      });
      
      toast.success('Bokning markerad som betald');
    } catch (error) {
      console.error('Fel vid markering:', error);
      toast.error('Kunde inte markera som betald');
    } finally {
      updateProcessingState(id, false);
    }
  };

  const markeraHanterad = async (id) => {
    updateProcessingState(id, true);
    
    try {
      await updateDoc(doc(db, adminCollections.BOOKINGS, id), { 
        hanterad: true,
        hanteradDatum: new Date(),
        hanteradAv: user.email
      });
      
      await logAdminAction('booking_marked_handled', {
        bookingId: id,
        userId: user?.uid,
        userEmail: user?.email,
        action: 'markera_hanterad',
        timestamp: new Date().toISOString()
      });
      
      toast.success('Bokning markerad som hanterad');
    } catch (error) {
      console.error('Fel vid hantering:', error);
      toast.error('Kunde inte markera som hanterad');
    } finally {
      updateProcessingState(id, false);
    }
  };

  const taBortBokning = async (id) => {
    updateProcessingState(id, true);
    
    try {
      await deleteDoc(doc(db, adminCollections.BOOKINGS, id));
      
      await logAdminAction('booking_deleted', {
        bookingId: id,
        userId: user?.uid,
        userEmail: user?.email,
        action: 'ta_bort_bokning',
        timestamp: new Date().toISOString()
      });
      
      toast.success('Bokning borttagen');
      setShowDeleteConfirm(null);
    } catch (error) {
      console.error('Fel vid borttagning:', error);
      toast.error('Kunde inte ta bort bokning');
    } finally {
      updateProcessingState(id, false);
    }
  };

  // Bulk operations
  const handleBulkDelete = async () => {
    if (selectedBokningar.size === 0) {
      toast.warning('Välj minst en bokning först');
      return;
    }

    const selectedIds = Array.from(selectedBokningar);
    
    try {
      await Promise.all(
        selectedIds.map(id => deleteDoc(doc(db, adminCollections.BOOKINGS, id)))
      );

      await logAdminAction('bulk_bookings_deleted', {
        bookingIds: selectedIds,
        userId: user?.uid,
        userEmail: user?.email,
        action: 'bulk_delete',
        count: selectedIds.length,
        timestamp: new Date().toISOString()
      });

      toast.success(`${selectedIds.length} bokningar har raderats`);
      setSelectedBokningar(new Set());
    } catch (error) {
      console.error('Bulk delete error:', error);
      toast.error('Kunde inte radera alla valda bokningar');
    }
  };

  const resetFilters = () => {
    setSearchTerm('');
    setFilterStatus('');
    setSelectedDate('');
  };

  const toggleBookingSelection = (bookingId, isSelected) => {
    setSelectedBokningar(prev => {
      const newSet = new Set(prev);
      if (isSelected) {
        newSet.add(bookingId);
      } else {
        newSet.delete(bookingId);
      }
      return newSet;
    });
  };

  return (
    <>
      {/* Filters */}
      <BookingFilters
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        filterStatus={filterStatus}
        setFilterStatus={setFilterStatus}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        sortBy={sortBy}
        setSortBy={setSortBy}
        sortOrder={sortOrder}
        setSortOrder={setSortOrder}
        onResetFilters={resetFilters}
        totalBookings={filteredBokningar.length}
      />

      {/* Bulk Actions */}
      {selectedBokningar.size > 0 && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
          <div className="flex items-center justify-between">
            <span className="text-blue-700 font-medium">
              {selectedBokningar.size} bokningar valda
            </span>
            <button
              onClick={handleBulkDelete}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-semibold transition-colors flex items-center"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Radera valda
            </button>
          </div>
        </div>
      )}

      {/* Bokningar Section */}
      <div className="bg-white rounded-3xl shadow-xl p-8 border border-gray-100 mb-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900 flex items-center">
            <Calendar className="w-7 h-7 mr-3 text-blue-600" />
            Bokningar ({filteredBokningar.length})
          </h2>
        </div>
          
        {filteredBokningar.length === 0 ? (
          <div className="text-center py-16">
            {bokningar.length === 0 ? (
              <>
                <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Calendar className="w-10 h-10 text-blue-600" />
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-4">
                  Inga bokningar än
                </h3>
                <p className="text-gray-600 max-w-md mx-auto leading-relaxed">
                  När kunder börjar boka tjänster kommer de att visas här.
                </p>
              </>
            ) : (
              <>
                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Search className="w-10 h-10 text-gray-400" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">
                  Inga matchande bokningar
                </h3>
                <p className="text-gray-600 mb-4">
                  Inga bokningar matchar dina filterkriterier
                </p>
                <button
                  onClick={resetFilters}
                  className="text-blue-600 hover:text-blue-700 font-medium"
                >
                  Rensa filter
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredBokningar.map(bokning => (
              <div
                key={bokning.id}
                className={`border-2 rounded-2xl p-6 transition-all duration-200 ${
                  selectedBokningar.has(bokning.id)
                    ? 'border-blue-300 bg-blue-50 shadow-lg'
                    : 'border-gray-200 hover:border-blue-300 hover:shadow-lg'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-4 flex-1">
                    <input
                      type="checkbox"
                      checked={selectedBokningar.has(bokning.id)}
                      onChange={(e) => toggleBookingSelection(bokning.id, e.target.checked)}
                      className="w-4 h-4 text-blue-600 border-2 border-gray-300 rounded focus:ring-blue-500 focus:ring-2 mt-1"
                    />
                    
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-3">
                        <h4 className="text-xl font-bold text-gray-900">
                          {bokning.foretagsNamn}
                        </h4>
                        <span className="text-gray-400">•</span>
                        <span className="text-blue-600 font-semibold">
                          {bokning.tjanst}
                        </span>
                        
                        {/* Status Badge */}
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          bokning.betalningsstatus === 'Betald' 
                            ? 'bg-green-100 text-green-800' 
                            : bokning.betalningsstatus === 'Ej betald'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {bokning.betalningsstatus}
                        </span>
                        
                        {bokning.hanterad && (
                          <span className="px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            Hanterad
                          </span>
                        )}
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                        <div className="space-y-2">
                          <p className="flex items-center">
                            <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                            <strong>Datum:</strong> 
                            <span className="ml-1">{bokning.datum} kl {bokning.tid}</span>
                          </p>
                          <p className="flex items-center">
                            <Users className="w-4 h-4 mr-2 text-gray-400" />
                            <strong>Kund:</strong> 
                            <span className="ml-1">{bokning.kundNamn}</span>
                          </p>
                        </div>
                        <div className="space-y-2">
                          <p className="flex items-center">
                            <DollarSign className="w-4 h-4 mr-2 text-gray-400" />
                            <strong>Pris:</strong> 
                            <span className="ml-1 font-semibold text-gray-900">
                              {Number(bokning.pris || 0).toLocaleString()} kr
                            </span>
                          </p>
                          <p className="flex items-center">
                            <span className="w-4 h-4 mr-2 text-gray-400">@</span>
                            <span className="ml-1">{bokning.kundEmail}</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex flex-col gap-2 ml-6">
                    {bokning.betalningsstatus !== 'Betald' && (
                      <button
                        onClick={() => markeraBetald(bokning.id)}
                        disabled={processing.has(bokning.id)}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-all duration-200 flex items-center text-sm shadow-lg hover:shadow-xl"
                      >
                        {processing.has(bokning.id) ? (
                          <>
                            <Loader className="w-4 h-4 mr-2 animate-spin" />
                            Uppdaterar...
                          </>
                        ) : (
                          <>
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Markera betald
                          </>
                        )}
                      </button>
                    )}
                    
                    {!bokning.hanterad && (
                      <button
                        onClick={() => markeraHanterad(bokning.id)}
                        disabled={processing.has(bokning.id)}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-all duration-200 flex items-center text-sm shadow-lg hover:shadow-xl"
                      >
                        {processing.has(bokning.id) ? (
                          <>
                            <Loader className="w-4 h-4 mr-2 animate-spin" />
                            Uppdaterar...
                          </>
                        ) : (
                          <>
                            <Clock className="w-4 h-4 mr-2" />
                            Markera hanterad
                          </>
                        )}
                      </button>
                    )}
                    
                    <button
                      onClick={() => setShowDeleteConfirm(bokning)}
                      disabled={processing.has(bokning.id)}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-all duration-200 flex items-center text-sm shadow-lg hover:shadow-xl"
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Radera
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <DeleteConfirmDialog
          booking={showDeleteConfirm}
          onConfirm={taBortBokning}
          onCancel={() => setShowDeleteConfirm(null)}
        />
      )}
    </>
  );
}

export default BookingsManagement; 