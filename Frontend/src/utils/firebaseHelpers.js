import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

export const getCompanyEmail = async (foretagId) => {
  try {
    const docRef = doc(db, 'foretagsProfil', foretagId); // colecția ta de firme
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return docSnap.data().email || ''; // preia emailul firmei
    } else {
      console.warn('Company profile not found for id:', foretagId);
      return '';
    }
  } catch (error) {
    console.error('Error fetching company email:', error);
    return '';
  }
};
