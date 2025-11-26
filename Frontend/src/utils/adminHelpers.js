// Hjälpfunktioner för admin-funktionalitet
import { ERROR_CODES } from '../constants/adminConstants';

// Felhantering för Firestore
export const getFirestoreErrorMessage = (error) => {
  switch (error.code) {
    case ERROR_CODES.PERMISSION_DENIED:
      return 'Du har inte behörighet att läsa företagsdata';
    case ERROR_CODES.UNAVAILABLE:
      return 'Tjänsten är tillfälligt otillgänglig. Försök igen senare.';
    case ERROR_CODES.FAILED_PRECONDITION:
      return 'Databasfel. Kontakta systemadministratören.';
    default:
      return 'Kunde inte ladda företag som väntar på godkännande';
  }
};

// Felhantering för godkännande
export const getApprovalErrorMessage = (error) => {
  switch (error.code) {
    case ERROR_CODES.PERMISSION_DENIED:
      return 'Du har inte behörighet att godkänna företag';
    case ERROR_CODES.UNAVAILABLE:
      return 'Tjänsten är tillfälligt otillgänglig. Försök igen senare.';
    default:
      return 'Kunde inte godkänna företaget. Försök igen.';
  }
};

// Sortera företag
export const sortCompanies = (companies, sortBy) => {
  try {
    return [...companies].sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return b.skapad.getTime() - a.skapad.getTime();
        case 'oldest':
          return a.skapad.getTime() - b.skapad.getTime();
        case 'name':
          return (a.namn || '').localeCompare(b.namn || '', 'sv-SE');
        case 'email':
          return (a.email || '').localeCompare(b.email || '', 'sv-SE');
        default:
          return 0;
      }
    });
  } catch (error) {
    console.error('Sorting error:', error);
    return companies;
  }
};

// Formatera företagsdata från Firestore
export const formatCompanyData = (doc) => {
  const data = doc.data();
  return {
    id: doc.id,
    ...data,
    skapad: data.skapad?.toDate?.() || new Date(),
    lastUpdated: data.lastUpdated?.toDate?.() || data.skapad?.toDate?.() || new Date()
  };
}; 