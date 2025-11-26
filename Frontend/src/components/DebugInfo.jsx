import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthProvider';
import useNotifications from '../hooks/useNotifications';

import { useKundvagn, useCartStats } from '../context/KundvagnContext';
import { getFirebaseStatus } from '../firebase';

const DebugInfo = () => {
  const { user, userProfile } = useAuth();
  const { error: notificationError } = useNotifications();
  const { items, totalItems, totalPrice } = useKundvagn();
  const cartStats = useCartStats();
  const [firebaseStatus, setFirebaseStatus] = useState(null);
  const [showDebug, setShowDebug] = useState(false);

  useEffect(() => {
    const status = getFirebaseStatus();
    setFirebaseStatus(status);
  }, []);

  // Endast visa i utvecklingsläge
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return (
    <>
      {/* Debug-knapp */}
      <button
        onClick={() => setShowDebug(!showDebug)}
        className="fixed bottom-4 left-4 bg-gray-800 text-white px-3 py-2 rounded-lg text-xs z-50"
        title="Växla felsökningsinformation"
      >
        🐛 Felsök
      </button>

      {/* Debug-panel */}
      {showDebug && (
        <div className="fixed bottom-16 left-4 bg-white border border-gray-300 rounded-lg p-4 max-w-sm text-xs z-50 shadow-lg">
          <h3 className="font-bold mb-2">Felsökningsinformation</h3>

          <div className="space-y-2">
            <div>
              <strong>Användare:</strong> {user ? 'Inloggad' : 'Inte inloggad'}
            </div>

            {userProfile && (
              <div>
                <strong>Roll:</strong> {userProfile.roll || 'Okänd'}
              </div>
            )}

            <div>
              <strong>Firebase-status:</strong> {firebaseStatus?.connected ? '✅ Ansluten' : '❌ Frånkopplad'}
            </div>

            <div>
              <strong>Kundvagn:</strong> {totalItems} objekt ({cartStats.itemCount} totalt)
            </div>

            <div>
              <strong>Kundvagnspris:</strong> {totalPrice} kr
            </div>

            {notificationError && (
              <div className="text-red-600">
                <strong>Notifikationsfel:</strong> {notificationError}
              </div>
            )}

            <div>
              <strong>Miljö:</strong> {process.env.NODE_ENV === 'development' ? 'Utveckling' : process.env.NODE_ENV === 'production' ? 'Produktion' : process.env.NODE_ENV}
            </div>
          </div>

          <button
            onClick={() => setShowDebug(false)}
            className="mt-2 text-gray-500 hover:text-gray-700"
          >
            Stäng
          </button>
        </div>
      )}
    </>
  );
};

export default DebugInfo; 