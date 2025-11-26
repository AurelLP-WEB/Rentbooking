import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import svLocale from '@fullcalendar/core/locales/sv';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { ArrowLeft, Calendar, Clock } from 'lucide-react';
import {
  filterServicesForCustomers,
  filterEventsForCustomers,
} from '../utils/serviceUtils';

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

export default function KundKalender() {
  const { foretagsNamn } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [events, setEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [services, setServices] = useState([]);
  const [filteredServices, setFilteredServices] = useState([]);
  const [foretag, setForetag] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Hämta serviceId från query-param
  const urlParams = new URLSearchParams(location.search);
  const filteredServiceId = urlParams.get('serviceId');

  // 1️⃣ Hämta foretag baserat på foretagsNamn
  useEffect(() => {
    if (!foretagsNamn) {
      console.log('⚠️ Inget foretagsNamn från URL:', foretagsNamn);
      return;
    }

    // console.log('📡 Hämtar företag för foretagsNamn:', foretagsNamn);
    const foretagQuery = collection(db, 'foretagsProfil');

    const unsubscribe = onSnapshot(
      foretagQuery,
      (snapshot) => {
        console.log('📦 Företagsprofil dokument hittade:', snapshot.docs.length);

        const foretagDoc = snapshot.docs.find((doc) => {
          const data = doc.data();
          const name = (
            data.foretagsNamn ||
            data.namn ||
            data.foretag ||
            ''
          ).trim().toLowerCase();

          return name === foretagsNamn.trim().toLowerCase();
        });

        if (foretagDoc) {
          const foretagData = foretagDoc.data();
          // console.log('✅ Företag matchat:', foretagDoc.id, foretagData);

          setForetag({
            
            id: foretagDoc.id,
            ...foretagData,
            namn:
              foretagData.foretagsNamn ||
              foretagData.namn ||
              foretagData.foretag,
          });
          console.log ('useeffect', {
            
            id: foretagDoc.id,
            ...foretagData,
            namn:
              foretagData.foretagsNamn ||
              foretagData.namn ||
              foretagData.foretag,
          })
        } else {
          // console.error('❌ Företag hittades inte för foretagsNamn:', foretagsNamn);
          setError('Företag hittades inte');
        }
      },
      (error) => {
        // console.error('🔥 Fel vid hämtning av företag:', error);
        setError('Kunde inte ladda företagsinformation');
      }
    );

    return () => unsubscribe();
  }, [foretagsNamn]);

  // 2️⃣ Hämta företagets tjänster
  useEffect(() => {
    if (!foretag?.id) {
      // console.log('⚠️ Ingen foretag.id ännu, väntar...');
      return;
    }


    const servicesQuery = query(
      collection(db, 'foretagTjanster'),
      where('foretagsID', '==', foretag.id) // folosește câmpul corect
    );

    const unsubscribe = onSnapshot(servicesQuery, (snap) => {
      const servicesData = snap.docs.map((doc, i) => ({
        ...doc.data(),
        id: doc.id,
        color: COLORS[i % COLORS.length],
      }));

      console.log('📦 Tjänster hämtade:', servicesData);
      setServices(servicesData);
    });

    return () => unsubscribe();
  }, [foretag?.id]);

  // 3️⃣ Filtrera tjänster för kunder
  useEffect(() => {
    const applyFiltering = async () => {
      if (!services.length) {
        // console.log('👥 KundKalender: No services to filter');
        setFilteredServices([]);
        return;
      }

      console.log('🔄 KundKalender: Starting customer service filtering...');
      console.log('👥 Raw services count:', services.length);

      try {
        const filtered = await filterServicesForCustomers(services);
        // console.log('🏁 Filtered services count:', filtered.length);
        setFilteredServices(filtered);
      } catch (error) {
        // console.error('❌ Error filtering services for customers:', error);
        setFilteredServices(services); // fallback
      }
    };

    applyFiltering();
  }, [services]);

  // 4️⃣ Hämta företagets kalenderhändelser
  useEffect(() => {
    if (!foretag?.id) {
      // console.log('⚠️ Ingen foretag.id ännu – väntar...');
      return;
    }

    // console.log('📡 Laddar kalenderhändelser för företag:', foretag.id);

    const eventsQuery = query(
      collection(db, 'foretagKalender'),
      where('foretagsID', '==', foretag.id)
    );

    const unsubscribe = onSnapshot(
      eventsQuery,
      (snap) => {
        if (snap.empty) {
          // console.log(
          //   '❌ Inga events hittades i foretagKalender för:',
          //   foretag.id
          // );
          setFilteredEvents([]);
        } else {
          const eventsData = snap.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));

          // console.log('✅ Events hämtade:', eventsData.length);
          setEvents(eventsData);
        }

        setLoading(false);
      },
      (error) => {
        // console.error('🔥 Error loading events:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [foretag?.id]);

  // 5️⃣ Filtrera kalenderhändelser för kunder
  useEffect(() => {
    if (!events.length) {
      // console.log('📅 KundKalender: No events to filter');
      setFilteredEvents([]);
      return;
    }

    // console.log('🔄 KundKalender: Starting customer event filtering...');
    // console.log('📅 Raw events count:', events.length);

    const filtered = filterEventsForCustomers(events);
    // console.log(
    //   '🏁 KundKalender: filterEventsForCustomers completed, result count:',
    //   filtered.length
    // );

    setFilteredEvents(filtered);
  }, [events]);

  // Hantera klick på event (visa bokningsinfo)
  const handleEventClick = useCallback(
  (arg) => {
    const eventId = arg.event.id;
    const eventStart = arg.event.start;

    // Data și ora selectată
    const selectedDate = eventStart
      ? new Date(eventStart).toISOString().split('T')[0]
      : '';
    const selectedTime = eventStart
      ? new Date(eventStart).toLocaleTimeString('sv-SE', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    let service = null;

    if (eventId.startsWith('service-')) {
      const realId = eventId.replace('service-', '');
      service = filteredServices.find((s) => s.id === realId);
    } else if (eventId.startsWith('calendar-')) {
      if (filteredServiceId) {
        service = services.find((s) => s.id === filteredServiceId);
      } else {
        service = services[0]; // fallback
      }
    }

    if (service) {
      if (user) {
        navigate(`/boka/${service.id}`, {
          state: {
            selectedDate,
            selectedTime,
            from: 'calendar',
            calendarUrl: `/foretag/${foretagsNamn}/kalender${
              filteredServiceId ? `?serviceId=${filteredServiceId}` : ''
            }`,
          },
        });
      } else {
        alert('Du behöver logga in för att kunna boka en tjänst.');
        navigate('/login');
      }
    } else {
      console.error("❌ Ingen tjänst hittades för event:", eventId);
    }
  },
  [services, user, navigate, filteredServiceId, filteredServices, foretagsNamn]
);


  if (loading && !foretag) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p>Laddar kalender...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Fel</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => navigate('/sok')}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            Tillbaka till sök
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate(`/foretag/${foretagsNamn}`)}
              className="p-2 hover:bg-gray-100 rounded-full"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1">
              <h1 className="text-xl font-semibold">
                Boka tid hos {foretag?.namn}
              </h1>
            </div>
          </div>
        </div>
      </div>

      {/* Kalender */}
      <div className="max-w-5xl mx-auto py-8 px-4">
        {filteredServiceId && (
          <div className="mb-4 flex items-center gap-4 bg-blue-50 border border-blue-200 rounded-lg p-3">
            <span className="text-blue-700 font-medium">
              📅 Visar endast lediga tider för:{' '}
              {services.find((s) => s.id === filteredServiceId)?.undertjanst ||
                services.find((s) => s.id === filteredServiceId)?.huvudtjanst ||
                'vald tjänst'}
            </span>
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm border p-6">
          {loading ? (
            <div className="text-center py-10">Laddar tillgängliga tider...</div>
          ) : (
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,timeGridDay',
              }}
              events={(() => {
                const normalizeDate = (d, t) => {
                  if (!d) return null;

                  let dateObj;
                  if (d.seconds) {
                    dateObj = new Date(d.seconds * 1000);
                  } else if (d instanceof Date) {
                    dateObj = d;
                  } else if (typeof d === 'string') {
                    dateObj = new Date(d);
                  } else {
                    return null;
                  }

                  if (t) {
                    const [hh, mm] = t.split(':');
                    dateObj.setHours(hh, mm, 0, 0);
                  }

                  return dateObj.toISOString();
                };

                const calendarEvents = [
                  ...filteredEvents
                    .map((ev) => {
                      const start = normalizeDate(ev.start);
                      const end = normalizeDate(ev.end) || start;
                      if (!start) return null;

                      return {
                        id: `calendar-${ev.id}`,
                        title: `Ledig tid ${new Date(start).toLocaleTimeString(
                          'sv-SE',
                          { hour: '2-digit', minute: '2-digit' }
                        )}`,
                        start,
                        end,
                        color: '#22c55e',
                      };
                    })
                    .filter(Boolean),
                  ...filteredServices
                    .map((service) => {
                      const start = normalizeDate(service.datum, service.tid);
                      if (!start) return null;
                      if (
                        filteredServiceId &&
                        service.id !== filteredServiceId
                      )
                        return null;

                      return {
                        id: `service-${service.id}`,
                        title: `${service.undertjanst || service.huvudtjanst} - ${
                          service.pris
                        } ${service.enhet}`,
                        start,
                        end: start,
                        color: service.color || '#f59e42',
                      };
                    })
                    .filter(Boolean),
                ];

                console.log(
                  '📅 Skickar events till FullCalendar:',
                  calendarEvents
                );
                return calendarEvents;
              })()}
              eventClick={handleEventClick}
              height="auto"
              locale={svLocale}
              eventDisplay="block"
            />
          )}
        </div>

        {/* Instruktioner */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h3 className="flex items-center gap-2 font-semibold text-blue-900 mb-2">
            <Calendar className="w-5 h-5" /> Så här bokar du
          </h3>
          <ul className="text-blue-800 space-y-1">
            <li>• Klicka på en tjänst i kalendern för att boka den</li>
            <li>• Gröna rutor visar lediga tider</li>
            <li>• Färgade rutor visar specifika tjänster med priser</li>
            {!user && <li>• Du behöver logga in för att kunna boka</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
