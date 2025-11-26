import React from 'react';
import { Search, CheckCircle, XCircle } from 'lucide-react';

const AdminControls = ({
  searchTerm,
  onSearchChange,
  sortBy,
  onSortChange,
  selectedCount,
  onBulkApprove,
  onBulkReject
}) => {
  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 mb-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-col sm:flex-row gap-4 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Sök företag..."
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-4 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 text-gray-900"
            />
          </div>
          
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className="px-4 py-4 border-2 border-gray-200 rounded-xl focus:border-blue-400 focus:ring-4 focus:ring-blue-100 transition-all duration-200 text-gray-900 bg-white"
          >
            <option value="newest">Nyast först</option>
            <option value="oldest">Äldst först</option>
            <option value="name">Namn A-Ö</option>
            <option value="email">E-post A-Ö</option>
          </select>
        </div>
        
        <div className="flex items-center space-x-4">
          {selectedCount > 0 && (
            <div className="flex space-x-2">
              <button
                onClick={onBulkApprove}
                className="px-6 py-4 bg-green-600 hover:bg-green-700 text-white rounded-xl font-semibold transition-all duration-200 flex items-center shadow-lg hover:shadow-xl"
              >
                <CheckCircle className="w-5 h-5 mr-2" />
                Godkänn valda ({selectedCount})
              </button>
              
              <button
                onClick={onBulkReject}
                className="px-6 py-4 bg-red-600 hover:bg-red-700 text-white rounded-xl font-semibold transition-all duration-200 flex items-center shadow-lg hover:shadow-xl"
              >
                <XCircle className="w-5 h-5 mr-2" />
                Avslå valda
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminControls; 