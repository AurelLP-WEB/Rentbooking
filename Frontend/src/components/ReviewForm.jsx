import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { createReview } from '../services/reviewService';
import { Star, Send, X } from 'lucide-react';

export default function ReviewForm({ booking, onClose, onSuccess }) {
  const { user } = useAuth();
  const toast = useToast();
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (rating === 0) {
      toast.error('Välj ett betyg mellan 1-5 stjärnor');
      return;
    }

    if (!comment.trim()) {
      toast.error('Skriv en kommentar om din upplevelse');
      return;
    }

    if (comment.length > 500) {
      toast.error('Kommentaren får max vara 500 tecken');
      return;
    }

    if (comment.trim().length < 10) {
      toast.error('Kommentaren måste vara minst 10 tecken');
      return;
    }

    setSending(true);
    
    const reviewData = {
      bookingId: booking.id,
      kundId: user.uid,
      kundNamn: user.displayName || user.email || 'Anonym',
      foretagsId: booking.foretagsId || booking.companyId,
      foretagsNamn: booking.foretagsNamn || booking.companyName,
      tjanst: booking.tjanst || booking.serviceName || booking.titel,
      betyg: rating,
      kommentar: comment
    };

    const result = await createReview(reviewData);
    
    if (result.success) {
      toast.success('Recension skickad!');
      if (onSuccess) onSuccess();
      if (onClose) onClose();
    } else {
      toast.error(result.message || 'Kunde inte skicka recension');
    }
    
    setSending(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full">
        {/* Header */}
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">
              Skriv recension
            </h3>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-sm text-gray-600 mt-1">
            {booking.foretagsNamn || booking.companyName} - {booking.tjanst || booking.serviceName || booking.titel}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6">
          {/* Betyg */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Betyg (1-5 stjärnor)
            </label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoveredRating(star)}
                  onMouseLeave={() => setHoveredRating(0)}
                  className="p-1 transition-colors"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= (hoveredRating || rating)
                        ? 'text-yellow-400 fill-current'
                        : 'text-gray-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            {rating > 0 && (
              <p className="text-sm text-gray-600 mt-1">
                {rating === 1 && 'Mycket dålig'}
                {rating === 2 && 'Dålig'}
                {rating === 3 && 'Ok'}
                {rating === 4 && 'Bra'}
                {rating === 5 && 'Utmärkt'}
              </p>
            )}
          </div>

          {/* Kommentar */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Din upplevelse
            </label>
            <textarea
              value={comment}
              onChange={(e) => {
                if (e.target.value.length <= 500) {
                  setComment(e.target.value);
                }
              }}
              placeholder="Beskriv din upplevelse av tjänsten (minst 10 tecken)..."
              rows={4}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 resize-none ${
                comment.length > 450 
                  ? 'border-yellow-400 focus:ring-yellow-500' 
                  : comment.length >= 500
                  ? 'border-red-400 focus:ring-red-500'
                  : 'border-gray-300 focus:ring-blue-500'
              }`}
              required
              maxLength={500}
            />
            <div className="flex justify-between items-center mt-1">
              <p className={`text-xs ${
                comment.length < 10 
                  ? 'text-red-500' 
                  : comment.length > 450 
                  ? 'text-yellow-600' 
                  : 'text-gray-500'
              }`}>
                {comment.length < 10 ? `Behöver ${10 - comment.length} tecken till` : 'Bra längd!'}
              </p>
              <p className={`text-xs ${
                comment.length > 450 
                  ? 'text-yellow-600' 
                  : comment.length >= 500
                  ? 'text-red-500'
                  : 'text-gray-500'
              }`}>
                {comment.length}/500 tecken
              </p>
            </div>
          </div>

          {/* Knappar */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Avbryt
            </button>
            <button
              type="submit"
              disabled={rating === 0 || !comment.trim() || comment.length < 10 || comment.length > 500 || sending}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {sending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  Skickar...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Skicka recension
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

ReviewForm.propTypes = {
  booking: PropTypes.shape({
    id: PropTypes.string,
    foretagsNamn: PropTypes.string,
    tjanstTitel: PropTypes.string
  }).isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired
};