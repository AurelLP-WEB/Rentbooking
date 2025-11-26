import React, { createContext, useContext, useMemo, useCallback } from 'react';
import { AuthProvider as BaseAuthProvider, useAuth as useBaseAuth } from './AuthContext';
import { ProfileProvider, useProfile } from './ProfileContext';
import { SessionProvider, useSession } from './SessionContext';
import { GuestProvider, useGuest } from './GuestContext';
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import { auth, db } from "../../firebase";   // verifică calea corectă!


// Combined AuthContext som behåller samma API som tidigare
const CombinedAuthContext = createContext({});

// Skapa separata contexts för olika datatyper för att minska renders
const AuthStateContext = createContext({});
const AuthActionsContext = createContext({});
const UserDataContext = createContext({});

// Combined AuthProvider som wrapprar alla andra providers
export function AuthProvider({ children, ...sessionProps }) {
  return (
    <BaseAuthProvider>
      <ProfileProvider>
        <SessionProvider {...sessionProps}>
          <GuestProvider>
            <CombinedAuthProvider>
              {children}
            </CombinedAuthProvider>
          </GuestProvider>
        </SessionProvider>
      </ProfileProvider>
    </BaseAuthProvider>
  );
}

// Inner provider som kombinerar alla contexts
function CombinedAuthProvider({ children }) {
  const auth = useBaseAuth();
  const profile = useProfile();
  const session = useSession();
  const guest = useGuest();

  // Flytta alla useCallback utanför useMemo
  const handleLogOut = useCallback(async () => {
    await auth.logOut();
    guest.disableGuestMode();
  }, [auth.logOut, guest.disableGuestMode]);

  const getUserDisplayName = useCallback(() => {
    if (guest.isGuest) return 'Gäst';
    return profile.getUserDisplayName();
  }, [guest.isGuest, profile.getUserDisplayName]);

  const getUserInitials = useCallback(() => {
    if (guest.isGuest) return 'G';
    return profile.getUserInitials();
  }, [guest.isGuest, profile.getUserInitials]);

  const canAccessCompanyFeatures = useCallback(() => {
    if (guest.isGuest) return false;
    return profile.canAccessCompanyFeatures();
  }, [guest.isGuest, profile.canAccessCompanyFeatures]);

  const canAccessAdminFeatures = useCallback(() => {
    if (guest.isGuest) return false;
    return profile.canAccessAdminFeatures();
  }, [guest.isGuest, profile.canAccessAdminFeatures]);

  const canAccessGuestFeatures = useCallback(() => {
    return guest.isGuest || auth.isAuthenticated;
  }, [guest.isGuest, auth.isAuthenticated]);

  const requiresAuthentication = useCallback(() => {
    return !guest.isGuest && !auth.isAuthenticated;
  }, [guest.isGuest, auth.isAuthenticated]);

  const isEmailVerified = useCallback(() => {
    return profile.isEmailVerified();
  }, [profile.isEmailVerified]);

  // Separera auth state för att undvika onödiga renders
  const authState = useMemo(() => ({
    user: auth.user,
    loading: auth.loading || profile.loading,
    initializing: auth.loading,
    error: auth.error || profile.error,
    authState: guest.isGuest ? 'guest' : auth.authState,
    isAuthenticated: auth.isAuthenticated,
    isGuest: guest.isGuest,
    isLoading: auth.loading || profile.loading,
    isError: !!auth.error || !!profile.error,
    isRefreshing: false,
  }), [
    auth.user, 
    auth.loading, 
    profile.loading, 
    auth.error, 
    profile.error, 
    auth.authState, 
    auth.isAuthenticated, 
    guest.isGuest
  ]);

  // Separera user data för att undvika renders när andra delar ändras
  const userData = useMemo(() => ({
    userProfile: profile.userProfile,
    isVerified: profile.isVerified,
    isProfileComplete: profile.userProfile?.displayName && profile.userProfile?.email,
    userName: guest.isGuest ? 'Gäst' : profile.userName,
    userEmail: auth.user?.email,
    userPhoto: profile.userPhoto,
    userRole: guest.isGuest ? 'gast' : profile.userRole,
    
    // Session info
    sessionInfo: guest.isGuest ? {
      sessionStart: guest.guestSession?.startTime,
      sessionDuration: guest.sessionDuration * 60000,
      lastActivity: new Date().toISOString(),
      inactivityWarningShown: false
    } : session.sessionInfo,
  }), [
    profile.userProfile,
    profile.isVerified,
    profile.userName,
    profile.userPhoto,
    profile.userRole,
    auth.user?.email,
    guest.isGuest,
    guest.guestSession?.startTime,
    guest.sessionDuration,
    session.sessionInfo
  ]);

  // Memoizera actions för att undvika onödiga renders
  const authActions = useMemo(() => ({
    signUp: auth.signUp,
    signIn: auth.signIn,
    signInWithGoogle: auth.signInWithGoogle,
    logOut: handleLogOut,
    resetPassword: auth.resetPassword,
    updateUserProfile: profile.updateUserProfile,
    clearError: auth.clearError,
    enableGuestMode: guest.enableGuestMode,
    disableGuestMode: guest.disableGuestMode,
    updateActivity: session.updateActivity,
  }), [
    auth.signUp,
    auth.signIn, 
    auth.signInWithGoogle,
    handleLogOut,
    auth.resetPassword,
    auth.clearError,
    profile.updateUserProfile,
    guest.enableGuestMode,
    guest.disableGuestMode,
    session.updateActivity
  ]);

  // Memoizera utility functions
  const utilityFunctions = useMemo(() => ({
    // Role and permission checks
    hasRole: profile.hasRole,
    isAdmin: profile.isAdmin,
    isCompany: profile.isCompany,
    isCustomer: profile.isCustomer,
    isGuestUser: guest.isGuest,

    // Helper functions (backwards compatibility)
    getUserDisplayName,
    getUserInitials,
    canAccessCompanyFeatures,
    canAccessAdminFeatures,
    canAccessGuestFeatures,
    requiresAuthentication,
    isEmailVerified
  }), [
    profile.hasRole,
    profile.isAdmin,
    profile.isCompany,
    profile.isCustomer,
    getUserDisplayName,
    getUserInitials,
    canAccessCompanyFeatures,
    canAccessAdminFeatures,
    canAccessGuestFeatures,
    requiresAuthentication,
    isEmailVerified,
    guest.isGuest
  ]);

  // Kombinerad context value som behåller samma API som tidigare
  const contextValue = useMemo(() => ({
    // Spread alla separata contexts för backwards compatibility
    ...authState,
    ...userData,
    ...authActions,
    ...utilityFunctions
  }), [authState, userData, authActions, utilityFunctions]);

  return (
    <AuthStateContext.Provider value={authState}>
      <UserDataContext.Provider value={userData}>
        <AuthActionsContext.Provider value={authActions}>
          <CombinedAuthContext.Provider value={contextValue}>
            {children}
          </CombinedAuthContext.Provider>
        </AuthActionsContext.Provider>
      </UserDataContext.Provider>
    </AuthStateContext.Provider>
  );
}

// Main useAuth hook som behåller samma API som tidigare
export function useAuth() {
  const context = useContext(CombinedAuthContext);
  
  if (!context) {
    throw new Error('useAuth måste användas inom en AuthProvider');
  }

  return context;
}

// Optimerade selectors för specifika use cases
export function useAuthState() {
  const context = useContext(AuthStateContext);
  
  if (!context) {
    throw new Error('useAuthState måste användas inom en AuthProvider');
  }

  return useMemo(() => ({
    ...context,
    isUnauthenticated: !context.isAuthenticated && !context.loading,
    canProceed: context.isAuthenticated && !context.loading,
    shouldShowLogin: !context.isAuthenticated && !context.loading,
    shouldShowLoading: context.loading
  }), [context]);
}

export function useAuthActions() {
  const context = useContext(AuthActionsContext);
  
  if (!context) {
    throw new Error('useAuthActions måste användas inom en AuthProvider');
  }

  return context;
}

export function useUserData() {
  const context = useContext(UserDataContext);
  
  if (!context) {
    throw new Error('useUserData måste användas inom en AuthProvider');
  }

  return context;
}

// Backwards compatibility hook
export function useRequireAuth() {
  const { user, loading, error, isAuthenticated } = useAuthState();
  
  return useMemo(() => ({
    user,
    loading,
    error,
    isAuthenticated,
    canProceed: isAuthenticated && !loading,
    shouldShowLogin: !isAuthenticated && !loading,
    shouldShowLoading: loading
  }), [user, loading, error, isAuthenticated]);
}

// Re-export individual contexts for advanced usage
export { AuthProvider as BaseAuthProvider, useAuth as useBaseAuth } from './AuthContext';
export { ProfileProvider, useProfile } from './ProfileContext';
export { SessionProvider, useSession } from './SessionContext';
export { GuestProvider, useGuest } from './GuestContext';

// Default export för kompatibilitet
export default useAuth; 
