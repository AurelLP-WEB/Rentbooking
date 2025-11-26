import React, { useEffect, useState } from 'react';
import { useAuth } from '../../AuthProvider';
import { db } from '../../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export default function StripeOnboarding() {
  const { user, userProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [stripeAccountId, setStripeAccountId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchStripeStatus() {
      setLoading(true);
      setError('');
      try {
        const snap = await getDoc(doc(db, 'foretagsProfil', user.uid));
        const data = snap.data();
        if (data?.stripeAccountId) {
          setConnected(true);
          setStripeAccountId(data.stripeAccountId);
        } else {
          setConnected(false);
          setStripeAccountId('');
        }
      } catch (err) {
        setError('Kunde inte hämta Stripe-status');
      }
      setLoading(false);
    }
    if (user) fetchStripeStatus();
  }, [user]);

  const handleConnect = async () => {
  setError('');
  try {
    const apiUrl = process.env.REACT_APP_API_URL || "http://localhost:3001";
    console.log("🔍 API_URL (StripeOnboarding):", apiUrl);

    // 1) ia tokenul JWT Firebase al utilizatorului (ID token)
    if (!user) throw new Error('Du måste vara inloggad');
    const token = await user.getIdToken(); // eller getIdToken(true) för att forcera refresh

    // För debug (ta bort senare!)
    console.log('🔥 Firebase ID token (kopiera bara för test):', token);

    // 2) skapa state för säkerhet (som du redan gjorde)
    const secureState = `${user.uid}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('stripe_onboarding_state', secureState);

    // 3) skicka request med Authorization header
    const res = await fetch(`${apiUrl}/api/create-stripe-account-link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,    // <-- VIKTIGT
      },
      body: JSON.stringify({ state: secureState }),
      credentials: 'include', // hvis du också använder cookies
    });

    if (!res.ok) {
      const body = await res.json().catch(()=>null);
      throw new Error(body?.error || 'Kunde inte skapa onboarding-länk');
    }

    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    } else {
      throw new Error('Ingen onboarding-URL från servern');
    }
  } catch (err) {
    localStorage.removeItem('stripe_onboarding_state');
    setError(err.message || 'Något gick fel vid Stripe-anslutning');
  }
};


  // Lägg till villkorlig klass för bakgrundsfärg
  const containerClass = `rounded-xl shadow p-6 mb-6 ${!connected && !loading ? 'bg-red-50' : 'bg-white'}`;

  return (
    <div className={containerClass}>
      <h2 className="text-xl font-bold mb-4">Stripe-betalningar</h2>
      {loading ? (
        <div className="text-gray-500">Laddar Stripe-status...</div>
      ) : connected ? (
        <div className="text-green-700 font-semibold mb-2">Stripe-konto anslutet!</div>
      ) : (
        <>
          <div className="text-yellow-700 mb-2">Inget Stripe-konto anslutet.</div>
          <button
            onClick={handleConnect}
            className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition"
          >
            Anslut till Stripe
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