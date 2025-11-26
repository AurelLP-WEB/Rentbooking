import React, { useMemo } from 'react';
import { Calendar, DollarSign, CreditCard, Users } from 'lucide-react';
import { formatCurrency } from '../../utils/bookingHelpers';
import {
  DAYS_IN_WEEK,
  DAYS_IN_MONTH,
  HOURS_IN_DAY,
  MINUTES_IN_HOUR,
  SECONDS_IN_MINUTE,
  MILLISECONDS_PER_SECOND
} from '../../constants/bookingConstants';

const BookingStats = ({ bookings }) => {
  const stats = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - DAYS_IN_WEEK * HOURS_IN_DAY * MINUTES_IN_HOUR * SECONDS_IN_MINUTE * MILLISECONDS_PER_SECOND);
    const monthAgo = new Date(now.getTime() - DAYS_IN_MONTH * HOURS_IN_DAY * MINUTES_IN_HOUR * SECONDS_IN_MINUTE * MILLISECONDS_PER_SECOND);

    const kommande = bookings.filter(b => 
      b.status !== 'cancelled' && 
      new Date(b.items?.[0]?.valdTid?.datum || b.date) >= today
    );

    const idag = bookings.filter(b => {
      const bokningDatum = new Date(b.items?.[0]?.valdTid?.datum || b.date);
      return bokningDatum >= today && 
             bokningDatum < new Date(today.getTime() + HOURS_IN_DAY * MINUTES_IN_HOUR * SECONDS_IN_MINUTE * MILLISECONDS_PER_SECOND) &&
             b.status !== 'cancelled';
    });

    const vecka = bookings.filter(b => 
      b.skapad && b.skapad >= weekAgo && b.status !== 'cancelled'
    );

    const totalVecka = vecka.reduce((sum, b) => sum + (b.total || 0), 0);
    const totalMånad = bookings
      .filter(b => b.skapad && b.skapad >= monthAgo && b.status !== 'cancelled')
      .reduce((sum, b) => sum + (b.total || 0), 0);

    return [
      {
        title: 'Kommande bokningar',
        value: kommande.length,
        icon: <Calendar className="w-6 h-6" />,
        color: 'blue',
        description: `${idag.length} idag`
      },
      {
        title: 'Intäkt (7 dagar)',
        value: formatCurrency(totalVecka),
        icon: <DollarSign className="w-6 h-6" />,
        color: 'green',
        description: `${vecka.length} bokningar`
      },
      {
        title: 'Intäkt (30 dagar)',
        value: formatCurrency(totalMånad),
        icon: <CreditCard className="w-6 h-6" />,
        color: 'purple',
        description: `Total denna månad`
      },
      {
        title: 'Totalt bokningar',
        value: bookings.length,
        icon: <Users className="w-6 h-6" />,
        color: 'orange',
        description: 'Alla bokningar'
      }
    ];
  }, [bookings]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {stats.map((stat) => (
        <div
          key={stat.title}
          className={`bg-gradient-to-br from-${stat.color}-50 to-${stat.color}-100 border border-${stat.color}-200 rounded-2xl p-6 shadow-lg`}
        >
          <div className="flex items-center justify-between mb-4">
            <div className={`w-12 h-12 bg-${stat.color}-600 rounded-xl flex items-center justify-center text-white`}>
              {stat.icon}
            </div>
            <div className="text-right">
              <p className={`text-2xl font-bold text-${stat.color}-700`}>{stat.value}</p>
            </div>
          </div>
          <h3 className={`font-semibold text-${stat.color}-800 mb-1`}>{stat.title}</h3>
          <p className={`text-sm text-${stat.color}-600`}>{stat.description}</p>
        </div>
      ))}
    </div>
  );
};

export default BookingStats; 