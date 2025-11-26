import React, { useEffect, useState } from 'react';
import StripeOnboarding from '../components/company/StripeOnboarding';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import LoadingSpinner from '../components/LoadingSpinner';

export default function ForetagStripeOnboardingCallback() {
  const [done, setDone] = useState(false);
  const [validating, setValidating] = useState(true);
  const [validationError, setValidationError] = useState('');
  const [stripeAccountId, setStripeAccountId] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const { user, userProfile } = useAuth();

  useEffect(() => {
    const validateCallback = async () => {
      try {
        // 1. Kontrollera autentisering
        if (!user || !userProfile) {
          console.warn('Stripe callback: Ingen autentiserad användare');
          navigate('/foretag-auth', { replace: true });
          return;
        }

        // 2. Kontrollera att användaren är företag
        if (userProfile.roll !== 'foretag') {
          console.warn('Stripe callback: Användare är inte företag', { userId: user.uid, roll: userProfile.roll });
          navigate('/unauthorized', { replace: true });
          return;
        }

        // 3. Hämta och validera URL-parametrar från Stripe
        const urlParams = new URLSearchParams(location.search);
        const state = urlParams.get('state');
        const account = urlParams.get('account');
        
        // 3.1. Validera state-parameter mot sparad state
        const savedState = localStorage.getItem('stripe_onboarding_state');
        if (state && savedState && state !== savedState) {
          setValidationError('Säkerhetsfiasko: Ogiltig onboarding-session. Vänligen starta processen igen.');
          localStorage.removeItem('stripe_onboarding_state');
          await logCallbackAttempt({
            userId: user.uid,
            userEmail: user.email,
            error: 'State parameter mismatch',
            expectedState: savedState,
            receivedState: state,
            timestamp: new Date().toISOString(),
            success: false
          });
          return;
        }
        
        // 3.2. Rensa sparad state efter framgångsrik validering
        if (savedState) {
          localStorage.removeItem('stripe_onboarding_state');
        }
        
        // 4. Logga callback-försök för säkerhet
        await logCallbackAttempt({
          userId: user.uid,
          userEmail: user.email,
          stripeAccount: account,
          stripeState: state,
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          success: true
        });

        // 5. Kontrollera att Stripe-konto finns i vår databas
        const foretagRef = doc(db, 'foretagsProfil', user.uid);
        const foretagSnap = await foretagRef.get();
        const foretagData = foretagSnap.data();

        if (!foretagData?.stripeAccountId) {
          setValidationError('Ingen Stripe-kontoinformation hittades. Vänligen starta onboarding-processen igen.');
          await logCallbackAttempt({
            userId: user.uid,
            userEmail: user.email,
            error: 'No Stripe account in database',
            timestamp: new Date().toISOString(),
            success: false
          });
          return;
        }

        // 6. Om account-parameter finns, validera att den matchar vårt sparade konto
        if (account && account !== foretagData.stripeAccountId) {
          setValidationError('Säkerhetsfiasko: Stripe-konto matchar inte förväntad konfiguration.');
          await logCallbackAttempt({
            userId: user.uid,
            userEmail: user.email,
            error: 'Account ID mismatch',
            expectedAccount: foretagData.stripeAccountId,
            receivedAccount: account,
            timestamp: new Date().toISOString(),
            success: false
          });
          return;
        }

        setStripeAccountId(foretagData.stripeAccountId);
        setValidating(false);
        
        // 7. Efter framgångsrik validering, visa status och navigera ev. vidare
        setTimeout(() => setDone(true), 2000);

      } catch (error) {
        console.error('Stripe callback validation error:', error);
        setValidationError('Ett tekniskt fel uppstod vid validering av Stripe-återanslutning.');
        
        // Logga fel
        if (user) {
          await logCallbackAttempt({
            userId: user.uid,
            userEmail: user.email,
            error: error.message,
            timestamp: new Date().toISOString(),
            success: false
          });
        }
      }
    };

    validateCallback();
  }, [user, userProfile, location.search, navigate]);

  // Funktion för säkerhetsloggning
  const logCallbackAttempt = async (logData) => {
    try {
      const logRef = doc(db, 'securityLogs', `stripe_callback_${Date.now()}_${user?.uid || 'unknown'}`);
      await setDoc(logRef, {
        ...logData,
        type: 'stripe_onboarding_callback',
        serverTimestamp: serverTimestamp()
      });
    } catch (error) {
      console.error('Failed to log callback attempt:', error);
    }
  };

  // Visa laddning under validering
  if (validating) {
    return (
      <div className="max-w-xl mx-auto py-10">
        <div className="text-center">
          <LoadingSpinner size="large" text="Validerar Stripe-återanslutning..." />
        </div>
      </div>
    );
  }

  // Visa fel om validering misslyckades
  if (validationError) {
    return (
      <div className="max-w-xl mx-auto py-10">
        <h1 className="text-2xl font-bold mb-6 text-red-600">Säkerhetsvarning</h1>
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
          <p className="text-red-800 mb-4">{validationError}</p>
          <div className="space-y-2">
            <button
              onClick={() => navigate('/foretag/panel')}
              className="w-full px-6 py-3 bg-gray-600 text-white rounded-xl font-semibold hover:bg-gray-700 transition"
            >
              Tillbaka till företagspanel
            </button>
            <button
              onClick={() => window.location.reload()}
              className="w-full px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition"
            >
              Försök igen
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto py-10">
      <h1 className="text-2xl font-bold mb-6">Stripe-anslutning</h1>
      <div className="bg-white rounded-xl shadow p-6 mb-6">
        <p className="mb-4">Stripe-onboarding är nu klar. Status uppdateras automatiskt nedan.</p>
        {stripeAccountId && (
          <div className="text-xs text-gray-500 mb-4">
            Verifierat Stripe-konto: {stripeAccountId}
          </div>
        )}
        <StripeOnboarding />
        {done && (
          <button
            className="mt-6 px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition"
            onClick={() => navigate('/foretag/panel')}
          >
            Tillbaka till företagspanel
          </button>
        )}
      </div>
    </div>
  );
} 