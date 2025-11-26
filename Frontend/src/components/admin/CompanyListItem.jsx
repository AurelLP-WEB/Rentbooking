import React from 'react';
import { CheckCircle, XCircle, Eye, Loader, CheckSquare, Square } from 'lucide-react';

const CompanyListItem = ({
  company,
  isSelected,
  isProcessing,
  onToggleSelect,
  onApprove,
  onReject,
  onPreview
}) => {
  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-all duration-200">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-3">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={onToggleSelect}
              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
            />
            
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-gray-900">
                {company.namn || 'Namnlöst företag'}
              </h3>
              <p className="text-gray-600">{company.email}</p>
              {company.adress && (
                <p className="text-sm text-gray-500">{company.adress}</p>
              )}
            </div>
            
            <div className="text-right">
              <div className="text-sm text-gray-500">
                Registrerad {company.skapad?.toLocaleDateString('sv-SE')}
              </div>
              <div className="text-xs text-gray-400">
                ID: {company.id.slice(-8)}
              </div>
            </div>
          </div>
          
          {company.beskrivning && (
            <p className="text-gray-700 text-sm mb-4 line-clamp-2">
              {company.beskrivning}
            </p>
          )}
        </div>
        
        <div className="flex flex-col space-y-3 ml-6">
          <button
            onClick={() => onPreview(company)}
            className="flex items-center px-4 py-2 text-blue-600 border border-blue-600 rounded-lg hover:bg-blue-50 transition-colors"
          >
            <Eye className="w-4 h-4 mr-2" />
            Förhandsgranska
          </button>
          
          <div className="flex space-x-2">
            <button
              onClick={() => onApprove(company.id, company.namn)}
              disabled={isProcessing}
              className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isProcessing ? (
                <Loader className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle className="w-4 h-4 mr-2" />
              )}
              Godkänn
            </button>
            
            <button
              onClick={() => onReject(company.id, company.namn)}
              disabled={isProcessing}
              className="flex items-center px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <XCircle className="w-4 h-4 mr-2" />
              Avslå
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompanyListItem; 