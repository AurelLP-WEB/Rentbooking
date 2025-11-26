import React from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { db } from '../firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../AuthProvider';

export default function BekraftaBokning() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { foretagsID, serviceId } = useParams();

  const state = location.state;

  if (!state || !state.date || !state.time || !state.service) {
    return <p>Fel: Bokningsinformation saknas.</p>;
  }

  const handleConfirmBooking = async () => {
    try {
      await addDoc(collection(db, 'bookings'), {
        companyId: foretagsID,
        serviceId,
        customerId: user.uid,
        date: state.date,
        time: state.time,
        serviceName: state.service.undertjanst || state.service.huvudtjanst,
        status: 'confirmed',
        createdAt: serverTimestamp(),
      });

      navigate('/bokning-klar');
    } catch (error) {
      console.error('Eroare la salvare:', error);
      alert('Eroare la salvarea rezervării.');
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 bg-white rounded shadow">
      <h2 className="text-xl font-bold mb-4">Bekräfta Bokning</h2>

      <p><strong>Tjänst:</strong> {state.service.undertjanst || state.service.huvudtjanst}</p>
      <p><strong>Datum:</strong> {new Date(state.date).toLocaleDateString()}</p>
      <p><strong>Tid:</strong> {state.time}</p>
      <p><strong>Pris:</strong> {state.service.pris} kr</p>

      <button
        onClick={handleConfirmBooking}
        className="mt-4 w-full bg-green-600 text-white py-2 rounded hover:bg-green-700"
      >
        Bekräfta Bokning
      </button>
    </div>
  );
}
