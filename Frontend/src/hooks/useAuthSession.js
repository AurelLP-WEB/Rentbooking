// 🔐 ENHANCED AUTH SESSION HOOK
// Automatisk token refresh, offline-stöd och session validation

import { useState, useEffect, useCallback, useRef } from 'react';
import { auth } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { debug, warn, error as logError } from '../utils/logger';

// Konfiguration för session hantering
const SESSION_CONFIG = {
  TOKEN_REFRESH_THRESHOLD: 5 * 60 * 1000, // 5 minuter innan expiry
  TOKEN_REFRESH_INTERVAL: 50 * 60 * 1000, // 50 minuter
  OFFLINE_TOKEN_VALIDITY: 60 * 60 * 1000, // 1 timme offline validity
  MAX_RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 2000,
  SESSION_STORAGE_KEY: 'auth_session_data',
  LAST_REFRESH_KEY: 'last_token_refresh'
};

// Auth session state
const AUTH_SESSION_STATES = {
  INITIALIZING: 'initializing',
  AUTHENTICATED: 'authenticated', 
  UNAUTHENTICATED: 'unauthenticated',
  TOKEN_EXPIRED: 'token_expired',
  REFRESHING_TOKEN: 'refreshing_token',
  OFFLINE_MODE: 'offline_mode',
  SESSION_EXPIRED: 'session_expired'
};

/**
 * Enhanced Auth Session Hook
 * Hanterar automatisk token refresh, offline-stöd och session validation
 */
export const useAuthSession = () => {
  const [sessionState, setSessionState] = useState(AUTH_SESSION_STATES.INITIALIZING);
  const [user, setUser] = useState(null);
  const [tokenData, setTokenData] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [lastActivity, setLastActivity] = useState(Date.now());
  const [sessionError, setSessionError] = useState(null);

  // Refs för timers och cleanup
  const refreshTimerRef = useRef(null);
  const activityTimerRef = useRef(null);
  const retryCountRef = useRef(0);
  const isRefreshingRef = useRef(false);

  // 🔄 Automatisk token refresh
  const refreshToken = useCallback(async (force = false) => {
    if (!auth.currentUser || isRefreshingRef.current) {
      return null;
    }

    try {
      isRefreshingRef.current = true;
      setSessionState(AUTH_SESSION_STATES.REFRESHING_TOKEN);
      debug('🔄 Refreshing auth token...');

      const token = await auth.currentUser.getIdToken(force);
      const tokenResult = await auth.currentUser.getIdTokenResult();
      
      const tokenInfo = {
        token,
        expirationTime: new Date(tokenResult.expirationTime).getTime(),
        issuedAt: new Date(tokenResult.issuedAtTime).getTime(),
        refreshedAt: Date.now()
      };

      setTokenData(tokenInfo);
      
      // Spara refresh timestamp
      localStorage.setItem(SESSION_CONFIG.LAST_REFRESH_KEY, tokenInfo.refreshedAt.toString());
      
      // Schemalägg nästa refresh
      scheduleTokenRefresh(tokenInfo.expirationTime);
      
      debug('✅ Token refreshed successfully', {
        expiresAt: new Date(tokenInfo.expirationTime).toISOString(),
        issuedAt: new Date(tokenInfo.issuedAt).toISOString()
      });

      retryCountRef.current = 0;
      setSessionError(null);
      return tokenInfo;

    } catch (error) {
      logError('❌ Token refresh failed:', error);
      
      retryCountRef.current++;
      setSessionError(error.message);

      // Retry logic med exponential backoff
      if (retryCountRef.current < SESSION_CONFIG.MAX_RETRY_ATTEMPTS) {
        const delay = SESSION_CONFIG.RETRY_DELAY * Math.pow(2, retryCountRef.current - 1);
        warn(`🔄 Retrying token refresh in ${delay}ms (attempt ${retryCountRef.current})`);
        
        setTimeout(() => refreshToken(true), delay);
      } else {
        // Max retries reached - session expired
        warn('❌ Max token refresh retries reached - session expired');
        setSessionState(AUTH_SESSION_STATES.SESSION_EXPIRED);
        handleSessionExpiry();
      }

      return null;
    } finally {
      isRefreshingRef.current = false;
    }
  }, []);

  // ⏰ Schemalägg token refresh
  const scheduleTokenRefresh = useCallback((expirationTime) => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }

    const timeUntilExpiry = expirationTime - Date.now();
    const refreshTime = Math.max(
      timeUntilExpiry - SESSION_CONFIG.TOKEN_REFRESH_THRESHOLD,
      60000 // Minst 1 minut
    );

    debug('⏰ Scheduling token refresh', {
      refreshInMs: refreshTime,
      refreshAt: new Date(Date.now() + refreshTime).toISOString(),
      expiresAt: new Date(expirationTime).toISOString()
    });

    refreshTimerRef.current = setTimeout(() => {
      refreshToken(false);
    }, refreshTime);
  }, [refreshToken]);

  // 🔍 Validera token
  const validateToken = useCallback(async () => {
    if (!auth.currentUser || !tokenData) {
      return false;
    }

    const now = Date.now();
    const tokenAge = now - tokenData.issuedAt;
    const timeUntilExpiry = tokenData.expirationTime - now;

    // Kontrollera om token snart går ut
    if (timeUntilExpiry < SESSION_CONFIG.TOKEN_REFRESH_THRESHOLD) {
      debug('🔄 Token expires soon, refreshing proactively');
      await refreshToken(false);
      return true;
    }

    // Kontrollera offline-giltighet
    if (!isOnline && tokenAge > SESSION_CONFIG.OFFLINE_TOKEN_VALIDITY) {
      warn('⚠️ Token too old for offline use');
      setSessionState(AUTH_SESSION_STATES.OFFLINE_MODE);
      return false;
    }

    return true;
  }, [tokenData, isOnline, refreshToken]);

  // 💾 Session persistence för offline-stöd
  const saveSessionData = useCallback((userData, tokenInfo) => {
    try {
      const sessionData = {
        user: {
          uid: userData.uid,
          email: userData.email,
          displayName: userData.displayName,
          photoURL: userData.photoURL,
          emailVerified: userData.emailVerified
        },
        token: tokenInfo,
        lastActivity: Date.now(),
        timestamp: Date.now()
      };

      sessionStorage.setItem(SESSION_CONFIG.SESSION_STORAGE_KEY, JSON.stringify(sessionData));
      debug('💾 Session data saved for offline use');
    } catch (error) {
      warn('⚠️ Failed to save session data:', error);
    }
  }, []);

  // 📱 Ladda sparad session för offline-stöd
  const loadOfflineSession = useCallback(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_CONFIG.SESSION_STORAGE_KEY);
      if (!saved) return null;

      const sessionData = JSON.parse(saved);
      const age = Date.now() - sessionData.timestamp;

      // Kontrollera om offline session fortfarande är giltig
      if (age > SESSION_CONFIG.OFFLINE_TOKEN_VALIDITY) {
        sessionStorage.removeItem(SESSION_CONFIG.SESSION_STORAGE_KEY);
        return null;
      }

      debug('📱 Loaded offline session data', { age: `${Math.round(age / 60000)}min` });
      return sessionData;
    } catch (error) {
      warn('⚠️ Failed to load offline session:', error);
      sessionStorage.removeItem(SESSION_CONFIG.SESSION_STORAGE_KEY);
      return null;
    }
  }, []);

  // 🚪 Hantera session expiry
  const handleSessionExpiry = useCallback(async () => {
    try {
      // Rensa sparad data
      sessionStorage.removeItem(SESSION_CONFIG.SESSION_STORAGE_KEY);
      localStorage.removeItem(SESSION_CONFIG.LAST_REFRESH_KEY);
      
      // Logga ut användaren
      if (auth.currentUser) {
        await auth.signOut();
      }
      
      setUser(null);
      setTokenData(null);
      setSessionState(AUTH_SESSION_STATES.UNAUTHENTICATED);
      
      debug('🚪 Session expired - user logged out');
    } catch (error) {
      logError('❌ Error during session expiry handling:', error);
    }
  }, []);

  // 👆 Spåra användaraktivitet
  const updateActivity = useCallback(() => {
    setLastActivity(Date.now());
  }, []);

  // 🌐 Hantera online/offline ändringar
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      debug('🌐 Back online - validating session');
      
      if (auth.currentUser) {
        // Försök uppdatera token när vi kommer online igen
        refreshToken(true);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      debug('📡 Gone offline - using cached session');
      
      // Ladda offline session om vi har en
      const offlineSession = loadOfflineSession();
      if (offlineSession && !auth.currentUser) {
        setUser(offlineSession.user);
        setTokenData(offlineSession.token);
        setSessionState(AUTH_SESSION_STATES.OFFLINE_MODE);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshToken, loadOfflineSession]);

  // 👂 Lyssna på auth state ändringar
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      debug('🔄 Auth state changed', { 
        hasUser: !!firebaseUser, 
        uid: firebaseUser?.uid,
        isOnline 
      });

      if (firebaseUser) {
        try {
          // Hämta initial token
          const tokenResult = await firebaseUser.getIdTokenResult();
          const tokenInfo = {
            token: await firebaseUser.getIdToken(),
            expirationTime: new Date(tokenResult.expirationTime).getTime(),
            issuedAt: new Date(tokenResult.issuedAtTime).getTime(),
            refreshedAt: Date.now()
          };

          setUser(firebaseUser);
          setTokenData(tokenInfo);
          setSessionState(AUTH_SESSION_STATES.AUTHENTICATED);
          
          // Spara för offline-användning
          saveSessionData(firebaseUser, tokenInfo);
          
          // Schemalägg första refresh
          scheduleTokenRefresh(tokenInfo.expirationTime);
          
        } catch (error) {
          logError('❌ Error setting up auth session:', error);
          setSessionError(error.message);
          setSessionState(AUTH_SESSION_STATES.TOKEN_EXPIRED);
        }
      } else {
        // Användaren är utloggad
        setUser(null);
        setTokenData(null);
        setSessionState(AUTH_SESSION_STATES.UNAUTHENTICATED);
        
        // Rensa timers
        if (refreshTimerRef.current) {
          clearTimeout(refreshTimerRef.current);
        }
        
        // Kolla efter offline session
        if (!isOnline) {
          const offlineSession = loadOfflineSession();
          if (offlineSession) {
            setUser(offlineSession.user);
            setTokenData(offlineSession.token);
            setSessionState(AUTH_SESSION_STATES.OFFLINE_MODE);
          }
        }
      }
    });

    return unsubscribe;
  }, [isOnline, saveSessionData, scheduleTokenRefresh, loadOfflineSession]);

  // 🧹 Cleanup vid unmount
  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
      if (activityTimerRef.current) {
        clearTimeout(activityTimerRef.current);
      }
    };
  }, []);

  // 🎯 Hjälpfunktioner
  const isAuthenticated = sessionState === AUTH_SESSION_STATES.AUTHENTICATED || 
                         sessionState === AUTH_SESSION_STATES.OFFLINE_MODE;
  
  const isTokenValid = tokenData && (tokenData.expirationTime > Date.now());
  
  const getToken = useCallback(async () => {
    if (!isAuthenticated || !tokenData) return null;
    
    // Validera token innan vi returnerar den
    await validateToken();
    return tokenData.token;
  }, [isAuthenticated, tokenData, validateToken]);

  return {
    // State
    user,
    sessionState,
    isAuthenticated,
    isOnline,
    lastActivity,
    sessionError,
    tokenData,
    
    // Computed values
    isTokenValid,
    isOfflineMode: sessionState === AUTH_SESSION_STATES.OFFLINE_MODE,
    isRefreshing: sessionState === AUTH_SESSION_STATES.REFRESHING_TOKEN,
    
    // Actions
    refreshToken,
    validateToken,
    updateActivity,
    getToken,
    
    // Constants
    SESSION_STATES: AUTH_SESSION_STATES
  };
}; 