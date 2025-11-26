import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useAuth } from './AuthContext';

// SessionContext
const SessionContext = createContext({
  sessionInfo: {
    sessionStart: null,
    sessionDuration: 0,
    inactivityWarningShown: false,
    lastActivity: null
  },
  updateActivity: () => {},
  isActive: true
});

// SessionProvider komponent
export function SessionProvider({ 
  children, 
  enableActivityTracking = true,
  inactivityTimeout = 30 * 60 * 1000, // 30 minuter
  sessionTimeout = 24 * 60 * 60 * 1000 // 24 timmar
}) {
  const { user, isAuthenticated, logOut } = useAuth();
  const [sessionInfo, setSessionInfo] = useState({
    sessionStart: null,
    sessionDuration: 0,
    inactivityWarningShown: false,
    lastActivity: null
  });

  const inactivityTimerRef = useRef(null);
  const sessionTimerRef = useRef(null);
  const mountedRef = useRef(true);

  // Initialize session when user logs in
  useEffect(() => {
    if (user && isAuthenticated) {
      const now = Date.now();
      setSessionInfo({
        sessionStart: now,
        sessionDuration: 0,
        lastActivity: now,
        inactivityWarningShown: false
      });
    } else {
      setSessionInfo({
        sessionStart: null,
        sessionDuration: 0,
        lastActivity: null,
        inactivityWarningShown: false
      });
    }
  }, [user, isAuthenticated]);

  // Activity tracking
  const updateActivity = useCallback(() => {
    if (!enableActivityTracking || !user) return;
    
    const now = Date.now();
    
    setSessionInfo(prev => ({
      ...prev,
      lastActivity: now,
      sessionDuration: prev.sessionStart ? now - prev.sessionStart : 0,
      inactivityWarningShown: false // Reset warning when user is active
    }));
    
    // Reset inactivity timer
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }
    
    // Set new inactivity timer
    inactivityTimerRef.current = setTimeout(() => {
      if (mountedRef.current && user) {
        console.log('🔔 User inactive, showing warning');
        setSessionInfo(prev => ({
          ...prev,
          inactivityWarningShown: true
        }));
        
        // Auto-logout efter ytterligare tid
        setTimeout(() => {
          if (mountedRef.current && user) {
            console.log('🚪 Auto-logout due to inactivity');
            logOut();
          }
        }, 5 * 60 * 1000); // 5 minuter varningsperiod
      }
    }, inactivityTimeout);
  }, [enableActivityTracking, user, inactivityTimeout, logOut]);

  // Session timeout management
  useEffect(() => {
    if (user && sessionInfo.sessionStart) {
      sessionTimerRef.current = setTimeout(() => {
        if (mountedRef.current) {
          console.log('⏰ Session timeout reached, logging out');
          logOut();
        }
      }, sessionTimeout);
    }
    
    return () => {
      if (sessionTimerRef.current) {
        clearTimeout(sessionTimerRef.current);
      }
    };
  }, [user, sessionInfo.sessionStart, sessionTimeout, logOut]);

  // Update session duration periodically
  useEffect(() => {
    if (!user || !sessionInfo.sessionStart) return;

    const interval = setInterval(() => {
      setSessionInfo(prev => ({
        ...prev,
        sessionDuration: Date.now() - prev.sessionStart
      }));
    }, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [user, sessionInfo.sessionStart]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
      }
      if (sessionTimerRef.current) {
        clearTimeout(sessionTimerRef.current);
      }
    };
  }, []);

  // Auto activity tracking for common events
  useEffect(() => {
    if (!enableActivityTracking) return;

    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    const handleActivity = () => {
      updateActivity();
    };

    // Throttle activity updates to avoid too frequent calls
    let throttleTimeout = null;
    const throttledActivity = () => {
      if (throttleTimeout) return;
      
      throttleTimeout = setTimeout(() => {
        handleActivity();
        throttleTimeout = null;
      }, 1000); // Throttle to max once per second
    };

    events.forEach(event => {
      document.addEventListener(event, throttledActivity, true);
    });

    return () => {
      events.forEach(event => {
        document.removeEventListener(event, throttledActivity, true);
      });
      if (throttleTimeout) {
        clearTimeout(throttleTimeout);
      }
    };
  }, [enableActivityTracking, updateActivity]);

  // Calculate session metrics
  const sessionMetrics = useMemo(() => {
    if (!sessionInfo.sessionStart) {
      return {
        isActive: false,
        sessionDurationMinutes: 0,
        inactiveMinutes: 0,
        sessionStartTime: null
      };
    }

    const now = Date.now();
    const sessionDurationMinutes = Math.floor(sessionInfo.sessionDuration / (1000 * 60));
    const inactiveMinutes = sessionInfo.lastActivity 
      ? Math.floor((now - sessionInfo.lastActivity) / (1000 * 60))
      : 0;

    return {
      isActive: inactiveMinutes < 30, // Consider active if activity within 30 minutes
      sessionDurationMinutes,
      inactiveMinutes,
      sessionStartTime: new Date(sessionInfo.sessionStart),
      warningShown: sessionInfo.inactivityWarningShown
    };
  }, [sessionInfo]);

  // Memoized context value
  const contextValue = useMemo(() => ({
    sessionInfo,
    sessionMetrics,
    updateActivity,
    isActive: sessionMetrics.isActive,
    enableActivityTracking,
    inactivityTimeout,
    sessionTimeout
  }), [sessionInfo, sessionMetrics, updateActivity, enableActivityTracking, inactivityTimeout, sessionTimeout]);

  return (
    <SessionContext.Provider value={contextValue}>
      {children}
    </SessionContext.Provider>
  );
}

// useSession hook
export function useSession() {
  const context = useContext(SessionContext);
  
  if (!context) {
    throw new Error('useSession måste användas inom en SessionProvider');
  }

  return context;
}

// Hook för att automatiskt uppdatera aktivitet i komponenter
export function useActivityTracker() {
  const { updateActivity } = useSession();
  
  useEffect(() => {
    updateActivity();
  }, []); // Run once when component mounts
  
  return updateActivity;
}

export default SessionContext; 