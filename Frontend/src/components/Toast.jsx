import React, { useState, useEffect, useCallback } from 'react';
import PropTypes from 'prop-types';
import { X, CheckCircle, AlertCircle, Info, AlertTriangle } from 'lucide-react';

const Toast = React.memo(function Toast({ 
  message, 
  type = 'info', 
  duration = 3000, 
  onClose,
  actions = []
}) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (duration <= 0) return;

    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 300);
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  const icons = {
    success: <CheckCircle className="w-5 h-5" />,
    error: <AlertCircle className="w-5 h-5" />,
    warning: <AlertTriangle className="w-5 h-5" />,
    info: <Info className="w-5 h-5" />
  };

  const colors = {
    success: 'bg-green-50 border-green-200 text-green-800',
    error: 'bg-red-50 border-red-200 text-red-800',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
    info: 'bg-blue-50 border-blue-200 text-blue-800'
  };

  const iconColors = {
    success: 'text-green-600',
    error: 'text-red-600', 
    warning: 'text-yellow-600',
    info: 'text-blue-600'
  };

  const handleClose = useCallback(() => {
    setVisible(false);
    setTimeout(onClose, 300);
  }, [onClose]);

  const handleActionClick = (action) => {
    action.onClick();
    handleClose();
  };

  return (
    <div
      className={`transition-all duration-300 ${
        visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 -translate-y-2'
      }`}
      role="alert"
      aria-live="polite"
    >
      <div className={`flex items-start p-4 border rounded-lg shadow-lg max-w-sm min-w-[300px] ${colors[type]}`}>
        <div className={`flex-shrink-0 ${iconColors[type]}`}>
          {icons[type]}
        </div>
        
        <div className="ml-3 flex-1 mr-2">
          <p className="text-sm font-medium leading-5">{message}</p>
        </div>
        
        <div className="flex-shrink-0 flex items-center gap-2">
          {actions.length > 0 && (
            <div className="flex gap-2">
              {actions.map((action, index) => (
                <button
                  key={`action-${index}`}
                  onClick={() => handleActionClick(action)}
                  className={`
                    px-3 py-1 text-xs font-semibold rounded-md transition-all duration-200
                    focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500
                    ${type === 'success' 
                      ? 'bg-green-600 text-white hover:bg-green-700' 
                      : type === 'error'
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : type === 'warning'
                      ? 'bg-yellow-600 text-white hover:bg-yellow-700'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                    }
                  `}
                  type="button"
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}
          
          <button
            onClick={handleClose}
            className="flex-shrink-0 p-1 hover:bg-black hover:bg-opacity-10 rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
            aria-label="Stäng notifikation"
            type="button"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
});

Toast.propTypes = {
  message: PropTypes.string.isRequired,
  type: PropTypes.oneOf(['success', 'error', 'warning', 'info']),
  duration: PropTypes.number,
  onClose: PropTypes.func.isRequired,
  actions: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      onClick: PropTypes.func.isRequired
    })
  )
};

export default Toast;