import React from 'react';
import PropTypes from 'prop-types';
import { CheckCircle, XCircle, Clock, MessageSquare, Calendar, DollarSign } from 'lucide-react';

const NotificationItem = React.memo(({ notification, onMarkAsRead }) => {
  const getIcon = (type) => {
    switch (type) {
      case 'company_approved':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'company_rejected':
        return <XCircle className="w-5 h-5 text-red-600" />;
      case 'company_approval_revoked':
        return <XCircle className="w-5 h-5 text-orange-600" />;
      case 'company_rejection_revoked':
        return <CheckCircle className="w-5 h-5 text-blue-600" />;
      case 'new_booking':
        return <Calendar className="w-5 h-5 text-blue-600" />;
      case 'new_message':
        return <MessageSquare className="w-5 h-5 text-purple-600" />;
      case 'payment_received':
        return <DollarSign className="w-5 h-5 text-green-600" />;
      default:
        return <Clock className="w-5 h-5 text-gray-600" />;
    }
  };

  const getStatusColor = (type) => {
    switch (type) {
      case 'company_approved':
        return 'bg-green-50 border-green-200';
      case 'company_rejected':
        return 'bg-red-50 border-red-200';
      case 'company_approval_revoked':
        return 'bg-orange-50 border-orange-200';
      case 'company_rejection_revoked':
        return 'bg-blue-50 border-blue-200';
      case 'new_booking':
        return 'bg-blue-50 border-blue-200';
      case 'new_message':
        return 'bg-purple-50 border-purple-200';
      case 'payment_received':
        return 'bg-green-50 border-green-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diffInHours = Math.floor((now - date) / (1000 * 60 * 60));
    
    if (diffInHours < 1) {
      return 'Nu';
    } else if (diffInHours < 24) {
      return `${diffInHours}h sedan`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays}d sedan`;
    }
  };

  const handleClick = () => {
    if (!notification.read && onMarkAsRead) {
      onMarkAsRead(notification.id);
    }
  };

  return (
    <div
      onClick={handleClick}
      className={`p-4 border rounded-xl cursor-pointer transition-all duration-200 hover:shadow-md ${
        getStatusColor(notification.type)
      } ${!notification.read ? 'ring-2 ring-blue-200' : ''}`}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-1">
          {getIcon(notification.type)}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-gray-900 text-sm">
              {notification.title}
            </h3>
            <div className="flex items-center gap-2">
              {!notification.read && (
                <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0"></div>
              )}
              <span className="text-xs text-gray-500 flex-shrink-0">
                {formatDate(notification.createdAt)}
              </span>
            </div>
          </div>
          
          <p className="text-sm text-gray-700 mt-1 leading-relaxed">
            {notification.message}
          </p>
          
          {notification.type === 'company_approved' && (
            <div className="mt-3 p-2 bg-green-100 rounded-lg">
              <p className="text-xs text-green-800 font-medium">
                🎉 Gratis! Du är godkänd och kan nu erbjuda dina tjänster till kunder.
              </p>
            </div>
          )}
          
          {notification.type === 'company_rejected' && (
            <div className="mt-3 p-2 bg-red-100 rounded-lg">
              <p className="text-xs text-red-800 font-medium">
                Tyvärr har din ansökan inte godkänts. Kontakta support för mer information.
              </p>
            </div>
          )}
          
          {notification.type === 'company_approval_revoked' && (
            <div className="mt-3 p-2 bg-orange-100 rounded-lg">
              <p className="text-xs text-orange-800 font-medium">
                ⚠️ Ditt godkännande har återkallats. Du kan inte längre erbjuda tjänster till kunder.
              </p>
            </div>
          )}
          
          {notification.type === 'company_rejection_revoked' && (
            <div className="mt-3 p-2 bg-blue-100 rounded-lg">
              <p className="text-xs text-blue-800 font-medium">
                🎉 Ditt avslag har återkallats! Du får en ny chans att bli godkänd.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

NotificationItem.propTypes = {
  notification: PropTypes.shape({
    id: PropTypes.string,
    type: PropTypes.string,
    title: PropTypes.string,
    message: PropTypes.string,
    createdAt: PropTypes.oneOfType([
      PropTypes.object,
      PropTypes.string,
      PropTypes.number
    ]),
    read: PropTypes.bool
  }).isRequired,
  onMarkAsRead: PropTypes.func.isRequired
};

export default NotificationItem; 