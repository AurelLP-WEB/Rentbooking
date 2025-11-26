import React, { useState } from 'react';
import {
  XCircle,
  RefreshCw,
  MessageCircle,
  Phone,
  Trash2,
  Send,
  Edit3,
  CalendarIcon,
  ClockIcon,
  PhoneIcon,
  MapPinIcon,
  UserIcon,
  TagIcon,
  BanknoteIcon
} from 'lucide-react';
import { formatDate, formatCurrency, getStatusColor } from '../../utils/bookingHelpers';
import { BOOKING_ID_DISPLAY_LENGTH } from '../../constants/bookingConstants';

const BookingDetailModal = ({ booking, onClose, onUpdate, onDelete, onMessage, onCall }) => {
  const [showMessageForm, setShowMessageForm] = useState(false);
  const [messageText, setMessageText] = useState('');
  const [newStatus, setNewStatus] = useState(booking.status || 'pending');
  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState(booking.notes || '');
  const [updating, setUpdating] = useState(false);

  const handleUpdateStatus = async () => {
    if (newStatus === booking.status) return;
    
    setUpdating(true);
    try {
      await onUpdate(booking.id, { status: newStatus });
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveNotes = async () => {
    if (notes === (booking.notes || '')) return;
    
    setUpdating(true);
    try {
      await onUpdate(booking.id, { notes });
    } finally {
      setUpdating(false);
    }
  };

  const handleSendMessage = async () => {
    if (!messageText.trim()) return;
    
    setUpdating(true);
    try {
      await onMessage(booking, messageText);
      setMessageText('');
      setShowMessageForm(false);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b bg-gradient-to-r from-blue-50 to-purple-50">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Bokningsdetaljer</h2>
            <p className="text-gray-600">#{booking.id?.slice(-BOOKING_ID_DISPLAY_LENGTH)}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <XCircle className="w-6 h-6 text-gray-500" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Status och åtgärder */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Status */}
            <div className="bg-gray-50 rounded-xl p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Status & Åtgärder</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-600">Aktuell status:</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium border ${getStatusColor(booking.status)}`}>
                    {booking.status || 'Väntande'}
                  </span>
                </div>
                
                <div className="flex items-center gap-2">
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="pending">Väntande</option>
                    <option value="confirmed">Bekräftad</option>
                    <option value="completed">Slutförd</option>
                    <option value="cancelled">Avbokad</option>
                  </select>
                  <button
                    onClick={handleUpdateStatus}
                    disabled={newStatus === booking.status || updating}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {updating ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Uppdatera'}
                  </button>
                </div>
              </div>
            </div>

            {/* Åtgärder */}
            <div className="bg-gray-50 rounded-xl p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Snabbåtgärder</h3>
              <div className="space-y-2">
                <button
                  onClick={() => setShowMessageForm(!showMessageForm)}
                  className="w-full flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Skicka meddelande
                </button>
                
                <button
                  onClick={() => onCall(booking)}
                  className="w-full flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  Ring kund
                </button>
                
                <button
                  onClick={() => onDelete(booking.id)}
                  className="w-full flex items-center gap-2 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  Ta bort bokning
                </button>
              </div>
            </div>
          </div>

          {/* Meddelandeformulär */}
          {showMessageForm && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
              <h4 className="font-semibold text-blue-900 mb-3">Skicka meddelande till kund</h4>
              <div className="space-y-3">
                <textarea
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Skriv ditt meddelande här..."
                  className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  rows="3"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSendMessage}
                    disabled={!messageText.trim() || updating}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Skicka
                  </button>
                  <button
                    onClick={() => setShowMessageForm(false)}
                    className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
                  >
                    Avbryt
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Bokningsinformation */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Kundinformation */}
            <div className="bg-gray-50 rounded-xl p-4">
              <h3 className="font-semibold text-gray-900 mb-4">Kundinformation</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <UserIcon className="w-5 h-5 text-gray-500" />
                  <div>
                    <p className="font-medium">{booking.userDisplayName || booking.userName || 'Okänd kund'}</p>
                    <p className="text-sm text-gray-600">{booking.userEmail || 'Ingen email'}</p>
                  </div>
                </div>
                
                {booking.userPhone && (
                  <div className="flex items-center gap-3">
                    <PhoneIcon className="w-5 h-5 text-gray-500" />
                    <div>
                      <p className="font-medium">{booking.userPhone}</p>
                      <button
                        onClick={() => onCall(booking)}
                        className="text-sm text-blue-600 hover:text-blue-800"
                      >
                        Ring nu
                      </button>
                    </div>
                  </div>
                )}
                
                {booking.userAddress && (
                  <div className="flex items-center gap-3">
                    <MapPinIcon className="w-5 h-5 text-gray-500" />
                    <p className="text-sm">{booking.userAddress}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Bokningsdetaljer */}
            <div className="bg-gray-50 rounded-xl p-4">
              <h3 className="font-semibold text-gray-900 mb-4">Bokningsdetaljer</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <CalendarIcon className="w-5 h-5 text-gray-500" />
                  <div>
                    <p className="font-medium">Bokat datum</p>
                    <p className="text-sm text-gray-600">{formatDate(booking.items?.[0]?.valdTid?.datum || booking.date || booking.skapad)}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <ClockIcon className="w-5 h-5 text-gray-500" />
                  <div>
                    <p className="font-medium">Tid</p>
                    <p className="text-sm text-gray-600">{booking.items?.[0]?.valdTid?.tid || booking.time || 'Ej specificerad'}</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <TagIcon className="w-5 h-5 text-gray-500" />
                  <div>
                    <p className="font-medium">Tjänst</p>
                    <p className="text-sm text-gray-600">{booking.items?.[0]?.titel || booking.serviceName || 'Okänd tjänst'}</p>
                  </div>
                </div>
                
                {booking.total && (
                  <div className="flex items-center gap-3">
                    <BanknoteIcon className="w-5 h-5 text-gray-500" />
                    <div>
                      <p className="font-medium">Total kostnad</p>
                      <p className="text-sm text-gray-600">{formatCurrency(booking.total)}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Anteckningar */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-yellow-900">Interna anteckningar</h3>
              <button
                onClick={() => setShowNotes(!showNotes)}
                className="text-yellow-700 hover:text-yellow-900"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            </div>
            
            {showNotes ? (
              <div className="space-y-3">
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Lägg till interna anteckningar om denna bokning..."
                  className="w-full px-3 py-2 border border-yellow-300 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent resize-none"
                  rows="3"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSaveNotes}
                    disabled={notes === (booking.notes || '') || updating}
                    className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Spara anteckningar
                  </button>
                  <button
                    onClick={() => setShowNotes(false)}
                    className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition-colors"
                  >
                    Stäng
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-yellow-800">
                {booking.notes || 'Inga anteckningar än. Klicka på pennan för att lägga till.'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingDetailModal; 