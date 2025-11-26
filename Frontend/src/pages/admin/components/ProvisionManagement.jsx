import React from 'react';
import { updateDoc, doc } from 'firebase/firestore';
import { db } from '../../../firebase';
import { useAuth } from '../../../AuthProvider';
import { useToast } from '../../../context/ToastProvider';
import { adminCollections } from '../../../utils/adminUtils';

function ProvisionManagement({ bokningar, processing, updateProcessingState }) {
  const { user } = useAuth();
  const toast = useToast();

  // Filtrera plats-bokningar med betald status men obetald provision
  const onsitePaidUnsettled = bokningar.filter(b => 
    b.betalningsstatus === 'Betald' && 
    b.method === 'on_site' && 
    !b.provisionBetald
  );
  
  const totalOnsiteProvision = onsitePaidUnsettled.reduce((sum, b) => sum + (b.platformFeeAmount || 0), 0);

  // Markera provision som mottagen
  const markeraProvisionBetald = async (bookingId) => {
    updateProcessingState(bookingId, true);
    try {
      await updateDoc(doc(db, adminCollections.BOOKINGS, bookingId), {
        provisionBetald: true,
        provisionBetaldDatum: new Date(),
        uppdateradAv: user.email
      });
      toast.success('Provision markerad som mottagen!');
    } catch (error) {
      console.error('Kunde inte markera provision som mottagen:', error);
      toast.error('Kunde inte markera provision som mottagen.');
    } finally {
      updateProcessingState(bookingId, false);
    }
  };

  if (onsitePaidUnsettled.length === 0) {
    return null; // Visa inte komponenten om det inte finns några obetalda provisioner
  }

  return (
    <div className="bg-yellow-50 border-l-4 border-yellow-400 rounded-xl p-6 mb-8">
      <h3 className="text-lg font-bold text-yellow-800 mb-2">
        Obetald provision för 'Betala på plats'-bokningar
      </h3>
      <div className="text-yellow-900 font-bold text-lg mb-1">
        {totalOnsiteProvision.toLocaleString('sv-SE')} kr
      </div>
      <div className="text-xs text-yellow-700 mb-2">
        Totalt att markera som mottaget för {onsitePaidUnsettled.length} bokning(ar).
      </div>
      <ul className="text-xs text-yellow-800 list-disc ml-5 mb-3">
        {onsitePaidUnsettled.map(b => (
          <li key={b.id} className="flex items-center gap-2 mb-1">
            {b.datum}: {b.tjanst || 'Bokning'} – Provision: {(b.platformFeeAmount || 0).toLocaleString('sv-SE')} kr
            <button
              onClick={() => markeraProvisionBetald(b.id)}
              disabled={processing.has(b.id)}
              className="ml-2 px-2 py-1 bg-green-600 text-white rounded hover:bg-green-700 text-xs font-semibold disabled:bg-gray-400"
            >
              {processing.has(b.id) ? 'Uppdaterar...' : 'Markera provision mottagen'}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ProvisionManagement; 