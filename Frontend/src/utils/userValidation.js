import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

/**
 * Validerar och säkerställer att användarens roll är korrekt satt i Firestore
 */
export const validateAndEnsureUserRole = async (user, expectedRole = 'foretag') => {
  if (!user?.uid) {
    throw new Error('Ingen användare inloggad');
  }

  try {
    console.log('🔍 Validating user role for:', user.uid);
    
    // Hämta användarprofil från users collection
    const userDocRef = doc(db, 'users', user.uid);
    const userDoc = await getDoc(userDocRef);
    
    if (!userDoc.exists()) {
      console.log('📝 Creating new user document');
      // Skapa användardokument om det inte finns
      const userData = {
        email: user.email,
        displayName: user.displayName || '',
        roll: expectedRole,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
        verified: expectedRole === 'foretag' ? false : true, // Kunder är automatiskt verifierade
        emailVerified: user.emailVerified || false
      };
      
      await setDoc(userDocRef, userData);
      console.log('✅ User document created with role:', expectedRole);
      return userData;
    }

    const userData = userDoc.data();
    console.log('👤 Current user data:', userData);

    // Kontrollera om rollen behöver uppdateras
    if (userData.roll !== expectedRole) {
      console.log(`🔄 Updating user role from ${userData.roll} to ${expectedRole}`);
      await updateDoc(userDocRef, {
        roll: expectedRole,
        updatedAt: new Date().toISOString()
      });
      
      console.log('✅ User role updated successfully');
      return { ...userData, roll: expectedRole };
    }

    console.log('✅ User role validation complete');
    return userData;
    
  } catch (error) {
    console.error('❌ Error validating user role:', error);
    throw error;
  }
};

/**
 * Kontrollerar om användaren har tillåtelse att redigera företagsprofil
 */
export const canEditCompanyProfile = async (user, targetCompanyId = null) => {
  if (!user?.uid) return false;

  try {
    const userData = await validateAndEnsureUserRole(user, 'foretag');
    
    // Admin kan redigera alla profiler
    if (userData.roll === 'admin') return true;
    
    // Företag kan bara redigera sin egen profil
    if (userData.roll === 'foretag') {
      return !targetCompanyId || targetCompanyId === user.uid;
    }
    
    return false;
  } catch (error) {
    console.error('Error checking edit permissions:', error);
    return false;
  }
};

/**
 * Säkerställer att företagsprofil kan skapas/uppdateras
 */
export const ensureCompanyProfilePermissions = async (user) => {
  console.log('🔐 Ensuring company profile permissions...');
  
  if (!user?.uid) {
    throw new Error('Användare måste vara inloggad');
  }

  // Validera användarroll
  const userData = await validateAndEnsureUserRole(user, 'foretag');
  
  // Kontrollera att användaren har företagsroll
  if (!['foretag', 'admin'].includes(userData.roll)) {
    throw new Error(`Ogiltigt behörighet. Nuvarande roll: ${userData.roll}`);
  }

  console.log('✅ Company profile permissions validated');
  return userData;
}; 