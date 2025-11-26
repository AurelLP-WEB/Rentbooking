import React, { useState, useEffect, useCallback } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import svLocale from '@fullcalendar/core/locales/sv';
import { collection, query, where, orderBy, limit, getDocs, addDoc, updateDoc, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import ForetagstjansterForm from '../forms/ForetagstjansterForm';
import { useLocation, useNavigate } from 'react-router-dom';
import { filterServicesForCompany } from '../utils/serviceUtils';
import { debug, warn, info } from '../utils/logger';

// Enkel färgpalett för tjänster
const COLORS = [
  '#2563eb', // blå
  '#16a34a', // grön
  '#f59e42', // orange
  '#e11d48', // röd
  '#a21caf', // lila
  '#0e7490', // cyan
  '#facc15', // gul
];

export default function ForetagKalender() {
  const { user, userProfile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [services, setServices] = useState([]);
  const [enrichedServices, setEnrichedServices] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalData, setModalData] = useState({});
  const [loading, setLoading] = useState(true);
  const [showCreateService, setShowCreateService] = useState(false);
  const [prefillDate, setPrefillDate] = useState(null);

  // Hämta serviceId från query-param
  const urlParams = new URLSearchParams(location.search);
  const filteredServiceId = urlParams.get('serviceId');

  // Hämta företagets tjänster med real-time uppdateringar (optimerat med limit)
  useEffect(() => {
    if (!user) return;
    
    const q = query(
  collection(db, 'foretagTjanster'),
  where('foretagsID', '==', user.uid),
  orderBy('skapadDatum', 'desc'), // exact câmpul din Firestore
  limit(200)
);
debug('ForetagKalender', 'Current user UID', { uid: user.uid });

    const unsubscribe = onSnapshot(q, (snap) => {
      const servicesData = snap.docs.map((doc, i) => ({ 
        ...doc.data(), 
        id: doc.id, 
        color: COLORS[i % COLORS.length] 
      }));
      setServices(servicesData);
      debug('ForetagKalender', 'Loaded services', { count: servicesData.length, services: servicesData });
    });
    
    return () => unsubscribe();
  }, [user]);

  // Berika tjänster med bokningsstatus för företag
  useEffect(() => {
  const applyEnrichment = async () => {
    if (!services.length) {
      setEnrichedServices([]);
      return;
    }

    // Transformă datum în Date valid
    const servicesWithDate = services.map(s => {
      let datumDate;
      if (s.datum instanceof Date) {
        datumDate = s.datum;
      } else if (s.datum?.toDate) {
        // Firebase Timestamp
        datumDate = s.datum.toDate();
      } else {
        // String ISO sau alt format
        datumDate = new Date(s.datum);
      }

      return { ...s, datum: datumDate };
    });

    debug('ForetagKalender', 'Applying service enrichment for company', {
      servicesCount: servicesWithDate.length,
      services: servicesWithDate.map(s => ({
        id: s.id,
        namn: s.huvudtjanst,
        datum: s.datum,
        tid: s.tid,
        datumType: typeof s.datum,
        datumValue: s.datum
      }))
    });

    try {
      debug('ForetagKalender', 'Calling filterServicesForCompany');
      const enriched = await filterServicesForCompany(servicesWithDate);

      debug('ForetagKalender', 'filterServicesForCompany completed', {
        resultCount: enriched.length,
        enrichedServices: enriched.map(s => ({
          id: s.id,
          namn: s.huvudtjanst,
          datum: s.datum,
          tid: s.tid,
          status: s.status,
          isBooked: s.isBooked
        }))
      });

      setEnrichedServices(enriched);
    } catch (error) {
      error('ForetagKalender', 'Error enriching services for company', { 
        error, 
        stack: error.stack 
      });
      setEnrichedServices(servicesWithDate); // Fallback till ofiltrerade tjänster
    }
  };

  applyEnrichment();
}, [services]);


  // Manuell refresh av tjänstfiltrering
  const refreshServices = useCallback(async () => {
    if (!services.length) return;
    
    debug('ForetagKalender', 'Manual refresh of services');
    try {
      const enriched = await filterServicesForCompany(services);
      setEnrichedServices(enriched);
      debug('ForetagKalender', 'Services refreshed successfully');
    } catch (error) {
      error('ForetagKalender', 'Error refreshing services', { error });
    }
  }, [services]);

  // Hämta företagets kalenderhändelser med real-time uppdateringar
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    
    const q = query(collection(db, 'foretagKalender'), where('foretagsID', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snap) => {
      const eventsData = snap.docs.map(doc => {
        const data = doc.data();
        debug('ForetagKalender', 'Loaded event', { data });
        return { ...data, id: doc.id };
      });
      setEvents(eventsData);
      
      setLoading(false);
    }, (error) => {
      // 
     console.log(error)
      setLoading(true);
    });
    
    return () => unsubscribe();
  }, [user]);

  // Hantera klick på datum/tid i kalendern
  const handleDateClick = useCallback((arg) => {
    setSelectedDate(arg.dateStr);
    setModalData({ 
      start: arg.dateStr + 'T09:00', // Lägg till standardtid
      end: arg.dateStr + 'T10:00', 
      serviceIds: [] 
    });
    setShowModal(true);
    setShowCreateService(false);
    setPrefillDate(arg.dateStr);
  }, []);

  // Hantera klick på befintlig händelse
  const handleEventClick = useCallback((arg) => {
    const eventId = arg.event.id;
    
    if (eventId.startsWith('calendar-')) {
      // Det är en kalender-event
      const realId = eventId.replace('calendar-', '');
      const event = events.find(e => e.id === realId);
      if (event) {
        setModalData({ ...event });
        setShowModal(true);
      }
    } else if (eventId.startsWith('service-')) {
      // Det är en tjänst - visa information eller redigera
      const realId = eventId.replace('service-', '');
      const service = services.find(s => s.id === realId);
      if (service) {
        alert(`Tjänst: ${service.undertjanst || service.huvudtjanst}\nDatum: ${service.datum}\nTid: ${service.tid}\n\nFör att redigera denna tjänst, gå till Hantera Tjänster.`);
      }
    }
  }, [events, services]);

  // Spara/uppdatera händelse
  const handleSave = async () => {
    debug('ForetagKalender', 'handleSave called', { modalData });
    
    if (!modalData.start) {
      warn('ForetagKalender', 'Ingen start-tid angiven');
      alert('Du måste ange datum och tid');
      return;
    }
    
    if (!modalData.serviceIds || !modalData.serviceIds.length) {
      warn('ForetagKalender', 'Inga tjänster valda');
      alert('Du måste välja minst en tjänst');
      return;
    }
    
    try {
      // Skapa korrekt titel från tjänstnamn
      const selectedServices = services.filter(s => modalData.serviceIds.includes(s.id));
      const title = selectedServices.map(s => s.undertjanst || s.huvudtjanst || s.titel || 'Tjänst').join(', ');
      
      const eventData = {
        ...modalData,
        foretagsID: user.uid, // Använd rätt fältnamn
        title: title,
        start: modalData.start,
        end: modalData.end || modalData.start,
        color: services.find(s => s.id === modalData.serviceIds[0])?.color || COLORS[0],
        serviceIds: modalData.serviceIds,
        createdAt: new Date().toISOString()
      };
      
      // Retry-mekanism för Firestore-problem
      let attempts = 0;
      const maxAttempts = 3;
      let saved = false;
      
      while (attempts < maxAttempts && !saved) {
        try {
          attempts++;
          debug('ForetagKalender', 'Save attempt', { attempt: attempts, maxAttempts });
          
          if (modalData.id) {
            // Uppdatera
            await updateDoc(doc(db, 'foretagKalender', modalData.id), eventData);
          } else {
            // Skapa ny
            await addDoc(collection(db, 'foretagKalender'), eventData);
          }
          
          saved = true;
          break;
          
        } catch (retryError) {
          warn('ForetagKalender', 'Save attempt failed', { attempt: attempts, error: retryError });
          
          if (attempts >= maxAttempts) {
            throw retryError; // Kasta felet efter sista försöket
          }
          
          // Vänta lite innan nästa försök
          await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
        }
      }
      
      setShowModal(false);
      setModalData({});
      
      info('ForetagKalender', 'Event sparat framgångsrikt', { eventData });
      alert('Tid sparad i kalendern!');
      // Events uppdateras automatiskt via onSnapshot listener
      
    } catch (error) {
      error('ForetagKalender', 'Fel vid sparande av event', { error });
      
      // Förbättrad felhantering
      if (error.code === 'unavailable' || error.message.includes('UNAVAILABLE')) {
        alert('Anslutningsproblem till servern. Försök igen om en stund.');
      } else if (error.code === 'permission-denied') {
        alert('Du har inte behörighet att spara kalenderhändelser.');
      } else {
        alert(`Fel vid sparande: ${error.message || 'Okänt fel'}`);
      }
    }
  };

  // Modal för att lägga till/redigera tider
  const renderModal = () => (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[80vh] overflow-y-auto">
        <div className="p-6">
          <h2 className="text-lg font-bold mb-4">{modalData.id ? 'Redigera tid' : 'Lägg till tid'}</h2>
          <div className="mb-3">
            <label className="block text-sm font-medium mb-1">Datum & tid</label>
            <input
              type="datetime-local"
              className="border rounded px-2 py-1 w-full"
              value={modalData.start || ''}
              onChange={e => setModalData(md => ({ ...md, start: e.target.value, end: e.target.value }))}
            />
          </div>
          <div className="mb-3">
            <label className="block text-sm font-medium mb-1">Tjänster</label>
            <select
              multiple
              className="border rounded px-2 py-1 w-full"
              value={modalData.serviceIds || []}
              onChange={e => {
                const options = Array.from(e.target.selectedOptions).map(o => o.value);
                setModalData(md => ({ ...md, serviceIds: options }));
              }}
            >
              {services.map(s => (
                <option key={s.id} value={s.id}>{s.undertjanst || s.titel || s.huvudtjanst}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2 mt-4">
            <button onClick={() => setShowCreateService(true)} className="px-4 py-2 bg-green-600 text-white rounded">Skapa ny tjänst för detta datum</button>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowModal(false)} className="px-4 py-2 bg-gray-200 rounded">Avbryt</button>
              <button onClick={handleSave} className="px-4 py-2 bg-blue-600 text-white rounded">Spara</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // Modal för att skapa ny tjänst direkt från kalendern
  const renderCreateServiceModal = () => (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header med stäng-knapp */}
        <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex justify-between items-center">
          <h2 className="text-xl font-bold text-gray-800">Skapa ny tjänst för {prefillDate}</h2>
          <button
            onClick={() => { setShowCreateService(false); setShowModal(false); }}
            className="text-gray-400 hover:text-gray-600 p-2 hover:bg-gray-100 rounded-full transition-colors"
            title="Stäng"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        {/* Scrollbar innehåll */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-0">
            <ForetagstjansterForm 
              initialDatum={prefillDate} 
              onClose={() => { setShowCreateService(false); setShowModal(false); }}
              isModalMode={true}
            />
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto py-8 px-2">
      <h1 className="text-2xl font-bold mb-4">Företagskalender</h1>
      {filteredServiceId && (
        <div className="mb-4 flex items-center gap-4">
          <span className="text-blue-700 font-medium">Visar endast tider för vald tjänst</span>
          <button
            className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 text-sm"
            onClick={() => {
              urlParams.delete('serviceId');
              navigate({ pathname: location.pathname, search: urlParams.toString() });
            }}
          >
            Visa alla tider
          </button>
        </div>
      )}
      <p className="mb-4 text-gray-600">Här kan du lägga till tider och koppla en eller flera tjänster till varje tid. Dra och släpp för att flytta tider (kommer snart).</p>
      

      {loading ? (
        <div className="text-center py-10">Laddar kalender...</div>
      ) : (
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' }}
          events={[
            // Kalender-events från foretagKalender kollektionen
            ...events.map(ev => {
              debug('ForetagKalender', 'Calendar event clicked', { event: ev });
              return {
                id: `calendar-${ev.id}`,
                title: ev.title || 'Ingen titel',
                start: ev.start,
                end: ev.end || ev.start,
                color: ev.color || COLORS[0],
                backgroundColor: ev.color || COLORS[0],
                borderColor: ev.color || COLORS[0],
                eventType: 'calendar'
              };
            }),
            // Tjänster från enrichedServices kollektionen som har datum och tid
            ...enrichedServices
  .filter(service => service.datum) // nu mai verificăm tid
  .map(service => {
    const dateStr = service.datum instanceof Date 
      ? service.datum.toISOString().split('T')[0]
      : service.datum;

    // folosește ora serviciului sau 09:00 default
    const timeStr = service.tid || '09:00';
    const start = `${dateStr}T${timeStr}:00`;

    const eventColor = service.isBooked ? '#dc2626' : (service.color || COLORS[2]);
    const title = service.isBooked 
      ? `🔴 ${service.undertjanst || service.huvudtjanst || 'Tjänst'} (${timeStr}) - BOKAD`
      : `${service.undertjanst || service.huvudtjanst || 'Tjänst'} (${timeStr})`;

    return {
      id: `service-${service.id}`,
      title,
      start,
      end: start,
      color: eventColor,
      backgroundColor: eventColor,
      borderColor: eventColor,
      eventType: 'service',
      serviceData: service
    };
  })

          ]}
          dateClick={handleDateClick}
          eventClick={handleEventClick}
          height="auto"
          locale={svLocale}
        />
      )}
      {showModal && renderModal()}
      {showCreateService && renderCreateServiceModal()}
    </div>
  );
} 