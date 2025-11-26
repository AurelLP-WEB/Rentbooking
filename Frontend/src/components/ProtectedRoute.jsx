// src/components/ProtectedRoute.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import PropTypes from 'prop-types';
import LoadingSpinner from './LoadingSpinner';

export default function ProtectedRoute({ children, allowedRoles = [], allowGuests = false }) {
  const { 
    user, 
    userProfile, 
    loading: authLoading, 
    isGuest,
    isAuthenticated 
  } = useAuth();
  
  const [isCheckingPermissions, setIsCheckingPermissions] = useState(false);
  const location = useLocation();

  // Memoisera behörighetskontroll för bättre prestanda
  const permissionCheck = useMemo(() => {
    // Om auth fortfarande laddar, vänta
    if (authLoading) {
      return { isAllowed: false, isLoading: true, reason: 'auth-loading' };
    }

    // Om gäster är tillåtna och användaren är gäst
    if (allowGuests && isGuest) {
      return { isAllowed: true, isLoading: false, reason: 'guest-allowed' };
    }

    // Om ingen användare och inte gäst
    if (!user && !isGuest) {
      return { isAllowed: false, isLoading: false, reason: 'no-user' };
    }

    // Om användare finns men profil inte laddat än
    if (user && !userProfile) {
      return { isAllowed: false, isLoading: true, reason: 'profile-loading' };
    }

    // Nu har vi användare och profil - kontrollera behörigheter
    const userRoll = userProfile?.roll || 'kund';
    
    // Kontrollera roll
    const hasRole = allowedRoles.length === 0 || allowedRoles.includes(userRoll);
    
    // Kontrollera verifiering (endast admin måste vara verifierad)
    const isVerified = userRoll === 'admin' ? userProfile?.verified === true : true;
    
    // Kontrollera godkännande för företag
    const isCompany = userRoll === 'foretag';
    const isGodkand = !isCompany || userProfile?.godkand === true;

    // Specialfall: Tillåt företag med godkand: false på vissa sidor
    const allowIfUnderReview = isCompany && 
      userProfile?.godkand === false &&
      location.pathname.startsWith('/foretag') &&
      location.pathname !== '/foretag/kalender' &&
      location.pathname !== '/foretag/tjanster';

    const isAllowed = hasRole && isVerified && (isGodkand || allowIfUnderReview);

    // Loggning för felsökning
    if (!hasRole) {
      console.warn('ProtectedRoute: Blockerad - fel roll', { userRoll, allowedRoles });
    }
    if (isCompany && !isGodkand && !allowIfUnderReview) {
      console.warn('ProtectedRoute: Blockerad - företag ej godkänd', userProfile);
    }
    if (!isVerified) {
      console.warn('ProtectedRoute: Blockerad - ej verifierad', userProfile);
    }

    return {
      isAllowed,
      isLoading: false,
      reason: isAllowed ? 'authorized' : 'unauthorized',
      userRoll,
      hasRole,
      isVerified,
      isGodkand,
      allowIfUnderReview
    };
  }, [authLoading, allowGuests, isGuest, user, userProfile, allowedRoles, location.pathname]);

  // Simulera kort laddning för smidigare UX
  useEffect(() => {
    if (permissionCheck.isLoading) {
      setIsCheckingPermissions(true);
      const timer = setTimeout(() => setIsCheckingPermissions(false), 100);
      return () => clearTimeout(timer);
    } else {
      setIsCheckingPermissions(false);
    }
  }, [permissionCheck.isLoading]);

  // Visa laddningsspinner medan vi kontrollerar behörigheter
  if (authLoading || permissionCheck.isLoading || isCheckingPermissions) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner 
          size="large" 
          text={authLoading ? "Kontrollerar autentisering..." : "Kontrollerar behörighet..."} 
        />
      </div>
    );
  }

  // Omdirigera till login om ingen användare
  if (!user && !isGuest) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Hantera olika typer av otillåten åtkomst
  if (!permissionCheck.isAllowed) {
    const { userRoll, reason } = permissionCheck;
    
    // Specialfall för företag som inte är godkända
    if (userRoll === 'foretag' && userProfile?.godkand === false) {
      if (location.pathname === '/foretag/kalender') {
        return <Navigate to="/unauthorized" replace state={{ reason: 'not-approved-calendar' }} />;
      }
      if (location.pathname === '/foretag/tjanster') {
        return <Navigate to="/unauthorized" replace state={{ reason: 'not-approved-tjanster' }} />;
      }
      return <Navigate to="/unauthorized" replace state={{ reason: 'not-approved' }} />;
    }
    
    // Kund som inte har rätt behörighet
    if (userRoll === 'kund') {
      return <Navigate to="/konto" replace />;
    }
    
    // Allmän otillåten åtkomst
    return <Navigate to="/unauthorized" replace state={{ reason }} />;
  }

  // Allt OK - visa innehållet
  return children;
}

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
  allowedRoles: PropTypes.arrayOf(PropTypes.string),
  allowGuests: PropTypes.bool,
};
