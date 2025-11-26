import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import { useAuthSession } from '../../hooks/useAuthSession';
import { debug, warn, error as logError } from '../../utils/logger';
import notificationManager from '../../utils/notificationManager';

// Auth states
const AUTH_STATES = {
  LOADING: 'loading',
  AUTHENTICATED: 'authenticated',
  UNAUTHENTICATED: 'unauthenticated',
  ERROR: 'error'
};

// Skapa AuthContext med enhanced session funktioner
const AuthContext = createContext({
  user: null,
  loading: true,
  error: null,
  authState: AUTH_STATES.LOADING,
  sessionState: null,
  isAuthenticated: false,
  isOnline: true,
  isTokenValid: false,
  isOfflineMode: false,
  signUp: async () => {},
  signIn: async () => {},
  signInWithGoogle: async () => {},
  logOut: async () => {},
  resetPassword: async () => {},
  clearError: () => {},
  // Enhanced session funktioner
  refreshToken: async () => {},
  validateToken: async () => {},
  getToken: async () => {},
  sessionError: null
});

// AuthProvider komponent - enhanced med session hantering
export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Använd vår förbättrade session hook
  const {
    user,
    sessionState,
    isAuthenticated,
    isOnline,
    sessionError,
    isTokenValid,
    isOfflineMode,
    refreshToken,
    validateToken,
    getToken,
    SESSION_STATES
  } = useAuthSession();

  // Mappa session states till auth states för bakåtkompatibilitet
  const authState = useMemo(() => {
    switch (sessionState) {
      case SESSION_STATES.INITIALIZING:
        return AUTH_STATES.LOADING;
      case SESSION_STATES.AUTHENTICATED:
      case SESSION_STATES.OFFLINE_MODE:
        return AUTH_STATES.AUTHENTICATED;
      case SESSION_STATES.UNAUTHENTICATED:
      case SESSION_STATES.SESSION_EXPIRED:
        return AUTH_STATES.UNAUTHENTICATED;
      case SESSION_STATES.TOKEN_EXPIRED:
        return AUTH_STATES.ERROR;
      default:
        return AUTH_STATES.LOADING;
    }
  }, [sessionState, SESSION_STATES]);

  // Uppdatera loading state baserat på session state
  useEffect(() => {
    const isLoadingState = sessionState === SESSION_STATES.INITIALIZING ||
                          sessionState === SESSION_STATES.REFRESHING_TOKEN;
    setLoading(isLoadingState);
  }, [sessionState, SESSION_STATES]);

  // Hantera session errors
  useEffect(() => {
    if (sessionError) {
      setError(sessionError);
    }
  }, [sessionError]);

  // 🔔 ENHANCED: Initialize notification manager för authenticated users
  useEffect(() => {
    const initializeNotifications = async () => {
      if (isAuthenticated && user) {
        try {
          // Initialisera notification manager
          await notificationManager.initialize();
          
          // Starta real-time sync
          notificationManager.startRealtimeSync();
          
          // Begär permission efter en kort delay för bättre UX
          setTimeout(() => {
            notificationManager.requestPermission();
          }, 3000);
          
          debug('🔔 Notification manager initialized for user:', user.uid);
        } catch (error) {
          warn('Failed to initialize notification manager:', error);
        }
      } else if (!isAuthenticated) {
        // Cleanup när användaren loggar ut
        notificationManager.cleanup();
        debug('🔔 Notification manager cleaned up');
      }
    };

    initializeNotifications();
  }, [isAuthenticated, user]);

  // Registrera ny användare
  const signUp = async (email, password, extraData = {}) => {
    setLoading(true);
    setError(null);
    try {
      const { user: firebaseUser } = await createUserWithEmailAndPassword(auth, email, password);
      
      if (extraData.name) {
        await updateProfile(firebaseUser, { displayName: extraData.name });
      }
      
      // Skapa grundläggande användardokument
      await setDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: extraData.name || '',
        email: firebaseUser.email,
        photoURL: firebaseUser.photoURL || '',
        roll: extraData.roll || 'kund',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
        verified: extraData.roll === 'foretag' ? false : true,
        emailVerified: firebaseUser.emailVerified || false,
        ...extraData
      });
      
      return firebaseUser;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Logga in
  const signIn = async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const { user: firebaseUser } = await signInWithEmailAndPassword(auth, email, password);
      return firebaseUser;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Logga in med Google
  const signInWithGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const { user: firebaseUser } = await signInWithPopup(auth, provider);
      return firebaseUser;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Logga ut
  const logOut = async () => {
    setLoading(true);
    setError(null);
    try {
      await signOut(auth);
      // Session state hanteras av useAuthSession hook
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Återställ lösenord
  const resetPassword = async (email) => {
    setLoading(true);
    setError(null);
    try {
      await sendPasswordResetEmail(auth, email);
      return true;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Rensa fel
  const clearError = useCallback(() => setError(null), []);

  // Memoized context value med enhanced session funktioner
  const contextValue = useMemo(() => ({
    user,
    loading,
    error,
    authState,
    sessionState,
    isAuthenticated,
    isOnline,
    isTokenValid,
    isOfflineMode,
    signUp,
    signIn,
    signInWithGoogle,
    logOut,
    resetPassword,
    clearError,
    // Enhanced session funktioner
    refreshToken,
    validateToken,
    getToken,
    sessionError
  }), [
    user, loading, error, authState, sessionState, 
    isAuthenticated, isOnline, isTokenValid, isOfflineMode,
    signUp, signIn, signInWithGoogle, logOut, resetPassword, clearError,
    refreshToken, validateToken, getToken, sessionError
  ]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

// useAuth hook
export function useAuth() {
  const context = useContext(AuthContext);
  
  if (!context) {
    throw new Error('useAuth måste användas inom en AuthProvider');
  }

  return context;
}

export { AUTH_STATES };
export default AuthContext; 