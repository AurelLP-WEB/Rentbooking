import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { doc, getDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from './AuthContext';

// Separata contexts för olika datatyper för att minska renders
const ProfileDataContext = createContext({});
const ProfilePermissionsContext = createContext({});
const ProfileActionsContext = createContext({});
const ProfileStateContext = createContext({});

// Main ProfileContext för backwards compatibility
const ProfileContext = createContext({
  userProfile: null,
  loading: false,
  error: null,
  updateUserProfile: async () => {},
  hasRole: () => false,
  isVerified: () => true,
  userName: 'Användare',
  userEmail: null,
  userPhoto: null,
  userRole: 'kund',
  isAdmin: false,
  isCompany: false,
  isCustomer: false,
  getUserDisplayName: () => 'Användare',
  getUserInitials: () => 'U',
  canAccessCompanyFeatures: () => false,
  canAccessAdminFeatures: () => false,
  isEmailVerified: () => false
});

// ProfileProvider komponent
export function ProfileProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const profileUpdateDebounceRef = useRef(null);
  const lastProfileDataRef = useRef(null);

  // Debounced profile update för att förhindra för snabba uppdateringar
  const debouncedSetUserProfile = useCallback((profileData) => {
    const currentProfileString = JSON.stringify(profileData);
    const lastProfileString = JSON.stringify(lastProfileDataRef.current);
    
    if (currentProfileString === lastProfileString) {
      console.log('🔄 Profile data unchanged, skipping update');
      return;
    }
    
    if (profileUpdateDebounceRef.current) {
      clearTimeout(profileUpdateDebounceRef.current);
    }
    
    profileUpdateDebounceRef.current = setTimeout(() => {
      console.log('📝 Updating profile after debounce');
      lastProfileDataRef.current = profileData;
      setUserProfile(profileData);
    }, 100);
  }, []);

  // ✅ OPTIMERAD: Hämta användarprofil från Firestore med parallel fetching
  const fetchUserProfile = useCallback(async (uid) => {
    if (!uid) return null;
    try {
      console.log('🔍 Fetching user profile for UID:', uid);
      
      // ✅ OPTIMERING: Hämta både användardata och företagsdata parallellt
      const [userDoc, companyDoc] = await Promise.all([
        getDoc(doc(db, 'users', uid)),
        getDoc(doc(db, 'foretagsProfil', uid)) // Hämta alltid, kontrollera roll senare
      ]);
      
      if (!userDoc.exists()) {
        console.log('❌ No user data found in users collection');
        return null;
      }
      
      let userData = userDoc.data();
      console.log('✅ Found user data:', userData);
      
      // För företag, kombinera med företagsprofil om den finns
      if (userData?.roll === 'foretag' && companyDoc.exists()) {
        console.log('🏢 User is company, combining with company profile...');
        const companyData = companyDoc.data();
        console.log('✅ Found company profile:', companyData);
        
        // Kombinera användardata med företagsdata
        userData = {
          ...userData,
          företagsprofil: companyData,
          beskrivning: companyData.beskrivning || userData.beskrivning,
          adress: companyData.adress || userData.adress,
          telefon: companyData.telefon || userData.telefon,
          hemsida: companyData.website || userData.hemsida,
          oeppettider: companyData.oppettider || userData.oeppettider,
          kategorier: companyData.kategorier || userData.kategorier,
          logotypURL: companyData.logotypURL || userData.logotypURL,
          website: companyData.website,
          oppettider: companyData.oppettider,
          foretag: companyData.namn || userData.foretag || 'Företag'
        };
      } else if (userData?.roll === 'foretag') {
        console.warn('⚠️ Company user but no company profile found');
      }
      
      return userData;
    } catch (err) {
      console.error('❌ Fel vid hämtning av användarprofil:', err);
      return null;
    }
  }, []);

  // Real-time profil uppdateringar
  useEffect(() => {
    if (!user?.uid || !isAuthenticated) {
      setUserProfile(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    
    let userProfileUnsubscribe = null;
    let companyProfileUnsubscribe = null;
    let isSubscribed = true;

    // User profile listener
    userProfileUnsubscribe = onSnapshot(
      doc(db, 'users', user.uid),
      (userDoc) => {
        if (!isSubscribed) return;
        
        if (userDoc.exists()) {
          const userData = userDoc.data();
          
          // Om användaren är företag, lyssna även på företagsprofil
          if (userData?.roll === 'foretag') {
            if (companyProfileUnsubscribe) {
              companyProfileUnsubscribe();
            }
            
            companyProfileUnsubscribe = onSnapshot(
              doc(db, 'foretagsProfil', user.uid),
              (companyDoc) => {
                if (!isSubscribed) return;
                
                let combinedData = userData;
                if (companyDoc.exists()) {
                  const companyData = companyDoc.data();
                  combinedData = {
                    ...userData,
                    företagsprofil: companyData,
                    beskrivning: companyData.beskrivning || userData.beskrivning,
                    adress: companyData.adress || userData.adress,
                    telefon: companyData.telefon || userData.telefon,
                    hemsida: companyData.website || userData.hemsida,
                    oeppettider: companyData.oppettider || userData.oeppettider,
                    kategorier: companyData.kategorier || userData.kategorier,
                    logotypURL: companyData.logotypURL || userData.logotypURL,
                    website: companyData.website,
                    oppettider: companyData.oppettider,
                    foretag: companyData.namn || userData.foretag || 'Företag'
                  };
                }
                
                debouncedSetUserProfile(combinedData);
                setLoading(false);
              },
              (error) => {
                console.error('❌ Company profile listener error:', error);
                if (isSubscribed) {
                  debouncedSetUserProfile(userData);
                  setLoading(false);
                }
              }
            );
          } else {
            // Inte företag, använd bara användardata
            debouncedSetUserProfile(userData);
            setLoading(false);
          }
        } else {
          console.log('❌ No user document found for:', user.uid);
          debouncedSetUserProfile(null);
          setLoading(false);
        }
      },
      (error) => {
        console.error('❌ User profile listener error:', error);
        setError(error);
        setLoading(false);
      }
    );

    return () => {
      isSubscribed = false;
      if (profileUpdateDebounceRef.current) {
        clearTimeout(profileUpdateDebounceRef.current);
      }
      if (userProfileUnsubscribe) {
        userProfileUnsubscribe();
      }
      if (companyProfileUnsubscribe) {
        companyProfileUnsubscribe();
      }
    };
  }, [user?.uid, isAuthenticated, debouncedSetUserProfile]);

  // Uppdatera användarprofil
  const updateUserProfile = useCallback(async (updates) => {
    if (!user) return false;
    setLoading(true);
    setError(null);
    try {
      const userDocRef = doc(db, 'users', user.uid);
      await updateDoc(userDocRef, {
        ...updates,
        updatedAt: new Date().toISOString()
      });
      return true;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Memoized profile data (endast grundläggande data)
  const profileData = useMemo(() => ({
    userProfile,
    userName: user?.displayName || userProfile?.displayName || 'Användare',
    userEmail: user?.email,
    userPhoto: user?.photoURL || userProfile?.photoURL,
    userRole: userProfile?.roll || 'kund',
  }), [userProfile, user?.displayName, user?.email, user?.photoURL]);

  // Memoized permissions (sällan ändrade)
  const profilePermissions = useMemo(() => {
    const hasRole = (roles) => {
      if (!userProfile?.roll) return false;
      if (!Array.isArray(roles)) roles = [roles];
      return roles.includes(userProfile.roll);
    };

    const isVerified = () => {
      if (userProfile?.roll === 'admin') {
        return userProfile?.verified === true && userProfile?.emailVerified === true;
      }
      return true;
    };

    const canAccessCompanyFeatures = () => {
      return userProfile?.roll === 'foretag' || userProfile?.roll === 'admin';
    };

    const canAccessAdminFeatures = () => {
      return userProfile?.roll === 'admin';
    };

    const isEmailVerified = () => {
      return user?.emailVerified === true;
    };

    return {
      hasRole,
      isVerified: isVerified(),
      isAdmin: userProfile?.roll === 'admin',
      isCompany: userProfile?.roll === 'foretag', 
      isCustomer: userProfile?.roll === 'kund',
      canAccessCompanyFeatures,
      canAccessAdminFeatures,
      isEmailVerified
    };
  }, [userProfile?.roll, userProfile?.verified, userProfile?.emailVerified, user?.emailVerified]);

  // Memoized utility functions  
  const profileUtilities = useMemo(() => {
    const getUserDisplayName = () => {
      return user?.displayName || userProfile?.displayName || 'Användare';
    };

    const getUserInitials = () => {
      const name = user?.displayName || userProfile?.displayName;
      if (!name) return 'U';
      return name.split(' ').map(n => n[0]).join('').toUpperCase();
    };

    return {
      getUserDisplayName,
      getUserInitials
    };
  }, [user?.displayName, userProfile?.displayName]);

  // Memoized state (loading, error)
  const profileState = useMemo(() => ({
    loading,
    error
  }), [loading, error]);

  // Memoized actions
  const profileActions = useMemo(() => ({
    updateUserProfile
  }), [updateUserProfile]);

  // Kombinerad context value för backwards compatibility
  const contextValue = useMemo(() => ({
    ...profileData,
    ...profilePermissions,
    ...profileUtilities,
    ...profileState,
    ...profileActions
  }), [profileData, profilePermissions, profileUtilities, profileState, profileActions]);

  return (
    <ProfileDataContext.Provider value={profileData}>
      <ProfilePermissionsContext.Provider value={profilePermissions}>
        <ProfileActionsContext.Provider value={profileActions}>
          <ProfileStateContext.Provider value={profileState}>
            <ProfileContext.Provider value={contextValue}>
              {children}
            </ProfileContext.Provider>
          </ProfileStateContext.Provider>
        </ProfileActionsContext.Provider>
      </ProfilePermissionsContext.Provider>
    </ProfileDataContext.Provider>
  );
}

// Optimerade selectors för specifika use cases
export function useProfileData() {
  const context = useContext(ProfileDataContext);
  if (!context) {
    throw new Error('useProfileData måste användas inom en ProfileProvider');
  }
  return context;
}

export function useProfilePermissions() {
  const context = useContext(ProfilePermissionsContext);
  if (!context) {
    throw new Error('useProfilePermissions måste användas inom en ProfileProvider');
  }
  return context;
}

export function useProfileActions() {
  const context = useContext(ProfileActionsContext);
  if (!context) {
    throw new Error('useProfileActions måste användas inom en ProfileProvider');
  }
  return context;
}

export function useProfileState() {
  const context = useContext(ProfileStateContext);
  if (!context) {
    throw new Error('useProfileState måste användas inom en ProfileProvider');
  }
  return context;
}

// useProfile hook - behåller samma API som tidigare
export function useProfile() {
  const context = useContext(ProfileContext);
  
  if (!context) {
    throw new Error('useProfile måste användas inom en ProfileProvider');
  }

  return context;
}

export default ProfileContext; 