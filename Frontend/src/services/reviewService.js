import { 
  collection, 
  addDoc, 
  updateDoc, 
  doc, 
  query, 
  where, 
  orderBy,
  limit,
  startAfter,
  onSnapshot, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase';
import { getErrorMessage } from '../utils/errorMessages';

/**
 * Service för att hantera recensioner med centraliserad validering och felhantering
 */

// Validering av recensionsdata
export const validateReviewData = (reviewData) => {
  const errors = [];

  if (!reviewData.betyg || typeof reviewData.betyg !== 'number') {
    errors.push('Betyg är obligatoriskt och måste vara ett nummer');
  } else if (reviewData.betyg < 1 || reviewData.betyg > 5) {
    errors.push('Betyg måste vara mellan 1-5');
  }

  if (!reviewData.kommentar || typeof reviewData.kommentar !== 'string') {
    errors.push('Kommentar är obligatorisk');
  } else {
    const trimmedComment = reviewData.kommentar.trim();
    if (trimmedComment.length < 10) {
      errors.push('Kommentaren måste vara minst 10 tecken');
    } else if (trimmedComment.length > 500) {
      errors.push('Kommentaren får max vara 500 tecken');
    }
  }

  if (!reviewData.kundId || typeof reviewData.kundId !== 'string') {
    errors.push('Kund-ID är obligatoriskt');
  }

  if (!reviewData.foretagsID || typeof reviewData.foretagsID !== 'string') {
    errors.push('Företags-ID är obligatoriskt');
  }

  if (!reviewData.kundNamn || typeof reviewData.kundNamn !== 'string') {
    errors.push('Kundnamn är obligatoriskt');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

// Validering av företagssvar
export const validateCompanyReply = (replyText) => {
  const errors = [];

  if (!replyText || typeof replyText !== 'string') {
    errors.push('Svar är obligatoriskt');
  } else {
    const trimmedReply = replyText.trim();
    if (trimmedReply.length < 5) {
      errors.push('Svaret måste vara minst 5 tecken');
    } else if (trimmedReply.length > 1000) {
      errors.push('Svaret får max vara 1000 tecken');
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Skapa en ny recension
 */
export const createReview = async (reviewData) => {
  try {
    // Validera data
    const validation = validateReviewData(reviewData);
    if (!validation.isValid) {
      throw new Error(`Valideringsfel: ${validation.errors.join(', ')}`);
    }

    // Förbered data för Firestore
    const dataToSave = {
      bookingId: reviewData.bookingId,
      kundId: reviewData.kundId,
      kundNamn: reviewData.kundNamn,
      foretagsID: reviewData.foretagsID,
      foretagsNamn: reviewData.foretagsNamn,
      tjanst: reviewData.tjanst,
      betyg: reviewData.betyg,
      kommentar: reviewData.kommentar.trim(),
      datum: serverTimestamp(),
      createdAt: serverTimestamp(),
      status: 'published',
      modererad: false
    };

    // Spara i Firestore
    const docRef = await addDoc(collection(db, 'recensioner'), dataToSave);
    
    return {
      success: true,
      reviewId: docRef.id,
      message: 'Recension skapad framgångsrikt'
    };

  } catch (error) {
    console.error('Fel vid skapande av recension:', error);
    return {
      success: false,
      error: getErrorMessage(error),
      message: 'Kunde inte skapa recension'
    };
  }
};

/**
 * Lägg till företagssvar på recension
 */
export const addCompanyReply = async (reviewId, replyData) => {
  try {
    // Validera svarstext
    const validation = validateCompanyReply(replyData.replyText);
    if (!validation.isValid) {
      throw new Error(`Valideringsfel: ${validation.errors.join(', ')}`);
    }

    // Uppdatera recensionen med svar
    await updateDoc(doc(db, 'recensioner', reviewId), {
      foretagsSvar: replyData.replyText.trim(),
      svarDatum: serverTimestamp(),
      svaratAv: replyData.companyName || 'Företag'
    });

    return {
      success: true,
      message: 'Svar skickat framgångsrikt'
    };

  } catch (error) {
    console.error('Fel vid svar på recension:', error);
    return {
      success: false,
      error: getErrorMessage(error),
      message: 'Kunde inte skicka svar'
    };
  }
};

/**
 * Lyssna på recensioner för ett specifikt företag
 */
export const subscribeToCompanyReviews = (companyId, callback, onError) => {
  try {
    const q = query(
      collection(db, 'recensioner'),
      where('foretagsID', '==', companyId)
    );

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const reviews = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          datum: doc.data().datum?.toDate?.() || new Date(doc.data().createdAt)
        }));
        
        // Sortera efter datum, nyast först
        reviews.sort((a, b) => b.datum - a.datum);
        
        callback(reviews);
      }, 
      (error) => {
        console.error('Fel vid hämtning av recensioner:', error);
        if (onError) {
          onError(getErrorMessage(error));
        }
      }
    );

    return unsubscribe;

  } catch (error) {
    console.error('Fel vid prenumeration på recensioner:', error);
    if (onError) {
      onError(getErrorMessage(error));
    }
    return () => {}; // Returnera tom unsubscribe-funktion
  }
};

/**
 * Lyssna på alla recensioner (för admin) - med paginering
 */
export const subscribeToAllReviews = (callback, onError, options = {}) => {
  try {
    const { limit: pageLimit = 50, startAfterDoc = null } = options;
    
    let q = query(
      collection(db, 'recensioner'),
      orderBy('datum', 'desc'),
      limit(pageLimit)
    );

    // Lägg till startAfter för paginering
    if (startAfterDoc) {
      q = query(
        collection(db, 'recensioner'),
        orderBy('datum', 'desc'),
        startAfter(startAfterDoc),
        limit(pageLimit)
      );
    }

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const reviews = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          datum: doc.data().datum?.toDate?.() || new Date(doc.data().createdAt),
          _doc: doc // Behåll document reference för paginering
        }));
        
        callback(reviews);
      }, 
      (error) => {
        console.error('Fel vid hämtning av alla recensioner:', error);
        if (onError) {
          onError(getErrorMessage(error));
        }
      }
    );

    return unsubscribe;

  } catch (error) {
    console.error('Fel vid prenumeration på alla recensioner:', error);
    if (onError) {
      onError(getErrorMessage(error));
    }
    return () => {}; // Returnera tom unsubscribe-funktion
  }
};

/**
 * Lyssna på alla recensioner (för admin) - original version för bakåtkompatibilitet
 */
export const subscribeToAllReviewsLegacy = (callback, onError) => {
  try {
    const q = query(
      collection(db, 'recensioner'),
      orderBy('datum', 'desc'),
      limit(100) // Begränsa till 100 för att undvika prestanda problem
    );

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const reviews = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          datum: doc.data().datum?.toDate?.() || new Date(doc.data().createdAt)
        }));
        
        callback(reviews);
      }, 
      (error) => {
        console.error('Fel vid hämtning av alla recensioner:', error);
        if (onError) {
          onError(getErrorMessage(error));
        }
      }
    );

    return unsubscribe;

  } catch (error) {
    console.error('Fel vid prenumeration på alla recensioner:', error);
    if (onError) {
      onError(getErrorMessage(error));
    }
    return () => {}; // Returnera tom unsubscribe-funktion
  }
};

/**
 * Hjälpfunktion för att beräkna genomsnittligt betyg
 */
export const calculateAverageRating = (reviews) => {
  if (!reviews || reviews.length === 0) {
    return { average: 0, count: 0 };
  }

  const validReviews = reviews.filter(review => 
    review.betyg && typeof review.betyg === 'number' && 
    review.betyg >= 1 && review.betyg <= 5
  );

  if (validReviews.length === 0) {
    return { average: 0, count: 0 };
  }

  const sum = validReviews.reduce((total, review) => total + review.betyg, 0);
  const average = sum / validReviews.length;

  return {
    average: Math.round(average * 10) / 10, // Avrunda till 1 decimal
    count: validReviews.length
  };
};

/**
 * Hjälpfunktion för att formatera datum
 */
export const formatReviewDate = (date) => {
  if (!date) return '';
  
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  } catch (error) {
    console.error('Fel vid formatering av datum:', error);
    return '';
  }
}; 