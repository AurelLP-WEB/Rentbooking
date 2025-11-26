// src/hooks/useForetag.js
import { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

export default function useCompany(foretagsNamn) {
  const [info, setInfo] = useState(null);
  const [services, setServices] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!foretagsNamn) {
      setLoading(false);
      setError(null);
      return;
    }
    
    setLoading(true);
    setError(null);
    let unsubProf, unsubServ, unsubRev;

    try {
      // Lyssna på profil
      const qProf = query(
        collection(db, 'foretagsProfil'),
        where('foretagsNamn', '==', foretagsNamn)
      );
      unsubProf = onSnapshot(
        qProf,
        snap => {
          if (!snap.empty) {
            setInfo(snap.docs[0].data());
            setError(null);
          } else {
            setError('Företag hittades inte');
            setInfo(null);
          }
          setLoading(false);
        },
        err => {
          console.error('Fel vid profil-lyssning:', err);
          setError('Kunde inte hämta företagsinformation');
          setLoading(false);
          
          // Handle specific permission errors
          if (err.code === 'permission-denied') {
            console.warn('Permission denied for foretagsProfil - may need authentication');
          }
        }
      );

      // Lyssna på tjänster - använd 'foretagTjanster' collection
      const qServ = query(
        collection(db, 'foretagTjanster'),
        where('foretagsNamn', '==', foretagsNamn)
      );
      unsubServ = onSnapshot(
        qServ,
        snap => {
          setServices(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        },
        err => {
          console.error('Fel vid tjänster-lyssning:', err);
          setServices([]);
          
          // Handle specific permission errors
          if (err.code === 'permission-denied') {
            console.warn('Permission denied for services - may need authentication');
          }
        }
      );

      // Lyssna på recensioner
      const qRev = query(
        collection(db, 'recensioner'),
        where('foretagsNamn', '==', foretagsNamn)
      );
      unsubRev = onSnapshot(
        qRev,
        snap => {
          setReviews(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        },
        err => {
          console.error('Fel vid recensioner-lyssning:', err);
          setReviews([]);
          
          // Handle specific permission errors
          if (err.code === 'permission-denied') {
            console.warn('Permission denied for betyg - may need authentication');
          }
        }
      );

    } catch (err) {
      console.error('Fel vid initiering:', err);
      setError('Kunde inte initiera företagshämtning');
      setLoading(false);
    }

    // Cleanup
    return () => {
      unsubProf?.();
      unsubServ?.();
      unsubRev?.();
    };
  }, [foretagsNamn]);

  // Beräknade värden
  const averageRating = reviews.length > 0 
    ? reviews.reduce((sum, review) => sum + (review.stjärnor || 0), 0) / reviews.length 
    : 0;

  const totalReviews = reviews.length;

  return { 
    info, 
    services, 
    reviews, 
    loading, 
    error,
    averageRating: Math.round(averageRating * 10) / 10,
    totalReviews
  };
}
