import React, { useEffect, useState } from 'react';
import { useAuth } from '../AuthProvider';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastProvider';
import { 
  Shield, 
  Building2, 
  AlertCircle,
  Loader,
  ArrowLeft,
  CheckSquare,
  Square,
  CheckCircle,
  XCircle
} from 'lucide-react';

// Hooks
import { useAdminCompanies } from '../hooks/useAdminCompanies';
import { useCompanyApproval } from '../hooks/useCompanyApproval';

// Components
import AdminControls from '../components/admin/AdminControls';
import CompanyListItem from '../components/admin/CompanyListItem';

// Constants
import { BULK_ACTIONS } from '../constants/adminConstants';

export default function AdminGodkannForetag() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  
  // UI state
  const [previewCompany, setPreviewCompany] = useState(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(null);
  const [bulkAction, setBulkAction] = useState(null);
  
  // Custom hooks
  const adminCompanies = useAdminCompanies(isAdmin, showToast);
  const companyApproval = useCompanyApproval(user);

  // Behörighetskontroll
  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
      return;
    }

    if (!isAdmin) {
      showToast('Du har inte behörighet att komma åt denna sida', 'error');
      navigate('/unauthorized', { replace: true });
      return;
    }
  }, [user, isAdmin, navigate, showToast]);

  // Event handlers
  const handleApprove = async (companyId, companyName) => {
    const result = await companyApproval.approveCompany(companyId, companyName);
    if (result?.success) {
      adminCompanies.removeCompanyOptimistically(companyId);
    }
  };

  const handleReject = async (companyId, companyName) => {
    const result = await companyApproval.rejectCompany(companyId, companyName);
    if (result?.success) {
      adminCompanies.removeCompanyOptimistically(companyId);
    }
  };

  const handleBulkAction = async (action) => {
    if (adminCompanies.selectedCompanies.size === 0) {
      showToast('Välj minst ett företag först', 'warning');
      return;
    }

    const count = adminCompanies.selectedCompanies.size;
    const actionText = action === BULK_ACTIONS.APPROVE ? 'godkänna' : 'avslå';
    
    setBulkAction({ type: action, count, actionText });
  };

  const executeBulkAction = async () => {
    const { type } = bulkAction;
    const selectedIds = Array.from(adminCompanies.selectedCompanies);
    
    setBulkAction(null);
    
    if (type === BULK_ACTIONS.APPROVE) {
      await companyApproval.bulkApprove(selectedIds);
    } else {
      await companyApproval.bulkReject(selectedIds);
    }
    
    adminCompanies.removeCompaniesOptimistically(selectedIds);
    adminCompanies.clearSelection();
  };

  // Behörighetskontroll
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-gray-100 flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <Shield className="w-10 h-10 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Åtkomst nekad</h2>
          <p className="text-gray-600 mb-8">Du har inte behörighet att komma åt denna sida.</p>
          <button
            onClick={() => navigate('/admin/panel')}
            className="inline-flex items-center px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-xl font-semibold transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Gå tillbaka
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <div className="container mx-auto p-4 md:p-6">
        <div className="max-w-6xl mx-auto">
          
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/admin/panel')}
                className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium transition-colors p-2 -ml-2 rounded-xl hover:bg-white hover:shadow-md"
              >
                <ArrowLeft className="w-5 h-5" />
                Tillbaka till admin
              </button>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <Shield className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Godkänn företag</h1>
                  <p className="text-gray-600">Hantera företagsansökningar</p>
                </div>
              </div>
            </div>
          </div>

          {/* Error Display */}
          {adminCompanies.error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
              <div className="flex items-center">
                <AlertCircle className="w-5 h-5 mr-2" />
                {adminCompanies.error}
              </div>
            </div>
          )}

          {/* Controls */}
          {!adminCompanies.loading && (
            <AdminControls
              searchTerm={adminCompanies.searchTerm}
              onSearchChange={adminCompanies.setSearchTerm}
              sortBy={adminCompanies.sortBy}
              onSortChange={adminCompanies.setSortBy}
              selectedCount={adminCompanies.selectedCompanies.size}
              onBulkApprove={() => handleBulkAction(BULK_ACTIONS.APPROVE)}
              onBulkReject={() => handleBulkAction(BULK_ACTIONS.REJECT)}
            />
          )}

          {/* Content */}
          {adminCompanies.loading ? (
            <div className="bg-white rounded-2xl p-12 shadow-sm border border-gray-200 text-center">
              <Loader className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-600" />
              <p className="text-gray-600">Laddar företag...</p>
            </div>
          ) : adminCompanies.companies.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 shadow-sm border border-gray-200 text-center">
              <Building2 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Inga företag att granska</h3>
              <p className="text-gray-600">
                {adminCompanies.searchTerm 
                  ? 'Inga företag matchar din sökning.' 
                  : 'Alla företag har redan granskats.'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              
              {/* List Header */}
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-center space-x-4">
                  <button
                    onClick={adminCompanies.toggleSelectAll}
                    className="flex items-center text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors"
                  >
                    {adminCompanies.companies.every(company => adminCompanies.selectedCompanies.has(company.id)) ? (
                      <CheckSquare className="w-5 h-5 mr-2 text-blue-600" />
                    ) : (
                      <Square className="w-5 h-5 mr-2 text-gray-400" />
                    )}
                    Markera alla
                  </button>
                  
                  <h2 className="text-xl font-semibold text-gray-900">
                    Företag som väntar på godkännande
                  </h2>
                </div>
                
                <span className="text-sm text-gray-600">
                  Visar {adminCompanies.companies.length} företag
                </span>
              </div>
              
              {/* Company List */}
              <div className="space-y-4">
                {adminCompanies.companies.map(company => (
                  <CompanyListItem
                    key={company.id}
                    company={company}
                    isSelected={adminCompanies.selectedCompanies.has(company.id)}
                    isProcessing={companyApproval.processing.has(company.id)}
                    onToggleSelect={() => adminCompanies.toggleSelectCompany(company.id)}
                    onApprove={handleApprove}
                    onReject={handleReject}
                    onPreview={setPreviewCompany}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Dialogs */}
          {bulkAction && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
                <div className="flex items-center mb-6">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center mr-4 ${
                    bulkAction.type === BULK_ACTIONS.APPROVE ? 'bg-green-100' : 'bg-red-100'
                  }`}>
                    {bulkAction.type === BULK_ACTIONS.APPROVE ? (
                      <CheckCircle className="w-6 h-6 text-green-600" />
                    ) : (
                      <XCircle className="w-6 h-6 text-red-600" />
                    )}
                  </div>
                  <h3 className="text-xl font-bold text-gray-900">
                    Bekräfta massåtgärd
                  </h3>
                </div>
                
                <p className="text-gray-700 mb-6 leading-relaxed">
                  Är du säker på att du vill <strong>{bulkAction.actionText}</strong> {bulkAction.count} företag?
                  <br />
                  <span className="text-sm text-gray-500 mt-2 block">
                    Denna åtgärd påverkar flera företag samtidigt.
                  </span>
                </p>
                
                <div className="flex space-x-4">
                  <button
                    onClick={() => setBulkAction(null)}
                    className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl font-semibold hover:bg-gray-50 transition-all duration-200"
                  >
                    Avbryt
                  </button>
                  <button
                    onClick={executeBulkAction}
                    className={`flex-1 px-6 py-3 text-white rounded-xl font-semibold transition-all duration-200 shadow-lg hover:shadow-xl ${
                      bulkAction.type === BULK_ACTIONS.APPROVE 
                        ? 'bg-green-600 hover:bg-green-700' 
                        : 'bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    {bulkAction.actionText} ({bulkAction.count})
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
} 