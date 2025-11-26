// Konstanter för admin-funktionalitet

export const ADMIN_ROLES = {
  ADMIN: 'admin',
  COMPANY: 'foretag',
  CUSTOMER: 'kund'
};

export const COMPANY_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected'
};

export const SORT_OPTIONS = {
  NEWEST: 'newest',
  OLDEST: 'oldest',
  NAME: 'name',
  EMAIL: 'email'
};

export const NOTIFICATION_TYPES = {
  COMPANY_APPROVED: 'company_approved',
  COMPANY_REJECTED: 'company_rejected',
  COMPANY_APPROVAL_REVOKED: 'company_approval_revoked'
};

export const ERROR_CODES = {
  PERMISSION_DENIED: 'permission-denied',
  UNAVAILABLE: 'unavailable',
  FAILED_PRECONDITION: 'failed-precondition'
};

export const BULK_ACTIONS = {
  APPROVE: 'approve',
  REJECT: 'reject'
}; 