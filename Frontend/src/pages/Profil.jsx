import React from 'react';
import { useAuth } from '../AuthProvider';
import { User, Shield, Building2 } from 'lucide-react';

export default function ProfilePage() {
  const { user, userProfile } = useAuth();
  let icon = User;
  let roleLabel = 'Kund';
  if (userProfile?.roll === 'admin') {
    icon = Shield;
    roleLabel = 'Admin';
  } else if (userProfile?.roll === 'foretag') {
    icon = Building2;
    roleLabel = 'Företag';
  }
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center">
      <div className="flex items-center gap-3 mb-4">
        <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-blue-100">
          {React.createElement(icon, { className: "w-8 h-8 text-blue-600" })}
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Min profil</h1>
      </div>
      <div className="bg-white border border-gray-100 rounded-xl p-4 sm:p-8 shadow-md w-full max-w-md mt-6 space-y-4">
        <div>
          <span className="block text-gray-500 text-sm mb-1">Namn</span>
          <span className="block text-lg font-semibold text-gray-900">{userProfile?.displayName || userProfile?.namn || '-'}</span>
        </div>
        <div>
          <span className="block text-gray-500 text-sm mb-1">E-post</span>
          <span className="block text-lg font-semibold text-gray-900">{user?.email}</span>
        </div>
        <div>
          <span className="block text-gray-500 text-sm mb-1">Roll</span>
          <span className="block text-lg font-semibold text-gray-900">{roleLabel}</span>
        </div>
      </div>
    </div>
  );
} 