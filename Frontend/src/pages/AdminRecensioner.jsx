import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, deleteDoc, doc, updateDoc, serverTimestamp,query,where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';


import { useToast } from '../context/ToastProvider';
import { 
  Star, 
  Edit, 
  Trash2, 
  Save, 
  X, 
  Eye, 
  EyeOff, 
  User, 
  Calendar,
  Building2,
  AlertTriangle
} from 'lucide-react';

export default function AdminRecensioner() {
  const { userProfile } = useAuth();
  const toast = useToast();
  const [recensioner, setRecensioner] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    betyg: 5,
    kommentar: '',
    status: 'published'
  });
  const [showDeleteModal, setShowDeleteModal] = useState(null);

  // useEffect(() => {
  //   if (userProfile?.roll !== 'admin') return;
    
  //   setLoading(true);
  //   const unsubscribe = onSnapshot(collection(db, 'recensioner'), (snapshot) => {
  //     const data = snapshot.docs.map(doc => ({
  //       id: doc.id,
  //       ...doc.data(),
  //       datum: doc.data().datum?.toDate?.() || new Date(doc.data().createdAt)
  //     }));
      
  //     // Sortera efter datum, nyast först
  //     data.sort((a, b) => b.datum - a.datum);
      
  //     setRecensioner(data);
  //     setLoading(false);
  //   }, (error) => {
  //     console.error('Fel vid hämtning av recensioner:', error);
  //     setLoading(false);
  //   });
    
  //   return () => unsubscribe();
  // }, [userProfile]);


  useEffect(() => {
  if (!userProfile) return;

  const q = query(
    collection(db, 'recensioner'),
    where('foretagsId', '==', userProfile.uid)   // 🔥 FILTRARE NECESARĂ!
  );

  setLoading(true);
  const unsubscribe = onSnapshot(q, (snapshot) => {
    const data = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
      datum: doc.data().datum?.toDate?.() || new Date(doc.data().createdAt),
    }));

    data.sort((a, b) => b.datum - a.datum);
    setRecensioner(data);
    setLoading(false);
  }, (error) => {
    console.error('Fel vid hämtning av recensioner:', error);
    setLoading(false);
  });

  return () => unsubscribe();
}, [userProfile]);
  const handleEdit = (recension) => {
    setEditingId(recension.id);
    setEditForm({
      betyg: recension.betyg,
      kommentar: recension.kommentar,
      status: recension.status || 'published'
    });
  };

  const handleSaveEdit = async () => {
    if (!editForm.kommentar.trim()) {
      toast.error('Kommentar får inte vara tom');
      return;
    }

    try {
      await updateDoc(doc(db, 'recensioner', editingId), {
        betyg: editForm.betyg,
        kommentar: editForm.kommentar.trim(),
        status: editForm.status,
        redigeradAv: 'Admin',
        redigeradDatum: serverTimestamp(),
        modererad: true
      });
      
      setEditingId(null);
      toast.success('Recension uppdaterad');
    } catch (error) {
      console.error('Fel vid uppdatering:', error);
      toast.error('Kunde inte uppdatera recension');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDoc(doc(db, 'recensioner', id));
      setShowDeleteModal(null);
      toast.success('Recension borttagen');
    } catch (error) {
      console.error('Fel vid borttagning:', error);
      toast.error('Kunde inte ta bort recension');
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'published' ? 'hidden' : 'published';
    
    try {
      await updateDoc(doc(db, 'recensioner', id), {
        status: newStatus,
        modereradAv: 'Admin',
        modereradDatum: serverTimestamp()
      });
      
      toast.success(`Recension ${newStatus === 'published' ? 'publicerad' : 'dold'}`);
    } catch (error) {
      console.error('Fel vid statusändring:', error);
      toast.error('Kunde inte ändra status');
    }
  };

  const formatDate = (date) => {
    if (!date) return '';
    return new Intl.DateTimeFormat('sv-SE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  const renderStars = (rating, editable = false, onChange = null) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={editable ? () => onChange(star) : undefined}
            className={`${editable ? 'cursor-pointer hover:scale-110' : 'cursor-default'} transition-transform`}
            disabled={!editable}
          >
            <Star
              className={`w-4 h-4 ${
                star <= rating ? 'text-yellow-400 fill-current' : 'text-gray-300'
              }`}
            />
          </button>
        ))}
        <span className="ml-1 text-sm text-gray-600">({rating}/5)</span>
      </div>
    );
  };

  if (userProfile?.roll !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Otillåten åtkomst</h2>
          <p className="text-gray-600">Du har inte behörighet att komma åt denna sida.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Laddar recensioner...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto p-6">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Hantera recensioner</h1>
          <p className="text-gray-600">Redigera, moderera och ta bort recensioner</p>
          <div className="mt-4 bg-white rounded-lg p-4 border border-gray-200">
            <div className="flex items-center gap-8 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span>Totalt: {recensioner.length} recensioner</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span>Publicerade: {recensioner.filter(r => r.status === 'published').length}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span>Dolda: {recensioner.filter(r => r.status === 'hidden').length}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Recensioner */}
        {recensioner.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
            <Star className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Inga recensioner att hantera
            </h3>
            <p className="text-gray-600">
              Recensioner kommer att visas här när kunder börjar lämna dem.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {recensioner.map((recension) => (
              <div 
                key={recension.id} 
                className={`bg-white rounded-xl shadow-sm border p-6 ${
                  recension.status === 'hidden' ? 'border-red-200 bg-red-50' : 'border-gray-100'
                }`}
              >
                {editingId === recension.id ? (
                  // Redigeringsläge
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold text-gray-900">Redigera recension</h3>
                      <button
                        onClick={() => setEditingId(null)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Betyg */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Betyg
                      </label>
                      {renderStars(editForm.betyg, true, (rating) => 
                        setEditForm(prev => ({ ...prev, betyg: rating }))
                      )}
                    </div>

                    {/* Kommentar */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Kommentar
                      </label>
                      <textarea
                        value={editForm.kommentar}
                        onChange={(e) => setEditForm(prev => ({ ...prev, kommentar: e.target.value }))}
                        rows={4}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    {/* Status */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Status
                      </label>
                      <select
                        value={editForm.status}
                        onChange={(e) => setEditForm(prev => ({ ...prev, status: e.target.value }))}
                        className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="published">Publicerad</option>
                        <option value="hidden">Dold</option>
                      </select>
                    </div>

                    {/* Knappar */}
                    <div className="flex gap-3">
                      <button
                        onClick={() => setEditingId(null)}
                        className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                      >
                        Avbryt
                      </button>
                      <button
                        onClick={handleSaveEdit}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
                      >
                        <Save className="w-4 h-4" />
                        Spara ändringar
                      </button>
                    </div>
                  </div>
                ) : (
                  // Visningsläge
                  <div>
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                          <User className="w-5 h-5 text-gray-600" />
                        </div>
                        <div>
                          <h4 className="font-medium text-gray-900">{recension.kundNamn}</h4>
                          <div className="flex items-center gap-2 text-sm text-gray-500">
                            <Calendar className="w-4 h-4" />
                            {formatDate(recension.datum)}
                          </div>
                          <div className="flex items-center gap-2 text-sm text-gray-600 mt-1">
                            <Building2 className="w-4 h-4" />
                            {recension.foretagsNamn}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {renderStars(recension.betyg)}
                        {recension.status === 'hidden' && (
                          <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full">
                            Dold
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Tjänst */}
                    {recension.tjanst && (
                      <div className="mb-3">
                        <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 text-sm rounded-full">
                          {recension.tjanst}
                        </span>
                      </div>
                    )}

                    {/* Kommentar */}
                    <div className="bg-gray-50 rounded-lg p-4 mb-4">
                      <p className="text-gray-800">{recension.kommentar}</p>
                    </div>

                    {/* Företagets svar */}
                    {recension.foretagsSvar && (
                      <div className="bg-blue-50 border-l-4 border-blue-200 rounded-lg p-4 mb-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Building2 className="w-4 h-4 text-blue-600" />
                          <span className="text-sm font-medium text-blue-700">
                            Svar från {recension.svaratAv || 'företaget'}
                          </span>
                        </div>
                        <p className="text-gray-800">{recension.foretagsSvar}</p>
                      </div>
                    )}

                    {/* Admin-knappar */}
                    <div className="flex items-center gap-2 pt-4 border-t border-gray-100">
                      <button
                        onClick={() => handleEdit(recension)}
                        className="flex items-center gap-2 px-3 py-2 text-blue-600 hover:bg-blue-50 rounded-lg text-sm"
                      >
                        <Edit className="w-4 h-4" />
                        Redigera
                      </button>
                      
                      <button
                        onClick={() => toggleStatus(recension.id, recension.status)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
                          recension.status === 'published'
                            ? 'text-orange-600 hover:bg-orange-50'
                            : 'text-green-600 hover:bg-green-50'
                        }`}
                      >
                        {recension.status === 'published' ? (
                          <>
                            <EyeOff className="w-4 h-4" />
                            Dölj
                          </>
                        ) : (
                          <>
                            <Eye className="w-4 h-4" />
                            Publicera
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => setShowDeleteModal(recension.id)}
                        className="flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg text-sm"
                      >
                        <Trash2 className="w-4 h-4" />
                        Ta bort
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Bekräfta borttagning modal */}
        {showDeleteModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">
                    Bekräfta borttagning
                  </h3>
                </div>
                <p className="text-gray-600 mb-6">
                  Är du säker på att du vill ta bort denna recension? Åtgärden kan inte ångras.
                </p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowDeleteModal(null)}
                    className="flex-1 px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    Avbryt
                  </button>
                  <button
                    onClick={() => handleDelete(showDeleteModal)}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                  >
                    Ta bort
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
} 