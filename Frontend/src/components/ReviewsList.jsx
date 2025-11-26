import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { usePagination, PaginationControls } from '../hooks/usePagination';
import { 
  subscribeToCompanyReviews, 
  subscribeToAllReviews, 
  addCompanyReply,
  formatReviewDate 
} from '../services/reviewService';
import { Star, MessageCircle, Send, User, Calendar, Reply } from 'lucide-react';

export default function ReviewsList({ foretagsID, showAll = false }) {
  const { user, userProfile } = useAuth();
  const toast = useToast();
  const [recensioner, setRecensioner] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [lastDoc, setLastDoc] = useState(null);
  
  // Pagination för admin-vy (endast när showAll är true)
  const {
    pagination,
    updatePagination,
    goToNextPage,
    goToPrevPage,
    changePageSize,
    stats
  } = usePagination(showAll ? 25 : null); // Använd pagination bara för admin-vy

  useEffect(() => {
    if (!foretagsID && !showAll) return;
    
    setLoading(true);
    
    let unsubscribe;
    
    if (showAll) {
      // Admin ser alla recensioner med paginering
      updatePagination({ loading: true });
      
      const handleReviews = (reviews) => {
        setRecensioner(reviews);
        
        // Spara sista dokumentet för nästa sida
        if (reviews.length > 0) {
          setLastDoc(reviews[reviews.length - 1]._doc);
        }
        
        // Uppdatera pagination state
        const hasNextPage = reviews.length === pagination.pageSize;
        updatePagination({
          hasNextPage,
          hasPrevPage: pagination.currentPage > 1,
          loading: false
        });
        
        setLoading(false);
      };

      const handleError = (error) => {
        toast.error(`Fel vid hämtning av recensioner: ${error}`);
        setLoading(false);
        updatePagination({ loading: false });
      };

      // Använd paginerad version för admin
      const startAfterDoc = pagination.currentPage > 1 ? lastDoc : null;
      unsubscribe = subscribeToAllReviews(handleReviews, handleError, {
        limit: pagination.pageSize,
        startAfterDoc
      });
    } else {
      // Visa recensioner för specifikt företag (utan paginering)
      const handleReviews = (reviews) => {
        setRecensioner(reviews);
        setLoading(false);
      };

      const handleError = (error) => {
        toast.error(`Fel vid hämtning av recensioner: ${error}`);
        setLoading(false);
      };
      
      unsubscribe = subscribeToCompanyReviews(foretagsID, handleReviews, handleError);
    }
    
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [foretagsID, showAll, toast, pagination.currentPage, pagination.pageSize]);

  const handleReply = async (recensionId) => {
    if (!replyText.trim()) return;
    
    setSending(true);
    
    const replyData = {
      replyText: replyText,
      companyName: userProfile?.foretagsNamn || userProfile?.namn || 'Företag'
    };

    const result = await addCompanyReply(recensionId, replyData);
    
    if (result.success) {
      setReplyText('');
      setReplyingTo(null);
      toast.success('Svar skickat!');
    } else {
      toast.error(result.message || 'Kunde inte skicka svar');
    }
    
    setSending(false);
  };

  // Använd formatering från review service
  const formatDate = formatReviewDate;

  const renderStars = (rating) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`w-4 h-4 ${
              star <= rating ? 'text-yellow-400 fill-current' : 'text-gray-300'
            }`}
          />
        ))}
        <span className="ml-1 text-sm text-gray-600">({rating}/5)</span>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Laddar recensioner...</p>
      </div>
    );
  }

  if (recensioner.length === 0) {
    return (
      <div className="text-center py-12">
        <MessageCircle className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          Inga recensioner än
        </h3>
        <p className="text-gray-600">
          {showAll ? 'Inga recensioner hittades på denna sida.' : 'Bli den första att lämna en recension!'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Pagination Controls - Top (endast för admin-vy) */}
      {showAll && (
        <PaginationControls
          pagination={pagination}
          stats={stats}
          onNextPage={goToNextPage}
          onPrevPage={goToPrevPage}
          onPageSizeChange={changePageSize}
          className="mb-6"
        />
      )}

      {/* Recensionslista */}
      <div className="space-y-6">
        {recensioner.map((recension) => (
          <div key={recension.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            {/* Recension header */}
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <User className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">{recension.kundNamn || 'Anonym'}</h4>
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Calendar className="w-4 h-4" />
                    {formatDate(recension.datum)}
                  </div>
                </div>
              </div>
              {renderStars(recension.betyg)}
            </div>

            {/* Recension innehåll */}
            <div className="mb-4">
              <p className="text-gray-700 leading-relaxed">{recension.kommentar}</p>
            </div>

            {/* Företagssvar */}
            {recension.foretagsSvar && (
              <div className="bg-blue-50 rounded-lg p-4 border-l-4 border-blue-200">
                <div className="flex items-start gap-2 mb-2">
                  <Reply className="w-4 h-4 text-blue-600 mt-0.5" />
                  <div>
                    <h5 className="font-medium text-blue-900">
                      Svar från {recension.svaratAv || 'Företaget'}
                    </h5>
                    <p className="text-sm text-blue-600">
                      {formatDate(recension.svarDatum)}
                    </p>
                  </div>
                </div>
                <p className="text-blue-800 leading-relaxed ml-6">{recension.foretagsSvar}</p>
              </div>
            )}

            {/* Svarsformulär för företag */}
            {!recension.foretagsSvar && user && userProfile?.roll === 'foretag' && !showAll && (
              <div className="border-t pt-4 mt-4">
                {replyingTo === recension.id ? (
                  <div className="space-y-3">
                    <textarea
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Skriv ditt svar till kunden..."
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                      rows={3}
                    />
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => setReplyingTo(null)}
                        className="px-4 py-2 text-gray-600 hover:text-gray-800"
                      >
                        Avbryt
                      </button>
                      <button
                        onClick={() => handleReply(recension.id)}
                        disabled={!replyText.trim() || sending}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {sending ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                            Skickar...
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            Skicka svar
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setReplyingTo(recension.id)}
                    className="text-blue-600 hover:text-blue-800 flex items-center gap-2 text-sm"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Svara på recensionen
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Pagination Controls - Bottom (endast för admin-vy) */}
      {showAll && (
        <PaginationControls
          pagination={pagination}
          stats={stats}
          onNextPage={goToNextPage}
          onPrevPage={goToPrevPage}
          onPageSizeChange={changePageSize}
          className="mt-6"
        />
      )}
    </div>
  );
}

ReviewsList.propTypes = {
  foretagsId: PropTypes.string,
  showAll: PropTypes.bool
}; 