import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  FileText,
  Phone,
  Eye,
  MessageCircle,
  Trash2,
  RefreshCw
} from 'lucide-react';
import { formatDate, formatCurrency, getStatusColor } from '../../utils/bookingHelpers';
import { BOOKING_ID_DISPLAY_LENGTH } from '../../constants/bookingConstants';

const BookingCard = ({ booking, onView, onQuickUpdate, onQuickDelete, onQuickMessage, onQuickCall }) => {
  const [processing, setProcessing] = useState(false);

  const handleQuickAction = async (action, ...args) => {
    setProcessing(true);
    try {
      await action(...args);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-all duration-300">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="font-bold text-lg text-gray-900">
              {booking.userDisplayName || booking.userName || 'Okänd kund'}
            </h3>
            <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(booking.status)}`}>
              {booking.status || 'Väntande'}
            </span>
          </div>
          <p className="text-gray-600 text-sm">{booking.userEmail}</p>
          <p className="text-gray-500 text-xs">#{booking.id?.slice(-BOOKING_ID_DISPLAY_LENGTH)}</p>
        </div>
        
        <div className="text-right">
          <p className="font-bold text-blue-600 text-lg">
            {formatCurrency(booking.total)}
          </p>
          <p className="text-xs text-gray-500">
            {formatDate(booking.skapad)}
          </p>
        </div>
      </div>

      {/* Bokningsinfo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="w-4 h-4 text-gray-500" />
            <span>{formatDate(booking.items?.[0]?.valdTid?.datum || booking.date)}</span>
          </div>
          
          <div className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-gray-500" />
            <span>{booking.items?.[0]?.valdTid?.tid || booking.time || 'Ej specificerad'}</span>
          </div>
        </div>
        
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <FileText className="w-4 h-4 text-gray-500" />
            <span className="truncate">{booking.items?.[0]?.titel || booking.serviceName || 'Okänd tjänst'}</span>
          </div>
          
          {booking.userPhone && (
            <div className="flex items-center gap-2 text-sm">
              <Phone className="w-4 h-4 text-gray-500" />
              <span>{booking.userPhone}</span>
            </div>
          )}
        </div>
      </div>

      {/* Snabbåtgärder */}
      <div className="flex items-center gap-2 pt-4 border-t border-gray-100">
        <button
          onClick={() => onView(booking)}
          className="flex items-center gap-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
        >
          <Eye className="w-4 h-4" />
          Visa detaljer
        </button>
        
        <button
          onClick={() => handleQuickAction(onQuickMessage, booking)}
          disabled={processing}
          className="flex items-center gap-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm disabled:opacity-50"
        >
          <MessageCircle className="w-4 h-4" />
          Meddelande
        </button>
        
        <button
          onClick={() => handleQuickAction(onQuickCall, booking)}
          disabled={processing || !booking.userPhone}
          className="flex items-center gap-1 px-3 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm disabled:opacity-50"
        >
          <Phone className="w-4 h-4" />
          Ring
        </button>
        
        <button
          onClick={() => handleQuickAction(onQuickDelete, booking.id)}
          disabled={processing}
          className="flex items-center gap-1 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm disabled:opacity-50"
        >
          {processing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          Ta bort
        </button>
      </div>
    </div>
  );
};

export default BookingCard; 