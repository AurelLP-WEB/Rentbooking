import React, { useState, useEffect } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../../firebase';

function StripeConnection() {
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [stripeAccountId, setStripeAccountId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchStripeStatus() {
      setLoading(true);
      setError('');
      try {
        const snap = await getDoc(doc(db, 'settings', 'platform'));
        const data = snap.data();
        if (data?.adminStripeAccountId) {
          setConnected(true);
          setStripeAccountId(data.adminStripeAccountId);
        } else {
          setConnected(false);
          setStripeAccountId('');
        }
      } catch (err) {
        setError('Kunde inte hämta Stripe-status');
      }
      setLoading(false);
    }
    fetchStripeStatus();
  }, []);

  const handleConnect = async () => {
    setError('');
    try {
    const API_URL = process.env.REACT_APP_API_URL;
    console.log("🔍 API_URL din .env:", process.env.REACT_APP_API_URL);

const res = await fetch(`${API_URL}/api/create-stripe-account-link`, {

  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ userId: 'admin', email: 'admin@bokarent.se', isAdmin: true })
});

      if (!res.ok) throw new Error('Kunde inte skapa onboarding-länk');
      const data = await res.json();
      if (data.url) {
        window.open(data.url, '_blank');
      } else {
        throw new Error('Ingen onboarding-URL från servern');
      }
    } catch (err) {
      setError(err.message || 'Något gick fel vid Stripe-anslutning');
    }
  };

  return (
          <div className={`rounded-xl shadow p-6 mb-8 max-w-xl mx-auto ${!connected && !loading ? 'bg-red-50' : 'bg-white'}`}>
      <h2 className="text-xl font-bold mb-4">Stripe-anslutning för plattformen</h2>
      {loading ? (
        <div className="text-gray-500">Laddar Stripe-status...</div>
      ) : connected ? (
        <div className="text-green-700 font-semibold mb-2">Stripe-konto anslutet för plattformen!</div>
      ) : (
        <>
          <div className="text-yellow-700 mb-2">Inget Stripe-konto anslutet för plattformen.</div>
          <button
            onClick={handleConnect}
            className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition"
          >
            Anslut plattformens Stripe-konto
          </button>
        </>
      )}
      {stripeAccountId && (
        <div className="text-xs text-gray-500 mt-2">Stripe Account ID: {stripeAccountId}</div>
      )}
      {error && <div className="text-red-600 mt-2">{error}</div>}
    </div>
  );
}

export default StripeConnection; 