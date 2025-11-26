// Centraliserad felhantering för Firebase Auth och andra fel
import { warn, error as loggerError } from './logger';

// Firebase Auth felmeddelanden på svenska
export const getFirebaseAuthErrorMessage = (error) => {
  switch (error.code) {
    // Inloggningsfel
    case 'auth/user-not-found':
      return 'Ingen användare hittades med denna e-postadress';
    case 'auth/wrong-password':
      return 'Felaktigt lösenord';
    case 'auth/invalid-email':
      return 'Ogiltig e-postadress';
    case 'auth/user-disabled':
      return 'Kontot har blivit inaktiverat';
    case 'auth/too-many-requests':
      return 'För många inloggningsförsök. Försök igen senare.';
    case 'auth/invalid-credential':
      return 'Ogiltiga inloggningsuppgifter';
    
    // Registreringsfel
    case 'auth/email-already-in-use':
      return 'E-postadressen är redan registrerad';
    case 'auth/weak-password':
      return 'Lösenordet är för svagt';
    case 'auth/operation-not-allowed':
      return 'Kontot är inte aktiverat för denna operation';
    
    // Nätverksfel
    case 'auth/network-request-failed':
      return 'Nätverksfel. Kontrollera din internetanslutning.';
    case 'auth/timeout':
      return 'Begäran tog för lång tid. Försök igen.';
    
    // Generiska fel
    default:
      return error.message || 'Ett oväntat fel uppstod. Försök igen.';
  }
};

// Firestore felmeddelanden
export const getFirestoreErrorMessage = (error) => {
  switch (error.code) {
    case 'permission-denied':
      return 'Du har inte behörighet att utföra denna åtgärd';
    case 'not-found':
      return 'Den begärda informationen kunde inte hittas';
    case 'already-exists':
      return 'Informationen finns redan';
    case 'resource-exhausted':
      return 'För många förfrågningar. Försök igen senare.';
    case 'failed-precondition':
      return 'Åtgärden kunde inte utföras just nu';
    case 'aborted':
      return 'Åtgärden avbröts. Försök igen.';
    case 'out-of-range':
      return 'Ogiltigt värde angett';
    case 'unimplemented':
      return 'Denna funktion är inte tillgänglig än';
    case 'internal':
      return 'Ett internt fel uppstod. Försök igen.';
    case 'unavailable':
      return 'Tjänsten är inte tillgänglig just nu';
    case 'data-loss':
      return 'Dataförlust upptäckt';
    default:
      return error.message || 'Ett databasfel uppstod. Försök igen.';
  }
};

// Storage felmeddelanden
export const getStorageErrorMessage = (error) => {
  switch (error.code) {
    case 'storage/object-not-found':
      return 'Filen kunde inte hittas';
    case 'storage/bucket-not-found':
      return 'Storage-bucket hittades inte';
    case 'storage/project-not-found':
      return 'Projektet hittades inte';
    case 'storage/quota-exceeded':
      return 'Lagringsutrymmet är fullt';
    case 'storage/unauthenticated':
      return 'Du måste logga in för att ladda upp filer';
    case 'storage/unauthorized':
      return 'Du har inte behörighet att ladda upp filer';
    case 'storage/retry-limit-exceeded':
      return 'För många försök. Vänta och försök igen.';
    case 'storage/invalid-checksum':
      return 'Filen är skadad. Försök igen.';
    case 'storage/canceled':
      return 'Uppladdningen avbröts';
    case 'storage/invalid-event-name':
      return 'Ogiltigt händelsenamn';
    case 'storage/invalid-url':
      return 'Ogiltig URL';
    case 'storage/invalid-argument':
      return 'Ogiltigt argument';
    case 'storage/no-default-bucket':
      return 'Ingen standard storage-bucket konfigurerad';
    case 'storage/cannot-slice-blob':
      return 'Filen kunde inte bearbetas';
    case 'storage/server-file-wrong-size':
      return 'Filstorleken matchar inte förväntad storlek';
    default:
      return error.message || 'Ett fel uppstod vid filhantering. Försök igen.';
  }
};

// Allmän felhantering som avgör vilket system felet kommer från
export const getErrorMessage = (error) => {
  if (!error) return 'Ett okänt fel uppstod';
  
  // Firebase Auth fel
  if (error.code && error.code.startsWith('auth/')) {
    return getFirebaseAuthErrorMessage(error);
  }
  
  // Firestore fel
  if (error.code && (
    error.code.includes('permission-denied') ||
    error.code.includes('not-found') ||
    error.code.includes('already-exists') ||
    error.code.includes('resource-exhausted')
  )) {
    return getFirestoreErrorMessage(error);
  }
  
  // Storage fel
  if (error.code && error.code.startsWith('storage/')) {
    return getStorageErrorMessage(error);
  }
  
  // Nätverksfel
  if (error.name === 'NetworkError' || error.message?.includes('network')) {
    return 'Nätverksfel. Kontrollera din internetanslutning.';
  }
  
  // Validationsfel (våra egna)
  if (typeof error === 'string') {
    return error;
  }
  
  // Fallback till originalmeddelande eller generiskt meddelande
  return error.message || 'Ett oväntat fel uppstod. Försök igen.';
};

// Hjälpfunktion för att logga fel (för debugging)
export const logError = (error, context = '') => {
  loggerError('ErrorMessages', `Error${context ? ` - ${context}` : ''}`, {
    code: error.code,
    message: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString()
  });
};

// Hjälpfunktion för att skapa strukturerade fel
export const createError = (code, message, details = {}) => {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  return error;
}; 