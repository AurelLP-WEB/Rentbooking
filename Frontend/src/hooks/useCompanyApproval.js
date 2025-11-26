import { useState, useCallback } from 'react';
import { 
  updateDoc, 
  doc, 
  serverTimestamp, 
  addDoc, 
  collection 
} from 'firebase/firestore';
import { db } from '../firebase';
import { useToast } from '../context/ToastProvider';
import { 
  COMPANY_STATUS, 
  NOTIFICATION_TYPES 
} from '../constants/adminConstants';
import { getApprovalErrorMessage } from '../utils/adminHelpers';

export const useCompanyApproval = (user) => {
  const { showToast } = useToast();
  const [processing, setProcessing] = useState(new Set());

  // Uppdatera processing state
  const updateProcessingState = useCallback((companyId, isProcessing) => {
    setProcessing(prev => {
      const newProcessing = new Set(prev);
      if (isProcessing) {
        newProcessing.add(companyId);
      } else {
        newProcessing.delete(companyId);
      }
      return newProcessing;
    });
  }, []);

  // Godkänn företag
  const approveCompany = useCallback(async (companyId, companyName) => {
    if (processing.has(companyId)) return;

    updateProcessingState(companyId, true);

    try {
      const updateData = {
        godkand: true,
        godkandDatum: serverTimestamp(),
        godkandAv: user.email,
        status: COMPANY_STATUS.APPROVED,
        lastUpdated: serverTimestamp()
      };

      await updateDoc(doc(db, 'users', companyId), updateData);

      // Skapa notifikation för företaget
      await addDoc(collection(db, 'notifications'), {
        userId: companyId,
        type: NOTIFICATION_TYPES.COMPANY_APPROVED,
        title: 'Företag godkänt',
        message: 'Ditt företag har godkänts och är nu synligt för kunder',
        read: false,
        createdAt: serverTimestamp()
      });

      showToast(`${companyName} har godkänts!`, 'success');
      return { success: true, companyId };

    } catch (error) {
      console.error('Approval error:', error);
      const errorMessage = getApprovalErrorMessage(error);
      showToast(errorMessage, 'error');
      return { success: false, error };
    } finally {
      updateProcessingState(companyId, false);
    }
  }, [processing, updateProcessingState, user.email, showToast]);

  // Avslå företag
  const rejectCompany = useCallback(async (companyId, companyName, reason = '') => {
    if (processing.has(companyId)) return;

    updateProcessingState(companyId, true);

    try {
      const updateData = {
        godkand: false,
        avslagen: true,
        avslagDatum: serverTimestamp(),
        avslagAv: user.email,
        avslagAnledning: reason,
        status: COMPANY_STATUS.REJECTED,
        lastUpdated: serverTimestamp()
      };

      await updateDoc(doc(db, 'users', companyId), updateData);

      // Skapa notifikation för företaget
      await addDoc(collection(db, 'notifications'), {
        userId: companyId,
        type: NOTIFICATION_TYPES.COMPANY_REJECTED,
        title: 'Företag avvisat',
        message: 'Ditt företag har tyvärr inte godkänts',
        read: false,
        createdAt: serverTimestamp()
      });

      showToast(`${companyName} har avslagits`, 'success');
      return { success: true, companyId };

    } catch (error) {
      console.error('Rejection error:', error);
      showToast('Kunde inte avslå företaget. Försök igen.', 'error');
      return { success: false, error };
    } finally {
      updateProcessingState(companyId, false);
    }
  }, [processing, updateProcessingState, user.email, showToast]);

  // Ångra godkännande
  const revokeApproval = useCallback(async (companyId, companyName) => {
    if (processing.has(companyId)) return;

    updateProcessingState(companyId, true);

    try {
      const updateData = {
        godkand: false,
        avslagen: false,
        godkandDatum: null,
        godkandAv: null,
        status: COMPANY_STATUS.PENDING,
        lastUpdated: serverTimestamp()
      };

      await updateDoc(doc(db, 'users', companyId), updateData);

      // Skapa notifikation för företaget
      await addDoc(collection(db, 'notifications'), {
        userId: companyId,
        type: NOTIFICATION_TYPES.COMPANY_APPROVAL_REVOKED,
        title: 'Godkännande återkallat',
        message: 'Ditt företags godkännande har återkallats av administratören. Du kan inte längre erbjuda tjänster till kunder.',
        read: false,
        createdAt: serverTimestamp()
      });

      showToast(`${companyName} har fått sitt godkännande återkallat`, 'success');
      return { success: true, companyId };

    } catch (error) {
      console.error('Revoke error:', error);
      showToast('Kunde inte återkalla godkännandet. Försök igen.', 'error');
      return { success: false, error };
    } finally {
      updateProcessingState(companyId, false);
    }
  }, [processing, updateProcessingState, user.email, showToast]);

  // Bulk godkännande
  const bulkApprove = useCallback(async (companyIds) => {
    const results = [];
    for (const companyId of companyIds) {
      const result = await approveCompany(companyId, `Företag ${companyId.slice(-8)}`);
      results.push({ companyId, ...result });
    }
    return results;
  }, [approveCompany]);

  // Bulk avslag
  const bulkReject = useCallback(async (companyIds, reason = '') => {
    const results = [];
    for (const companyId of companyIds) {
      const result = await rejectCompany(companyId, `Företag ${companyId.slice(-8)}`, reason);
      results.push({ companyId, ...result });
    }
    return results;
  }, [rejectCompany]);

  return {
    processing,
    approveCompany,
    rejectCompany,
    revokeApproval,
    bulkApprove,
    bulkReject
  };
}; 