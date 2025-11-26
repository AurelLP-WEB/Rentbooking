import React, { useEffect, useState, useMemo } from 'react';
import { db } from '../firebase';
import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy,
  addDoc,
  deleteDoc,
  doc,
  Timestamp
} from 'firebase/firestore';
import PropTypes from 'prop-types';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { useNavVisibility } from '../context/NavVisibilityContext';
import ServiceCard from '../components/ServiceCard';

export default function BookTimeModal({ tjanst, foretagsNamn, onClose }) {
  const [ledigaTider, setLedigaTider] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { setIsNavVisible } = useNavVisibility();

  // ✅ Ascunde nav-ul când componenta se montează
  useEffect(() => {
    setIsNavVisible(false);
    window.__HIDE_NAV__ = true;

    return () => {
      setIsNavVisible(true);
      window.__HIDE_NAV__ = false;
    };
  }, []);

  // ✅ Preia toate sloturile libere pentru serviciul selectat
  useEffect(() => {
    setLoading(true);
    const q = query(
      collection(db, 'ledigaTider'),
      where('foretagsId', '==', tjanst.foretagsId),
      where('tillganglig', '==', true),
      orderBy('datum', 'asc'),
      orderBy('tid', 'asc')
    );

    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        const data = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setLedigaTider(data);
        setLoading(false);
        setError(null);
      },
      error => {
        console.error('Firestore realtidsfel:', error);
        setError('Kunde inte ladda lediga tider');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [tjanst.foretagsId]);

  // ✅ Listează doar datele care au cel puțin un slot disponibil
  const datesWithSlots = useMemo(() => {
    return Array.from(
      new Set(
        ledigaTider
          .filter(d => new Date(d.datum) >= new Date().setHours(0, 0, 0, 0))
          .map(d => new Date(d.datum).setHours(0, 0, 0, 0))
      )
    ).map(ts => new Date(ts));
  }, [ledigaTider]);

  // ✅ Returnează orele disponibile pentru data selectată
  const timesForSelectedDate = useMemo(() => {
    if (!selectedDate) return [];

    return ledigaTider
      .filter(d => {
        const slotDate = new Date(d.datum);
        return slotDate.toDateString() === selectedDate.toDateString();
      })
      .map(d => ({ id: d.id, tid: d.tid }))
      .sort((a, b) => a.tid.localeCompare(b.tid));
  }, [selectedDate, ledigaTider]);

  // ✅ Funcția de rezervare care salvează în Firestore
  const handleBooking = async (tidObj) => {
  const { id: tidId, tid } = tidObj;
  const selectedTimestamp = new Date(selectedDate);
  const [hour, minute] = tid.split(':');
  selectedTimestamp.setHours(parseInt(hour), parseInt(minute), 0, 0);

  const booking = {
    aktiv: true,
    datum: Timestamp.fromDate(selectedTimestamp),
    enhet: "kr/timme",
    erbjudande: false,
    estimerTid: "2.3",
    foretagsNamn,
    foretagsUid: tjanst.foretagsId,
    huvudtjanst: tjanst.titel,
    pris: tjanst.pris?.toString() ?? "0",
    skapadDatum: Timestamp.now(),
    tid,
    undertjanst: tjanst.undertjanster?.[0] || ""
  };

  console.log("📤 Trimit rezervare la Firestore:", booking);

  try {
    const docRef = await addDoc(collection(db, 'services'), booking);
    console.log("✅ Rezervare creată cu ID:", docRef.id);

    await deleteDoc(doc(db, 'ledigaTider', tidId));
    console.log("🗑️ Slot șters din ledigaTider:", tidId);

    alert('Tiden har bokats!');
    onClose();
  } catch (error) {
    console.error("❌ Eroare la adăugare în Firestore:", error.message, error);
    alert('Något gick fel vid bokning.');
  }
};


  const handleOutsideClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
        <div className="bg-white p-8 rounded-lg shadow-lg">
          <div className="flex items-center space-x-2">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span>Laddar lediga tider...</span>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
        <div className="bg-white p-6 rounded-lg shadow-lg max-w-md">
          <div className="text-red-500 mb-4">{error}</div>
          <button
            onClick={onClose}
            className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
          >
            Stäng
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
      onClick={handleOutsideClick}
    >
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
        <div className="flex flex-col lg:flex-row">
          {/* Kalender */}
          <div className="w-full lg:w-1/2 p-6 border-b lg:border-b-0 lg:border-r border-gray-200">
            <h2 className="text-xl font-semibold mb-4">Välj datum</h2>
            <DatePicker
              inline
              selected={selectedDate}
              onChange={date => setSelectedDate(date)}
              highlightDates={datesWithSlots}
              minDate={new Date()}
              maxDate={new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)}
              locale="sv"
            />
          </div>

          {/* Lista de ore */}
          <div className="w-full lg:w-1/2 p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold">
                Lediga tider för {tjanst.titel}
              </h3>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 text-2xl"
                aria-label="Stäng"
              >
                ×
              </button>
            </div>

            {!selectedDate && (
              <p className="text-gray-500 text-center py-8">
                Välj ett datum i kalendern för att se lediga tider.
              </p>
            )}

            {selectedDate && (
              <div className="max-h-96 overflow-y-auto">
                {timesForSelectedDate.length > 0 ? (
                  <div className="space-y-3">
                    {timesForSelectedDate.map((t) => (
                      <div
                        key={t.id}
                        className="flex justify-between items-center p-3 border rounded-lg hover:bg-gray-50"
                      >
                        <span className="font-medium">
                          {selectedDate.toLocaleDateString('sv-SE')} kl {t.tid}
                        </span>
                        <button
                          onClick={() => handleBooking(t)}
                          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                        >
                          Boka
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">
                    Inga lediga tider den {selectedDate.toLocaleDateString('sv-SE')}.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

BookTimeModal.propTypes = {
  tjanst: PropTypes.shape({
    id: PropTypes.string.isRequired,
    titel: PropTypes.string.isRequired,
    pris: PropTypes.number.isRequired,
    foretagsId: PropTypes.string.isRequired,
    undertjanster: PropTypes.array
  }).isRequired,
  foretagsNamn: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired
};
