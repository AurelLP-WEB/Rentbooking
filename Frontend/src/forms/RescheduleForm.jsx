// src/forms/OmbokaTid.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { db } from '../firebase';
import {
  collection,
  query,
  where,
  onSnapshot,
  updateDoc,
  doc,
  getDoc
} from 'firebase/firestore';
import CalendarPicker from '../components/CalendarPicker';
import { 
  Calendar, 
  Clock, 
  Save, 
  ArrowLeft, 
  AlertCircle, 
  CheckCircle,
  RefreshCw,
  User,
  MapPin,
  Loader
} from 'lucide-react';

export default function RescheduleForm() {
  const { user, userProfile, isCustomer, isAdmin } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  
  // Huvudstatus för formuläret
  const [formState, setFormState] = useState({
    loading: true,
    saving: false,
    initialized: false,
    hasChanges: false
  });
  
  // Ombokningsdata
  const [rebookingData, setRebookingData] = useState({
    originalBooking: null,
    availableBookings: [],
    selectedBooking: null,
    newDate: null,
    newTime: '',
    originalDate: '',
    originalTime: ''
  });
  
  // UI-specifik data
  const [uiState, setUIState] = useState({
    fieldErrors: {},
    showConfirmation: false,
    availableTimes: []
  });

  // Fördefinierade tidsintervall
  const TIME_SLOTS = [
    '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
    '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
    '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
    '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
    '20:00'
  ];

  // Validering av ombokningsdata
  const validateRebooking = () => {
    const errors = {};
    
    if (!rebookingData.newDate) {
      errors.datum = 'Nytt datum är obligatoriskt';
    } else {
      const selectedDate = new Date(rebookingData.newDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (selectedDate < today) {
        errors.datum = 'Datum kan inte vara i det förflutna';
      }
      
      // Kontrollera att det inte är samma datum och tid som ursprungsbokningen
      const newDateStr = selectedDate.toISOString().split('T')[0];
      if (newDateStr === rebookingData.originalDate && rebookingData.newTime === rebookingData.originalTime) {
        errors.general = 'Du måste välja ett annat datum eller en annan tid';
      }
    }
    
    if (!rebookingData.newTime) {
      errors.tid = 'Ny tid är obligatorisk';
    }

    setUIState(prev => ({ ...prev, fieldErrors: errors }));
    return Object.keys(errors).length === 0;
  };

  // Hantera fältändringar
  const handleFieldChange = (field, value) => {
    setRebookingData(prev => ({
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

  // Behörighetskontroll
  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (!isCustomer && !isAdmin) {
      toast.error('Du har inte behörighet att omboka tider');
      navigate('/unauthorized');
      return;
    }
  }, [user, isCustomer, isAdmin, navigate, toast]);

  // Hämta kundens bokningar
  useEffect(() => {
    if (!user?.email) return;

    setFormState(prev => ({ ...prev, loading: true }));

    const bokningarQuery = query(
      collection(db, 'bokningar'),
      where('kundEmail', '==', user.email)
    );

    const unsubscribe = onSnapshot(
      bokningarQuery,
      (snapshot) => {
        const bookings = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        
        setRebookingData(prev => ({ 
          ...prev, 
          availableBookings: bookings 
        }));
        
        setFormState(prev => ({ ...prev, loading: false }));
      },
      (error) => {
        console.error('Fel vid hämtning av bokningar:', error);
        toast.error('Kunde inte ladda dina bokningar');
        setFormState(prev => ({ ...prev, loading: false }));
      }
    );

    return () => unsubscribe();
  }, [user?.email, toast]);

  // Läs och verifiera ombokningsdata från localStorage
  useEffect(() => {
    if (rebookingData.availableBookings.length === 0) return;

    const savedRebooking = localStorage.getItem('ombokning');
    if (!savedRebooking) {
      toast.error('Ingen bokning vald för ombokning');
      navigate('/minabokningar');
      return;
    }

    try {
      const savedBookingData = JSON.parse(savedRebooking);
      const foundBooking = rebookingData.availableBookings.find(
        booking => booking.id === savedBookingData.id
      );

      if (!foundBooking) {
        localStorage.removeItem('ombokning');
        toast.error('Bokningen kunde inte hittas');
        navigate('/minabokningar');
        return;
      }

      // Verifiera ägarskap
      if (foundBooking.kundEmail !== user?.email) {
        localStorage.removeItem('ombokning');
        toast.error('Du har inte behörighet att omboka denna tid');
        navigate('/unauthorized');
        return;
      }

      setRebookingData(prev => ({
        ...prev,
        originalBooking: foundBooking,
        selectedBooking: foundBooking,
        originalDate: foundBooking.datum,
        originalTime: foundBooking.tid,
        newDate: new Date(foundBooking.datum),
        newTime: foundBooking.tid
      }));

      setFormState(prev => ({ ...prev, initialized: true }));

    } catch (error) {
      console.error('Fel vid parsing av ombokningsdata:', error);
      localStorage.removeItem('ombokning');
      toast.error('Ogiltiga ombokningsdata');
      navigate('/minabokningar');
    }
  }, [rebookingData.availableBookings, user?.email, navigate, toast]);

  // Kontrollera tillgängliga tider för valt datum
  useEffect(() => {
    if (!rebookingData.newDate || !rebookingData.originalBooking) return;

    // Här kan du lägga till logik för att kontrollera lediga tider
    // För nu använder vi alla fördefinierade tider
    setUIState(prev => ({
      ...prev,
      availableTimes: TIME_SLOTS
    }));
  }, [rebookingData.newDate, rebookingData.originalBooking]);

  // Spara ny tid
  const saveNewTime = async () => {
    if (!validateRebooking()) {
      toast.error('Kontrollera att alla fält är korrekt ifyllda');
      return;
    }

    setFormState(prev => ({ ...prev, saving: true }));

    try {
      const bookingRef = doc(db, 'bokningar', rebookingData.originalBooking.id);
      
      // Kontrollera att bokningen fortfarande finns
      const bookingSnap = await getDoc(bookingRef);
      if (!bookingSnap.exists()) {
        throw new Error('Bokningen kunde inte hittas');
      }

      const updateData = {
        datum: rebookingData.newDate.toISOString().split('T')[0],
        tid: rebookingData.newTime,
        senastUppdaterad: new Date().toISOString(),
        ombokadesAv: user?.uid,
        ombokningsdatum: new Date().toISOString()
      };

      await updateDoc(bookingRef, updateData);

      toast.success('Din tid har ändrats framgångsrikt!');
      localStorage.removeItem('ombokning');
      navigate('/minabokningar');

    } catch (error) {
      console.error('Fel vid uppdatering av bokning:', error);
      toast.error('Kunde inte spara ny tid. Försök igen senare.');
    } finally {
      setFormState(prev => ({ ...prev, saving: false }));
    }
  };

  // Avbryt ombokning
  const cancelRebooking = () => {
    localStorage.removeItem('ombokning');
    navigate('/minabokningar');
  };

  // Loading state
  if (formState.loading || !formState.initialized) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-6"></div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">Laddar ombokning...</h3>
          <p className="text-gray-600">Hämtar dina bokningsuppgifter</p>
        </div>
      </div>
    );
  }

  // Ingen bokning att omboka
  if (!rebookingData.originalBooking) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="bg-white rounded-3xl shadow-2xl p-10 text-center max-w-md">
          <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-yellow-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Ingen bokning att omboka</h2>
          <p className="text-gray-600 mb-6">
            Vi kunde inte hitta någon giltig bokning att omboka. Kontrollera dina bokningar och försök igen.
          </p>
          <button
            onClick={() => navigate('/minabokningar')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl transition-colors"
          >
            Tillbaka till mina bokningar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-8">
      <div className="container mx-auto px-4 max-w-4xl">
        
        {/* Header */}
        <header className="bg-white rounded-3xl shadow-xl p-8 mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center">
                <RefreshCw className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">
                  Omboka din tid
                </h1>
                <p className="text-gray-600 mt-1 text-lg">
                  Välj ny tid för din bokning
                </p>
              </div>
            </div>
            
            <button
              onClick={cancelRebooking}
              className="flex items-center px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
            >
              <ArrowLeft className="w-5 h-5 mr-2" />
              Tillbaka
            </button>
          </div>
        </header>

        <div className="grid lg:grid-cols-2 gap-8">
          
          {/* Nuvarande bokning */}
          <div className="bg-white rounded-3xl shadow-lg p-8">
            <h2 className="text-xl font-semibold mb-6 flex items-center">
              <Calendar className="w-5 h-5 mr-2 text-blue-600" />
              Nuvarande bokning
            </h2>
            
            <div className="bg-gray-50 rounded-2xl p-6">
              <h3 className="text-lg font-semibold text-green-600 mb-4">
                {rebookingData.originalBooking.tjänst}
              </h3>
              
              <div className="space-y-3">
                <div className="flex items-center text-gray-700">
                  <Calendar className="w-5 h-5 mr-3 text-gray-400" />
                  <span className="font-medium">Datum:</span>
                  <span className="ml-2">{rebookingData.originalDate}</span>
                </div>
                
                <div className="flex items-center text-gray-700">
                  <Clock className="w-5 h-5 mr-3 text-gray-400" />
                  <span className="font-medium">Tid:</span>
                  <span className="ml-2">{rebookingData.originalTime}</span>
                </div>
                
                <div className="flex items-center text-gray-700">
                  <User className="w-5 h-5 mr-3 text-gray-400" />
                  <span className="font-medium">Företag:</span>
                  <span className="ml-2">{rebookingData.originalBooking.foretagsNamn}</span>
                </div>
                
                {rebookingData.originalBooking.adress && (
                  <div className="flex items-center text-gray-700">
                    <MapPin className="w-5 h-5 mr-3 text-gray-400" />
                    <span className="font-medium">Adress:</span>
                    <span className="ml-2">{rebookingData.originalBooking.adress}</span>
                  </div>
                )}
                
                {rebookingData.originalBooking.pris && (
                  <div className="flex items-center text-gray-700">
                    <span className="font-medium">Pris:</span>
                    <span className="ml-2 text-blue-600 font-semibold">
                      {rebookingData.originalBooking.pris} kr
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Ny bokning */}
          <div className="bg-white rounded-3xl shadow-lg p-8">
            <h2 className="text-xl font-semibold mb-6 flex items-center">
              <RefreshCw className="w-5 h-5 mr-2 text-green-600" />
              Välj ny tid
            </h2>
            
            <div className="space-y-6">
              
              {/* Nytt datum */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3">
                  <Calendar className="inline w-4 h-4 mr-2" />
                  Nytt datum *
                </label>
                <CalendarPicker
                  date={rebookingData.newDate}
                  onChange={(date) => handleFieldChange('newDate', date)}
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

              {/* Ny tid */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3">
                  <Clock className="inline w-4 h-4 mr-2" />
                  Ny tid *
                </label>
                <select
                  value={rebookingData.newTime}
                  onChange={(e) => handleFieldChange('newTime', e.target.value)}
                  className={`w-full p-4 border-2 rounded-xl transition-colors ${
                    uiState.fieldErrors.tid 
                      ? 'border-red-400 bg-red-50' 
                      : 'border-gray-200 focus:border-blue-400'
                  } focus:ring-4 focus:ring-blue-100`}
                >
                  <option value="">Välj ny tid...</option>
                  {uiState.availableTimes.map(time => (
                    <option key={time} value={time}>{time}</option>
                  ))}
                </select>
                {uiState.fieldErrors.tid && (
                  <p className="text-red-600 text-sm mt-2 flex items-center">
                    <AlertCircle className="w-4 h-4 mr-1" />
                    {uiState.fieldErrors.tid}
                  </p>
                )}
              </div>

              {/* Allmänt fel */}
              {uiState.fieldErrors.general && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <div className="flex items-center">
                    <AlertCircle className="w-5 h-5 text-red-600 mr-3" />
                    <p className="text-red-700 text-sm">{uiState.fieldErrors.general}</p>
                  </div>
                </div>
              )}

              {/* Knappar */}
              <div className="flex space-x-4 pt-4">
                <button
                  onClick={saveNewTime}
                  disabled={formState.saving || !formState.hasChanges}
                  className="flex-1 px-6 py-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all duration-200 flex items-center justify-center shadow-lg hover:shadow-xl"
                >
                  {formState.saving ? (
                    <>
                      <Loader className="w-5 h-5 mr-3 animate-spin" />
                      Sparar...
                    </>
                  ) : (
                    <>
                      <Save className="w-5 h-5 mr-3" />
                      Spara ny tid
                    </>
                  )}
                </button>
                
                <button
                  onClick={cancelRebooking}
                  disabled={formState.saving}
                  className="px-6 py-4 bg-gray-500 hover:bg-gray-600 disabled:bg-gray-400 text-white font-semibold rounded-xl transition-colors"
                >
                  Avbryt
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Information */}
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-6 mt-8">
          <div className="flex items-start">
            <CheckCircle className="w-6 h-6 text-blue-600 mr-3 mt-0.5 flex-shrink-0" />
            <div>
              <h3 className="font-semibold text-blue-900 mb-2">Information om ombokning</h3>
              <ul className="text-blue-800 text-sm space-y-1">
                <li>• Du kan omboka din tid fram till 24 timmar innan bokad tid</li>
                <li>• Ombokning är kostnadsfri för de flesta tjänster</li>
                <li>• Du kommer att få en bekräftelse via e-post när ombokningen är klar</li>
                <li>• Kontakta företaget direkt om du behöver omboka inom 24 timmar</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
