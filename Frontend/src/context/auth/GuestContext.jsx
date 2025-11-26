import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';

// Gäst konstanter
const GUEST_STORAGE_KEY = 'bokarent-guest-mode';
const GUEST_SESSION_KEY = 'bokarent-guest-session';

// GuestContext
const GuestContext = createContext({
  isGuest: false,
  guestSession: null,
  enableGuestMode: () => {},
  disableGuestMode: () => {},
  canAccessGuestFeatures: () => false,
  requiresAuthentication: () => true,
  isGuestUser: false
});

// GuestProvider komponent
export function GuestProvider({ children }) {
  const [guestMode, setGuestMode] = useState(() => {
    // Kontrollera om gästläge är aktivt från localStorage
    try {
      return localStorage.getItem(GUEST_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [guestSession, setGuestSession] = useState(() => {
    try {
      const stored = localStorage.getItem(GUEST_SESSION_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  // Aktivera gästläge
  const enableGuestMode = useCallback(() => {
    console.log('🎭 Aktiverar gästläge');
    
    const sessionData = {
      startTime: new Date().toISOString(),
      sessionId: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    setGuestMode(true);
    setGuestSession(sessionData);
    
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, 'true');
      localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(sessionData));
    } catch (error) {
      console.warn('Kunde inte spara gästläge i localStorage:', error);
    }
  }, []);

  // Inaktivera gästläge och kräv inloggning
  const disableGuestMode = useCallback(() => {
    console.log('🔐 Inaktiverar gästläge - kräver inloggning');
    
    setGuestMode(false);
    setGuestSession(null);
    
    try {
      localStorage.removeItem(GUEST_STORAGE_KEY);
      localStorage.removeItem(GUEST_SESSION_KEY);
    } catch (error) {
      console.warn('Kunde inte rensa gästläge från localStorage:', error);
    }
  }, []);

  // Kontrollera gästsession vid uppstart
  useEffect(() => {
    if (guestMode && !guestSession) {
      // Om gästläge är aktivt men ingen session finns, skapa en ny
      const sessionData = {
        startTime: new Date().toISOString(),
        sessionId: `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      };
      
      setGuestSession(sessionData);
      try {
        localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(sessionData));
      } catch (error) {
        console.warn('Kunde inte spara gästsession:', error);
      }
    }
  }, [guestMode, guestSession]);

  // Hjälpfunktioner
  const canAccessGuestFeatures = useCallback(() => {
    return guestMode;
  }, [guestMode]);

  const requiresAuthentication = useCallback(() => {
    return !guestMode; // True om inte gäst
  }, [guestMode]);

  // Beräkna session duration
  const sessionDuration = useMemo(() => {
    if (!guestSession?.startTime) return 0;
    
    try {
      const start = new Date(guestSession.startTime);
      const now = new Date();
      return Math.floor((now - start) / (1000 * 60)); // Minutes
    } catch {
      return 0;
    }
  }, [guestSession]);

  // Session cleanup efter 24 timmar
  useEffect(() => {
    if (!guestSession?.startTime) return;

    try {
      const start = new Date(guestSession.startTime);
      const now = new Date();
      const hoursElapsed = (now - start) / (1000 * 60 * 60);

      // Auto-cleanup efter 24 timmar
      if (hoursElapsed > 24) {
        console.log('🧹 Gästsession utgången, rensar automatiskt');
        disableGuestMode();
      }
    } catch (error) {
      console.warn('Fel vid kontroll av gästsession:', error);
    }
  }, [guestSession, disableGuestMode]);

  // Memoized context value
  const contextValue = useMemo(() => ({
    isGuest: guestMode,
    guestSession,
    sessionDuration,
    enableGuestMode,
    disableGuestMode,
    canAccessGuestFeatures,
    requiresAuthentication,
    isGuestUser: guestMode,
    
    // Utility functions
    getGuestDisplayName: () => 'Gäst',
    getGuestInitials: () => 'G',
    isGuestSessionValid: () => {
      if (!guestSession?.startTime) return false;
      try {
        const start = new Date(guestSession.startTime);
        const now = new Date();
        const hoursElapsed = (now - start) / (1000 * 60 * 60);
        return hoursElapsed <= 24;
      } catch {
        return false;
      }
    }
  }), [
    guestMode, 
    guestSession, 
    sessionDuration, 
    enableGuestMode, 
    disableGuestMode, 
    canAccessGuestFeatures, 
    requiresAuthentication
  ]);

  return (
    <GuestContext.Provider value={contextValue}>
      {children}
    </GuestContext.Provider>
  );
}

// useGuest hook
export function useGuest() {
  const context = useContext(GuestContext);
  
  if (!context) {
    throw new Error('useGuest måste användas inom en GuestProvider');
  }

  return context;
}

// Hook för att kombinera auth och guest state
export function useAuthOrGuest() {
  const guestContext = useGuest();
  
  return {
    ...guestContext,
    hasAccess: guestContext.isGuest, // Guest has basic access
    requiresLogin: !guestContext.isGuest,
    userType: guestContext.isGuest ? 'guest' : 'unknown'
  };
}

export default GuestContext; 