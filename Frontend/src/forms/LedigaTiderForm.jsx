import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import CalendarPicker from '../components/CalendarPicker';
import { 
  Calendar, 
  Clock, 
  Plus, 
  Trash2, 
  AlertCircle, 
  CheckCircle,
  Edit3,
  Save,
  X,
  Settings
} from 'lucide-react';

export default function LedigaTiderForm() {
  const { user, userProfile, isCompany, isAdmin } = useAuth();
  const toast = useToast();
  
  // Huvudstatus för formuläret
  const [formState, setFormState] = useState({
    loading: true,
    saving: false,
    deleting: false,
    editingSlot: null,
    hasChanges: false
  });
  
  // Tidsdata
  const [timeSlotData, setTimeSlotData] = useState({
    foretagsNamn: null,
    ledigaTider: [],
    datum: null,
    startTid: '',
    slutTid: '',
    tjänst: '',
    maxBookningar: 1,
    pris: '',
    beskrivning: '',
    aktiv: true
  });
  
  // UI-specifik data
  const [uiState, setUIState] = useState({
    fieldErrors: {},
    selectedDate: null,
    showPastSlots: false,
    sortBy: 'date',
    filterBy: 'all'
  });

  // Fördefinierade tidsintervall
  const TIME_SLOTS = [
    '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
    '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
    '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
    '20:00'
  ];

  // Vanliga tjänster för snabbval
  const COMMON_SERVICES = [
    'Hemstädning',
    'Kontorsstädning',
    'Fönsterputs',
    'Djupstädning',
    'Flyttstädning'
  ];

  // Validering av tidsslot
  const validateTimeSlot = () => {
    const errors = {};
    
    if (!timeSlotData.datum) {
      errors.datum = 'Datum är obligatoriskt';
    } else {
      const selectedDate = new Date(timeSlotData.datum);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (selectedDate < today) {
        errors.datum = 'Datum kan inte vara i det förflutna';
      }
    }
    
    if (!timeSlotData.startTid) {
      errors.startTid = 'Starttid är obligatorisk';
    }
    
    if (!timeSlotData.slutTid) {
      errors.slutTid = 'Sluttid är obligatorisk';
    }
    
    if (timeSlotData.startTid && timeSlotData.slutTid) {
      if (timeSlotData.startTid >= timeSlotData.slutTid) {
        errors.slutTid = 'Sluttid måste vara efter starttid';
      }
    }
    
    if (!timeSlotData.tjänst.trim()) {
      errors.tjänst = 'Tjänst är obligatorisk';
    }
    
    if (timeSlotData.maxBookningar < 1 || timeSlotData.maxBookningar > 10) {
      errors.maxBookningar = 'Max bokningar måste vara mellan 1-10';
    }

    if (timeSlotData.pris && (parseFloat(timeSlotData.pris) < 0 || parseFloat(timeSlotData.pris) > 10000)) {
      errors.pris = 'Pris måste vara mellan 0-10000 kr';
    }

    setUIState(prev => ({ ...prev, fieldErrors: errors }));
    return Object.keys(errors).length === 0;
  };

  // Hantera fältändringar
  const handleFieldChange = (field, value) => {
    setTimeSlotData(prev => ({
      ...prev,
      [field]: value
    }));

    // Rensa fel för fältet
    if (uiState.fieldErrors[field]) {
      setUIState(prev => ({
        ...prev,
        fieldErrors: {
          ...prev.fieldErrors,
          [field]: null
        }
      }));
    }

    setFormState(prev => ({ ...prev, hasChanges: true }));
  };

  // Hämta företagsnamn baserat på inloggad användare
  useEffect(() => {
    if (!user?.email) {
      setFormState(prev => ({ ...prev, loading: false }));
      return;
    }

    const profileQuery = query(
      collection(db, 'foretagsProfil'),
      where('email', '==', user.email)
    );

    const unsubscribe = onSnapshot(
      profileQuery,
      (snapshot) => {
        if (!snapshot.empty) {
          const profileData = snapshot.docs[0].data();
          setTimeSlotData(prev => ({ 
            ...prev, 
            foretagsNamn: profileData.foretagsNamn 
          }));
        }
        setFormState(prev => ({ ...prev, loading: false }));
      },
      (error) => {
        console.error('Fel vid hämtning av företagsprofil:', error);
        toast.error('Kunde inte ladda företagsprofil');
        setFormState(prev => ({ ...prev, loading: false }));
      }
    );

    return () => unsubscribe();
  }, [user?.email, toast]);

  // Hämta lediga tider för företaget
  useEffect(() => {
    if (!timeSlotData.foretagsNamn) return;
    
    setFormState(prev => ({ ...prev, loading: true }));
    
    const timeSlotsQuery = query(
      collection(db, 'ledigaTider'),
      where('foretagsNamn', '==', timeSlotData.foretagsNamn)
    );
    
    const unsubscribe = onSnapshot(
      timeSlotsQuery,
      (snapshot) => {
        const tider = snapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data(),
          skapadDatum: doc.data().skapadDatum || new Date().toISOString()
        }));
        
        setTimeSlotData(prev => ({ ...prev, ledigaTider: tider }));
        setFormState(prev => ({ ...prev, loading: false }));
      },
      (error) => {
        console.error('Fel vid hämtning av lediga tider:', error);
        toast.error('Kunde inte ladda lediga tider');
        setFormState(prev => ({ ...prev, loading: false }));
      }
    );
    
    return () => unsubscribe();
  }, [timeSlotData.foretagsNamn, toast]);

  // Behörighetskontroll med bättre UX
  if (!isCompany && !isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="bg-white rounded-3xl shadow-2xl p-10 text-center max-w-md">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Åtkomst nekad</h2>
          <p className="text-gray-600 mb-6">
            Endast företag kan hantera lediga tider. Kontakta administratören för att få tillgång.
          </p>
          <button
            onClick={() => window.history.back()}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl transition-colors"
          >
            Gå tillbaka
          </button>
        </div>
      </div>
    );
  }

  // Lägg till eller uppdatera tidsslot
  const saveTimeSlot = async () => {
    if (!validateTimeSlot()) {
      toast.error('Kontrollera att alla fält är korrekt ifyllda');
      return;
    }

    setFormState(prev => ({ ...prev, saving: true }));

    try {
      const timeSlotToSave = {
        foretagsNamn: timeSlotData.foretagsNamn,
        datum: timeSlotData.datum.toISOString().split('T')[0],
        startTid: timeSlotData.startTid,
        slutTid: timeSlotData.slutTid,
        tjänst: timeSlotData.tjänst.trim(),
        maxBookningar: parseInt(timeSlotData.maxBookningar),
        aktuellaBookningar: 0,
        pris: timeSlotData.pris ? parseFloat(timeSlotData.pris) : null,
        beskrivning: timeSlotData.beskrivning.trim(),
        aktiv: timeSlotData.aktiv,
        senastUppdaterad: new Date().toISOString(),
        uppdateradAv: user?.uid
      };

      if (formState.editingSlot) {
        // Uppdatera befintlig tidsslot
        const slotRef = doc(db, 'ledigaTider', formState.editingSlot);
        await updateDoc(slotRef, timeSlotToSave);
        toast.success('Tidsslot uppdaterad framgångsrikt');
        setFormState(prev => ({ ...prev, editingSlot: null }));
      } else {
        // Skapa ny tidsslot
        await addDoc(collection(db, 'ledigaTider'), {
          ...timeSlotToSave,
          skapadDatum: new Date().toISOString(),
          skapadAv: user?.uid
        });
        toast.success('Ny tidsslot skapad framgångsrikt');
      }

      // Rensa formulär
      resetForm();

    } catch (error) {
      console.error('Fel vid sparning av tidsslot:', error);
      toast.error('Kunde inte spara tidssloten. Försök igen.');
    } finally {
      setFormState(prev => ({ ...prev, saving: false }));
    }
  };

  // Rensa formulär
  const resetForm = () => {
    setTimeSlotData(prev => ({
      ...prev,
      datum: null,
      startTid: '',
      slutTid: '',
      tjänst: '',
      maxBookningar: 1,
      pris: '',
      beskrivning: '',
      aktiv: true
    }));
    
    setFormState(prev => ({ 
      ...prev, 
      hasChanges: false,
      editingSlot: null 
    }));
    
    setUIState(prev => ({ ...prev, fieldErrors: {} }));
  };

  // Redigera befintlig tidsslot
  const editTimeSlot = (slot) => {
    setTimeSlotData(prev => ({
      ...prev,
      datum: new Date(slot.datum),
      startTid: slot.startTid,
      slutTid: slot.slutTid,
      tjänst: slot.tjänst,
      maxBookningar: slot.maxBookningar || 1,
      pris: slot.pris?.toString() || '',
      beskrivning: slot.beskrivning || '',
      aktiv: slot.aktiv !== false
    }));
    
    setFormState(prev => ({ 
      ...prev, 
      editingSlot: slot.id,
      hasChanges: true 
    }));
    
    // Scrolla till formuläret
    document.querySelector('#timeslot-form')?.scrollIntoView({ 
      behavior: 'smooth' 
    });
  };

  // Ta bort tidsslot med bekräftelse
  const removeTimeSlot = async (slotId, slotInfo) => {
    const isConfirmed = window.confirm(
      `Är du säker på att du vill ta bort tidsloten?\n\n${slotInfo.datum} ${slotInfo.startTid}-${slotInfo.slutTid}\n${slotInfo.tjänst}\n\nDenna åtgärd kan inte ångras.`
    );
    
    if (!isConfirmed) return;

    setFormState(prev => ({ ...prev, deleting: slotId }));

    try {
      await deleteDoc(doc(db, 'ledigaTider', slotId));
      toast.success('Tidsslot borttagen framgångsrikt');
      
      // Om vi redigerade den borttagna sloten, rensa formuläret
      if (formState.editingSlot === slotId) {
        resetForm();
      }
    } catch (error) {
      console.error('Fel vid borttagning:', error);
      toast.error('Kunde inte ta bort tidssloten');
    } finally {
      setFormState(prev => ({ ...prev, deleting: false }));
    }
  };

  // Sortera och filtrera tidsslots
  const getFilteredAndSortedTimeSlots = () => {
    let filtered = timeSlotData.ledigaTider;

    // Filtrera bort gamla datum om inte visas
    if (!uiState.showPastSlots) {
      const today = new Date().toISOString().split('T')[0];
      filtered = filtered.filter(slot => slot.datum >= today);
    }

    // Filtrera efter status
    if (uiState.filterBy === 'aktiva') {
      filtered = filtered.filter(slot => slot.aktiv !== false);
    } else if (uiState.filterBy === 'inaktiva') {
      filtered = filtered.filter(slot => slot.aktiv === false);
    }

    // Sortera
    filtered.sort((a, b) => {
      switch (uiState.sortBy) {
        case 'date':
          return `${a.datum} ${a.startTid}`.localeCompare(`${b.datum} ${b.startTid}`);
        case 'service':
          return a.tjänst.localeCompare(b.tjänst);
        case 'created':
        default:
          return new Date(b.skapadDatum) - new Date(a.skapadDatum);
      }
    });

    return filtered;
  };

  // Laddningsvy
  if (formState.loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-6"></div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Laddar lediga tider...</h3>
          <p className="text-gray-600">Hämtar data från databasen</p>
        </div>
      </div>
    );
  }

  const filteredTimeSlots = getFilteredAndSortedTimeSlots();

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-8">
      <div className="container mx-auto px-4 max-w-6xl">
        
        {/* Huvudrubrik */}
        <header className="bg-white rounded-3xl shadow-xl p-8 mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center">
                <Calendar className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">
                  Hantera lediga tider
                </h1>
                <p className="text-gray-600 mt-1 text-lg">{timeSlotData.foretagsNamn}</p>
                <div className="flex items-center mt-2 space-x-4 text-sm text-gray-500">
                  <span className="flex items-center">
                    <Calendar className="w-4 h-4 mr-1" />
                    {timeSlotData.ledigaTider.length} tidsslots
                  </span>
                  <span className="flex items-center">
                    <CheckCircle className="w-4 h-4 mr-1" />
                    {timeSlotData.ledigaTider.filter(s => s.aktiv !== false).length} aktiva
                  </span>
                </div>
              </div>
            </div>
            
            <div className="text-right">
              <div className="text-2xl font-bold text-blue-600">
                {filteredTimeSlots.filter(s => new Date(s.datum) >= new Date()).length}
              </div>
              <div className="text-sm text-gray-500">Kommande tider</div>
            </div>
          </div>
        </header>

        <div className="grid lg:grid-cols-3 gap-8">
          
          {/* Formulär för att lägga till/redigera tidsslot */}
          <div className="lg:col-span-1">
            <div id="timeslot-form" className="bg-white rounded-3xl shadow-lg p-8 sticky top-8">
              <h2 className="text-xl font-semibold mb-6 flex items-center">
                {formState.editingSlot ? (
                  <>
                    <Edit3 className="w-5 h-5 mr-2 text-green-600" />
                    Redigera tidsslot
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5 mr-2 text-blue-600" />
                    Lägg till ny tidsslot
                  </>
                )}
              </h2>
              
              <div className="space-y-6">
                
                {/* Datum */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    <Calendar className="inline w-4 h-4 mr-2" />
                    Datum *
                  </label>
                  <CalendarPicker 
                    date={timeSlotData.datum} 
                    onChange={(date) => handleFieldChange('datum', date)}
                    className={`w-full p-4 border-2 rounded-xl transition-colors ${
                      uiState.fieldErrors.datum 
                        ? 'border-red-400 bg-red-50' 
                        : 'border-gray-200 focus:border-blue-400'
                    } focus:ring-4 focus:ring-blue-100`}
                  />
                  {uiState.fieldErrors.datum && (
                    <p className="text-red-600 text-sm mt-2 flex items-center">
                      <AlertCircle className="w-4 h-4 mr-1" />
                      {uiState.fieldErrors.datum}
                    </p>
                  )}
                </div>

                {/* Tider */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      <Clock className="inline w-4 h-4 mr-2" />
                      Starttid *
                    </label>
                    <select
                      value={timeSlotData.startTid}
                      onChange={(e) => handleFieldChange('startTid', e.target.value)}
                      className={`w-full p-4 border-2 rounded-xl transition-colors ${
                        uiState.fieldErrors.startTid 
                          ? 'border-red-400 bg-red-50' 
                          : 'border-gray-200 focus:border-blue-400'
                      } focus:ring-4 focus:ring-blue-100`}
                    >
                      <option value="">Välj starttid...</option>
                      {TIME_SLOTS.map(time => (
                        <option key={time} value={time}>{time}</option>
                      ))}
                    </select>
                    {uiState.fieldErrors.startTid && (
                      <p className="text-red-600 text-sm mt-2 flex items-center">
                        <AlertCircle className="w-4 h-4 mr-1" />
                        {uiState.fieldErrors.startTid}
                      </p>
                    )}
                  </div>
                  
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      Sluttid *
                    </label>
                    <select
                      value={timeSlotData.slutTid}
                      onChange={(e) => handleFieldChange('slutTid', e.target.value)}
                      className={`w-full p-4 border-2 rounded-xl transition-colors ${
                        uiState.fieldErrors.slutTid 
                          ? 'border-red-400 bg-red-50' 
                          : 'border-gray-200 focus:border-blue-400'
                      } focus:ring-4 focus:ring-blue-100`}
                    >
                      <option value="">Välj sluttid...</option>
                      {TIME_SLOTS.map(time => (
                        <option key={time} value={time}>{time}</option>
                      ))}
                    </select>
                    {uiState.fieldErrors.slutTid && (
                      <p className="text-red-600 text-sm mt-2 flex items-center">
                        <AlertCircle className="w-4 h-4 mr-1" />
                        {uiState.fieldErrors.slutTid}
                      </p>
                    )}
                  </div>
                </div>

                {/* Tjänst */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    <Settings className="inline w-4 h-4 mr-2" />
                    Tjänst *
                  </label>
                  <select
                    value={timeSlotData.tjänst}
                    onChange={(e) => handleFieldChange('tjänst', e.target.value)}
                    className={`w-full p-4 border-2 rounded-xl transition-colors ${
                      uiState.fieldErrors.tjänst 
                        ? 'border-red-400 bg-red-50' 
                        : 'border-gray-200 focus:border-blue-400'
                    } focus:ring-4 focus:ring-blue-100`}
                  >
                    <option value="">Välj tjänst...</option>
                    {COMMON_SERVICES.map(service => (
                      <option key={service} value={service}>{service}</option>
                    ))}
                  </select>
                  {uiState.fieldErrors.tjänst && (
                    <p className="text-red-600 text-sm mt-2 flex items-center">
                      <AlertCircle className="w-4 h-4 mr-1" />
                      {uiState.fieldErrors.tjänst}
                    </p>
                  )}
                </div>

                {/* Max bokningar och pris */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      Max bokningar
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={timeSlotData.maxBookningar}
                      onChange={(e) => handleFieldChange('maxBookningar', e.target.value)}
                      className="w-full p-4 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-colors"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      Pris (kr)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="10000"
                      step="50"
                      value={timeSlotData.pris}
                      onChange={(e) => handleFieldChange('pris', e.target.value)}
                      className="w-full p-4 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-colors"
                      placeholder="Valfritt"
                    />
                  </div>
                </div>

                {/* Beskrivning */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Beskrivning (valfritt)
                  </label>
                  <textarea
                    value={timeSlotData.beskrivning}
                    onChange={(e) => handleFieldChange('beskrivning', e.target.value)}
                    className="w-full p-4 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-colors"
                    rows={3}
                    placeholder="Extra information om tidsloten..."
                    maxLength={300}
                  />
                  <p className="text-sm text-gray-500 mt-2">
                    {timeSlotData.beskrivning.length}/300 tecken
                  </p>
                </div>

                {/* Aktiv checkbox */}
                <div>
                  <label className="flex items-center space-x-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={timeSlotData.aktiv}
                      onChange={(e) => handleFieldChange('aktiv', e.target.checked)}
                      className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <span className="flex items-center text-sm font-medium text-gray-700">
                      <CheckCircle className="w-4 h-4 mr-2 text-blue-600" />
                      Aktiv tidsslot
                    </span>
                  </label>
                </div>
              </div>

              {/* Knappar */}
              <div className="flex space-x-3 mt-8">
                <button
                  onClick={saveTimeSlot}
                  disabled={formState.saving || !formState.hasChanges}
                  className="flex-1 px-6 py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all duration-200 flex items-center justify-center shadow-lg hover:shadow-xl"
                >
                  {formState.saving ? (
                    <>
                      <div className="animate-spin w-5 h-5 border-2 border-white border-t-transparent rounded-full mr-3"></div>
                      Sparar...
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5 mr-3" />
                      {formState.editingSlot ? 'Uppdatera' : 'Lägg till'}
                    </>
                  )}
                </button>
                
                {formState.editingSlot && (
                  <button
                    onClick={resetForm}
                    className="px-6 py-4 bg-gray-500 hover:bg-gray-600 text-white font-semibold rounded-xl transition-colors"
                  >
                    Avbryt
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Lista över lediga tider */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Filter och sortering */}
            <div className="bg-white rounded-2xl shadow-lg p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center space-x-4">
                  <select
                    value={uiState.sortBy}
                    onChange={(e) => setUIState(prev => ({ ...prev, sortBy: e.target.value }))}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="date">Datum & tid</option>
                    <option value="service">Tjänst</option>
                    <option value="created">Senast skapad</option>
                  </select>
                  
                  <select
                    value={uiState.filterBy}
                    onChange={(e) => setUIState(prev => ({ ...prev, filterBy: e.target.value }))}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="all">Alla tidsslots</option>
                    <option value="aktiva">Endast aktiva</option>
                    <option value="inaktiva">Endast inaktiva</option>
                  </select>
                </div>
                
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={uiState.showPastSlots}
                    onChange={(e) => setUIState(prev => ({ ...prev, showPastSlots: e.target.checked }))}
                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                  />
                  <span className="text-sm text-gray-700">Visa gamla tider</span>
                </label>
              </div>
            </div>

            {/* Tidsslot-lista */}
            <div className="bg-white rounded-2xl shadow-lg p-8">
              <h2 className="text-xl font-semibold mb-6 flex items-center">
                <Calendar className="w-5 h-5 mr-2 text-blue-600" />
                Lediga tider ({filteredTimeSlots.length})
              </h2>
              
              {filteredTimeSlots.length === 0 ? (
                <div className="text-center py-16">
                  <Calendar className="w-20 h-20 text-gray-300 mx-auto mb-6" />
                  <h3 className="text-xl font-medium text-gray-500 mb-3">
                    {timeSlotData.ledigaTider.length === 0 
                      ? 'Inga lediga tider registrerade'
                      : 'Inga tider matchar filtret'
                    }
                  </h3>
                  <p className="text-gray-400 mb-6">
                    {timeSlotData.ledigaTider.length === 0 
                      ? 'Lägg till din första lediga tid för att komma igång'
                      : 'Prova att ändra filter- eller sökkriterier'
                    }
                  </p>
                  {timeSlotData.ledigaTider.length === 0 && (
                    <button
                      onClick={() => document.querySelector('#timeslot-form')?.scrollIntoView({ behavior: 'smooth' })}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl transition-colors flex items-center mx-auto"
                    >
                      <Plus className="w-5 h-5 mr-2" />
                      Lägg till första tiden
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredTimeSlots.map(slot => {
                    const isOld = new Date(slot.datum) < new Date();
                    return (
                      <div 
                        key={slot.id} 
                        className={`border-2 rounded-2xl p-6 transition-all duration-200 ${
                          slot.aktiv === false 
                            ? 'border-gray-200 bg-gray-50 opacity-75' 
                            : isOld
                              ? 'border-yellow-200 bg-yellow-50'
                              : 'border-gray-200 hover:border-blue-300 hover:shadow-lg'
                        } ${formState.editingSlot === slot.id ? 'ring-2 ring-blue-500 border-blue-500' : ''}`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                              <h3 className="text-lg font-semibold text-gray-900">
                                {slot.datum}
                              </h3>
                              
                              <span className="text-lg font-medium text-blue-600">
                                {slot.startTid} - {slot.slutTid}
                              </span>
                              
                              {slot.aktiv === false && (
                                <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full">
                                  Inaktiv
                                </span>
                              )}
                              
                              {isOld && (
                                <span className="bg-yellow-100 text-yellow-800 text-xs px-2 py-1 rounded-full">
                                  Förfallen
                                </span>
                              )}
                            </div>
                            
                            <h4 className="text-md font-medium text-green-600 mb-2">
                              {slot.tjänst}
                            </h4>
                            
                            {slot.beskrivning && (
                              <p className="text-gray-600 mb-3">{slot.beskrivning}</p>
                            )}
                            
                            <div className="flex items-center space-x-6 text-sm text-gray-500">
                              <span className="flex items-center">
                                <CheckCircle className="w-4 h-4 mr-1" />
                                {slot.aktuellaBookningar || 0}/{slot.maxBookningar || 1} bokningar
                              </span>
                              
                              {slot.pris && (
                                <span className="font-semibold text-blue-600">
                                  {slot.pris} kr
                                </span>
                              )}
                            </div>
                          </div>
                          
                          <div className="flex items-center space-x-2 ml-4">
                            <button
                              onClick={() => editTimeSlot(slot)}
                              className="text-blue-600 hover:text-blue-800 p-2 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Redigera tidsslot"
                            >
                              <Edit3 className="w-5 h-5" />
                            </button>
                            
                            <button
                              onClick={() => removeTimeSlot(slot.id, slot)}
                              disabled={formState.deleting === slot.id}
                              className="text-red-500 hover:text-red-700 p-2 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                              title="Ta bort tidsslot"
                            >
                              {formState.deleting === slot.id ? (
                                <div className="w-5 h-5 animate-spin border-2 border-red-500 border-t-transparent rounded-full" />
                              ) : (
                                <Trash2 className="w-5 h-5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}