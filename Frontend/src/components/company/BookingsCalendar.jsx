import React from 'react';

export default function BookingsCalendar({ bookings = [], loading = false, onMarkPaid }) {
  return (
    <div className="bg-white rounded-xl shadow p-4 min-h-[300px]">
      <h2 className="text-lg font-semibold mb-2">Kalender & Bokningar</h2>
      {loading ? (
        <div className="text-gray-500">Laddar bokningar...</div>
      ) : bookings.length === 0 ? (
        <div className="text-gray-500">Inga kommande bokningar</div>
      ) : (
        <ul className="divide-y divide-gray-200">
          {bookings
            .filter(b => b.status !== 'cancelled' && new Date(b.date || b.datum) >= new Date())
            .sort((a, b) => new Date(a.date || a.datum) - new Date(b.date || b.datum))
            .map(b => (
              <li key={b.id} className="py-2 flex flex-col md:flex-row md:items-center md:justify-between">
                <div>
                  <span className="font-semibold text-blue-700 mr-2">{b.date || b.datum}</span>
                  <span className="text-gray-700">{b.time || b.tid}</span>
                  <span className="ml-2 text-gray-500">{b.serviceName || b.tjanst || ''}</span>
                  {b.betalningsstatus && (
                    <span className={`ml-2 px-2 py-1 rounded text-xs font-semibold ${b.betalningsstatus === 'Betala på plats' ? 'bg-yellow-100 text-yellow-800' : b.betalningsstatus === 'Betald' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {b.betalningsstatus}
                    </span>
                  )}
                </div>
                <div className="flex flex-col md:flex-row md:items-center gap-2 mt-1 md:mt-0">
                  <span className="text-sm text-gray-500">{b.userName || b.kundNamn || ''}</span>
                  {b.betalningsstatus === 'Betala på plats' && onMarkPaid && (
                    <button
                      onClick={() => onMarkPaid(b.id)}
                      className="ml-2 px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 text-xs font-semibold"
                    >
                      Markera som betald
                    </button>
                  )}
                </div>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
} 