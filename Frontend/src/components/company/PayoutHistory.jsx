import React from 'react';
import { TrendingUp, DollarSign, Calendar, CreditCard } from 'lucide-react';

export default function PayoutHistory({ bookings = [], loading = false }) {
  // Beräkna ekonomisk statistik från bokningar
  const calculateStats = () => {
    if (!bookings.length) return { totalIncome: 0, monthlyIncome: 0, pendingPayouts: 0 };

    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    // Total inkomst (alla bokningar som inte är cancelled)
    const totalIncome = bookings
      .filter(b => b.status !== 'cancelled')
      .reduce((sum, b) => sum + (b.totalAmount || b.total || 0), 0);
    
    // Månadsinkomst
    const monthlyIncome = bookings
      .filter(b => {
        if (b.status === 'cancelled') return false;
        const bookingDate = b.date?.toDate ? b.date.toDate() : new Date(b.datum || b.createdAt);
        return bookingDate >= thisMonth;
      })
      .reduce((sum, b) => sum + (b.totalAmount || b.total || 0), 0);
    
    // Väntande utbetalningar (bekräftade men ej betalda)
    const pendingPayouts = bookings
      .filter(b => b.status === 'bekräftad' && b.betalningsstatus !== 'Betald')
      .reduce((sum, b) => sum + (b.totalAmount || b.total || 0), 0);

    return { totalIncome, monthlyIncome, pendingPayouts };
  };

  const { totalIncome, monthlyIncome, pendingPayouts } = calculateStats();

  // Rapport för provision på 'Betala på plats'-bokningar
  const onsitePaid = bookings.filter(b => b.betalningsstatus === 'Betald' && b.method === 'on_site' && !b.provisionBetald);
  const totalProvision = onsitePaid.reduce((sum, b) => sum + (b.platformFeeAmount || 0), 0);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('sv-SE', {
      style: 'currency',
      currency: 'SEK',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(amount);
  };

  const getRecentTransactions = () => {
    return bookings
      .filter(b => b.status !== 'cancelled')
      .sort((a, b) => {
        const dateA = a.date?.toDate ? a.date.toDate() : new Date(a.datum || a.createdAt);
        const dateB = b.date?.toDate ? b.date.toDate() : new Date(b.datum || b.createdAt);
        return dateB - dateA;
      })
      .slice(0, 5); // Visa senaste 5
  };

  return (
    <div className="bg-white rounded-xl shadow p-4 min-h-[200px]">
      <h2 className="text-lg font-semibold mb-4">Ekonomi & Utbetalningar</h2>
      
      {loading ? (
        <div className="text-gray-500">Laddar ekonomidata...</div>
      ) : (
        <div className="space-y-4">
          {/* Ekonomisk översikt */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-green-50 p-3 rounded-lg">
              <div className="flex items-center gap-2 mb-1">
                <TrendingUp className="w-4 h-4 text-green-600" />
                <span className="text-xs font-medium text-green-600">Total intäkt</span>
              </div>
              <div className="text-lg font-bold text-green-800">
                {formatCurrency(totalIncome)}
              </div>
            </div>
            
            <div className="bg-blue-50 p-3 rounded-lg">
              <div className="flex items-center gap-2 mb-1">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-medium text-blue-600">Denna månad</span>
              </div>
              <div className="text-lg font-bold text-blue-800">
                {formatCurrency(monthlyIncome)}
              </div>
            </div>
            
            <div className="bg-orange-50 p-3 rounded-lg">
              <div className="flex items-center gap-2 mb-1">
                <CreditCard className="w-4 h-4 text-orange-600" />
                <span className="text-xs font-medium text-orange-600">Väntande</span>
              </div>
              <div className="text-lg font-bold text-orange-800">
                {formatCurrency(pendingPayouts)}
              </div>
            </div>
          </div>

          {/* Senaste transaktioner */}
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Senaste transaktioner</h3>
            {getRecentTransactions().length === 0 ? (
              <div className="text-sm text-gray-500">Inga transaktioner ännu</div>
            ) : (
              <div className="space-y-2">
                {getRecentTransactions().map(booking => (
                  <div key={booking.id} className="flex justify-between items-center py-2 border-b border-gray-100 last:border-b-0">
                    <div>
                      <div className="text-sm font-medium text-gray-800">
                        {booking.serviceName || booking.tjanst || 'Bokning'}
                      </div>
                      <div className="text-xs text-gray-500">
                        {booking.date || booking.datum} • {booking.userName || booking.kundNamn || 'Kund'}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold text-green-600">
                        {formatCurrency(booking.totalAmount || booking.total || 0)}
                      </div>
                      <div className={`text-xs ${
                        booking.betalningsstatus === 'Betald' ? 'text-green-600' : 'text-orange-600'
                      }`}>
                        {booking.betalningsstatus || 'Väntande'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          {/* Rapport för provision på plats-betalningar */}
          <div className="mt-8 p-4 bg-yellow-50 border-l-4 border-yellow-400 rounded-xl">
            <h3 className="text-sm font-semibold text-yellow-800 mb-2">Provision att betala för 'Betala på plats'-bokningar</h3>
            {onsitePaid.length === 0 ? (
              <div className="text-sm text-yellow-700">Inga betalda plats-bokningar med obetald provision.</div>
            ) : (
              <div>
                <div className="text-yellow-900 font-bold text-lg mb-1">{formatCurrency(totalProvision)}</div>
                <div className="text-xs text-yellow-700 mb-2">Totalt att betala i provision för {onsitePaid.length} bokning(ar).</div>
                <ul className="text-xs text-yellow-800 list-disc ml-5">
                  {onsitePaid.map(b => (
                    <li key={b.id}>
                      {b.date || b.datum}: {b.serviceName || b.tjanst || 'Bokning'} – Provision: {formatCurrency(b.platformFeeAmount || 0)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
} 