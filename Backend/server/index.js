/**
 * Firebase Cloud Functions Implementation (REFERENCE ONLY)
 * 
 * ⚠️ VIKTIGT: Denna fil är endast för referens och används INTE i produktion.
 * 
 * BokaRent använder istället en separat Express.js server (../server.js) 
 * som deployas till Railway/Heroku/VPS för bättre kontroll och flexibilitet.
 * 
 * Om du vill migrera till Cloud Functions i framtiden kan denna fil 
 * användas som utgångspunkt.
 */

const functions = require('firebase-functions');
const stripe = require('stripe')(functions.config().stripe.secret_key);
const admin = require('firebase-admin');
const express = require('express');
const cors = require('cors');
const Stripe = require('stripe');
const bodyParser = require('body-parser');

admin.initializeApp();

// ⚠️ DEPRECATED: Use Express API /api/payments/create-intent instead
// exports.createPaymentIntent = functions.https.onCall(async (data, context) => {
//   try {
//     // Lägg till autentiseringskontroll
//     if (!context.auth) {
//       throw new functions.https.HttpsError('unauthenticated', 'Användaren måste vara inloggad');
//     }

//     const { amount, currency = 'sek', serviceId } = data;
    
//     // Validera amount
//     if (!amount || amount < 100 || amount > 100000) {
//       throw new functions.https.HttpsError('invalid-argument', 'Ogiltigt belopp (100-100000 öre)');
//     }

//     // Verifiera att tjänsten finns
//     if (serviceId) {
//       const serviceDoc = await admin.firestore().collection('foretagTjanster').doc(serviceId).get();
//       if (!serviceDoc.exists) {
//         throw new functions.https.HttpsError('not-found', 'Tjänsten finns inte');
//       }
//     }

//     const paymentIntent = await stripe.paymentIntents.create({
//       amount,
//       currency,
//       metadata: {
//         userId: context.auth.uid,
//         serviceId: serviceId || ''
//       }
//     });
    
//     return { clientSecret: paymentIntent.client_secret };
//   } catch (error) {
//     console.error('Error creating payment intent:', error);
//     if (error instanceof functions.https.HttpsError) {
//       throw error;
//     }
//     throw new functions.https.HttpsError('internal', 'Kunde inte skapa betalning');
//   }
// });

// ⚠️ DEPRECATED: Use Express API /api/bookings instead  
// exports.bokaTjanst = functions.https.onCall(async (data, context) => {
//   try {
//     // Auth check
//     if (!context.auth) {
//       throw new functions.https.HttpsError('unauthenticated', 'Användaren måste vara inloggad');
//     }

//     const { serviceId, bookingDetails } = data;
    
//     // Validera input
//     if (!serviceId || !bookingDetails || !bookingDetails.datum || !bookingDetails.tid) {
//       throw new functions.https.HttpsError('invalid-argument', 'ServiceId, datum och tid krävs');
//     }

//     // Kontrollera att tjänsten finns och är tillgänglig
//     const serviceDoc = await admin.firestore().collection('foretagTjanster').doc(serviceId).get();
//     if (!serviceDoc.exists) {
//       throw new functions.https.HttpsError('not-found', 'Tjänsten finns inte');
//     }

//     // Kontrollera dubbelbokning
//     const existingBooking = await admin.firestore()
//       .collection('bookings')
//       .where('serviceId', '==', serviceId)
//       .where('datum', '==', bookingDetails.datum)
//       .where('tid', '==', bookingDetails.tid)
//       .where('status', '!=', 'cancelled')
//       .get();

//     if (!existingBooking.empty) {
//       throw new functions.https.HttpsError('already-exists', 'Tiden är redan bokad');
//     }

//     // Spara bokning i Firestore
//     const booking = {
//       serviceId,
//       userId: context.auth.uid,
//       ...bookingDetails,
//       createdAt: admin.firestore.FieldValue.serverTimestamp(),
//       status: 'pending'
//     };

//     const docRef = await admin.firestore().collection('bookings').add(booking);
    
//     return { 
//       success: true, 
//       bookingId: docRef.id 
//     };
//   } catch (error) {
//     console.error('Fel i bokaTjanst:', error);
//     if (error instanceof functions.https.HttpsError) {
//       throw error;
//     }
//     throw new functions.https.HttpsError('internal', 'Bokning misslyckades');
//   }
// });

// Ny funktion för att bekräfta bokning
exports.bekraftaBokning = functions.https.onCall(async (data, context) => {
  try {
    if (!context.auth) {
      throw new functions.https.HttpsError('unauthenticated', 'Användaren måste vara inloggad');
    }

    const { bookingId } = data;
    
    await admin.firestore().collection('bookings').doc(bookingId).update({
      status: 'confirmed',
      confirmedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return { success: true };
  } catch (error) {
    console.error('Fel vid bekräftelse:', error);
    throw new functions.https.HttpsError('internal', 'Kunde inte bekräfta bokning');
  }
});

// Skapa Stripe Connected Account och onboarding-länk
exports.createStripeAccountLink = functions.https.onCall(async (data, context) => {
  const { userId, email } = data;
  if (!userId || !email) {
    throw new functions.https.HttpsError('invalid-argument', 'userId och email krävs');
  }

  try {
    // 1. Hämta företagsprofil från Firestore
    const foretagRef = admin.firestore().collection('foretagsProfil').doc(userId);
    const foretagSnap = await foretagRef.get();
    let foretagData = foretagSnap.exists ? foretagSnap.data() : {};

    let accountId = foretagData.stripeAccountId;
    // 2. Skapa Stripe Connected Account om det inte finns
    if (!accountId) {
      const account = await stripe.accounts.create({
        type: 'express',
        email,
        business_type: 'company',
        capabilities: { transfers: { requested: true }, card_payments: { requested: true } }
      });
      accountId = account.id;
      // Spara direkt i Firestore
      await foretagRef.set({ stripeAccountId: accountId }, { merge: true });
    }

    // 3. Skapa onboarding-länk
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: process.env.STRIPE_ONBOARD_REFRESH_URL || 'http://localhost:3000/foretag/stripe-onboarding',
      return_url: process.env.STRIPE_ONBOARD_RETURN_URL || 'http://localhost:3000/foretag/stripe-onboarding/callback',
      type: 'account_onboarding',
    });

    return { url: accountLink.url };
  } catch (err) {
    console.error('Stripe onboarding error:', err);
    throw new functions.https.HttpsError('internal', 'Kunde inte skapa onboarding-länk');
  }
});

// ⚠️ DEPRECATED: Use Express API /api/payments/create-checkout-session instead
// Skapa Stripe Checkout-session/PaymentIntent med Connect
// exports.createCheckoutSession = functions.https.onCall(async (data, context) => {
//   const { amount, stripeAccountId, platformFeeAmount, currency = 'sek', metadata = {} } = data;
//   if (!amount || !stripeAccountId || !platformFeeAmount) {
//     throw new functions.https.HttpsError('invalid-argument', 'amount, stripeAccountId och platformFeeAmount krävs');
//   }
//   try {
//     // Skapa PaymentIntent med Connect
//     const paymentIntent = await stripe.paymentIntents.create({
//       amount: Math.round(amount),
//       currency,
//       application_fee_amount: Math.round(platformFeeAmount),
//       transfer_data: {
//         destination: stripeAccountId
//       },
//       metadata
//     });
//     return { clientSecret: paymentIntent.client_secret, paymentId: paymentIntent.id };
//   } catch (err) {
//     console.error('Stripe PaymentIntent error:', err);
//     throw new functions.https.HttpsError('internal', 'Kunde inte skapa betalning');
//   }
// });