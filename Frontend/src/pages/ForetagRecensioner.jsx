import React from 'react';
import { useAuth } from '../AuthProvider';
import ReviewsList from '../components/ReviewsList';
import { Star, AlertTriangle } from 'lucide-react';

export default function ForetagRecensioner() {
  const { user, userProfile } = useAuth();

  if (userProfile?.roll !== 'foretag') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Otillåten åtkomst</h2>
          <p className="text-gray-600">Du har inte behörighet att komma åt denna sida.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <div className="flex items-center gap-3">
              <Star className="w-8 h-8 text-yellow-500" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Recensioner</h1>
                <p className="text-gray-600">Hantera och svara på kundrecensioner</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Dina recensioner
            </h2>
            <p className="text-gray-600">
              Se alla recensioner som kunder har lämnat om ditt företag och svara på dem.
            </p>
          </div>
          
          <ReviewsList foretagsID={user?.uid} />
        </div>
      </div>
    </div>
  );
} 