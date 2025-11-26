// 📡 OFFLINE SESSION INDICATOR
// Visar status när appen körs offline och ger användaren information

import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthProvider';
import { 
  WifiOff, 
  Wifi, 
  Clock, 
  Shield, 
  RefreshCw, 
  AlertTriangle,
  CheckCircle,
  X
} from 'lucide-react';

const OfflineSessionIndicator = ({ 
  position = 'top-right',
  autoHide = true,
  hideAfter = 5000 
}) => {
  const { 
    isOnline, 
    isOfflineMode, 
    isTokenValid, 
    sessionState, 
    refreshToken,
    user
  } = useAuth();
  
  const [isVisible, setIsVisible] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [lastOfflineTime, setLastOfflineTime] = useState(null);

  // Visa/dölj indikator baserat på online status
  useEffect(() => {
    if (!isOnline || isOfflineMode) {
      setIsVisible(true);
      setLastOfflineTime(new Date());
      
      if (autoHide && hideAfter > 0) {
        const timer = setTimeout(() => {
          setIsVisible(false);
        }, hideAfter);
        
        return () => clearTimeout(timer);
      }
    } else if (isOnline && !isOfflineMode) {
      // Kort "back online" meddelande
      setIsVisible(true);
      setTimeout(() => setIsVisible(false), 3000);
    }
  }, [isOnline, isOfflineMode, autoHide, hideAfter]);

  // Hantera reconnect försök
  const handleReconnect = async () => {
    if (isOnline && user) {
      try {
        await refreshToken(true);
      } catch (error) {
        console.error('Reconnect failed:', error);
      }
    }
  };

  if (!isVisible) return null;

  // Position classes
  const positionClasses = {
    'top-right': 'top-4 right-4',
    'top-left': 'top-4 left-4', 
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4',
    'top-center': 'top-4 left-1/2 transform -translate-x-1/2',
    'bottom-center': 'bottom-4 left-1/2 transform -translate-x-1/2'
  };

  // Status baserat på connection state
  const getStatusInfo = () => {
    if (!isOnline) {
      return {
        icon: WifiOff,
        color: 'orange',
        title: 'Offline-läge',
        message: 'Du arbetar offline. Vissa funktioner kan vara begränsade.',
        actions: []
      };
    }
    
    if (isOfflineMode && isOnline) {
      return {
        icon: RefreshCw,
        color: 'blue',
        title: 'Återansluter...',
        message: 'Försöker återställa anslutningen...',
        actions: [
          {
            label: 'Försök igen',
            onClick: handleReconnect,
            color: 'blue'
          }
        ]
      };
    }
    
    if (isOnline && !isOfflineMode) {
      return {
        icon: CheckCircle,
        color: 'green',
        title: 'Tillbaka online!',
        message: 'Anslutningen har återställts.',
        actions: []
      };
    }

    return {
      icon: AlertTriangle,
      color: 'red',
      title: 'Anslutningsproblem',
      message: 'Det finns problem med anslutningen.',
      actions: []
    };
  };

  const statusInfo = getStatusInfo();
  const StatusIcon = statusInfo.icon;

  return (
    <div 
      className={`fixed ${positionClasses[position]} z-50 transition-all duration-300`}
      style={{ zIndex: 9999 }}
    >
      {/* Kompakt indikator */}
      <div 
        className={`
          bg-white rounded-lg shadow-lg border-l-4 cursor-pointer
          transition-all duration-200 hover:shadow-xl
          ${statusInfo.color === 'orange' ? 'border-orange-500' : ''}
          ${statusInfo.color === 'blue' ? 'border-blue-500' : ''}
          ${statusInfo.color === 'green' ? 'border-green-500' : ''}
          ${statusInfo.color === 'red' ? 'border-red-500' : ''}
          ${isExpanded ? 'w-80' : 'w-64'}
        `}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        {/* Header */}
        <div className="flex items-center p-3">
          <div className={`
            p-2 rounded-full mr-3
            ${statusInfo.color === 'orange' ? 'bg-orange-100' : ''}
            ${statusInfo.color === 'blue' ? 'bg-blue-100' : ''}
            ${statusInfo.color === 'green' ? 'bg-green-100' : ''}
            ${statusInfo.color === 'red' ? 'bg-red-100' : ''}
          `}>
            <StatusIcon className={`
              w-4 h-4
              ${statusInfo.color === 'orange' ? 'text-orange-600' : ''}
              ${statusInfo.color === 'blue' ? 'text-blue-600' : ''}
              ${statusInfo.color === 'green' ? 'text-green-600' : ''}
              ${statusInfo.color === 'red' ? 'text-red-600' : ''}
            `} />
          </div>
          
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {statusInfo.title}
            </p>
            <p className="text-xs text-gray-500 truncate">
              {statusInfo.message}
            </p>
          </div>

          <button 
            onClick={(e) => {
              e.stopPropagation();
              setIsVisible(false);
            }}
            className="ml-2 text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Expanded content */}
        {isExpanded && (
          <div className="border-t border-gray-100 p-3 space-y-3">
            {/* Session info */}
            <div className="space-y-2 text-xs text-gray-600">
              <div className="flex items-center gap-2">
                <Shield className="w-3 h-3" />
                <span>Token giltighet: {isTokenValid ? 'Giltig' : 'Utgången'}</span>
              </div>
              
              {lastOfflineTime && (
                <div className="flex items-center gap-2">
                  <Clock className="w-3 h-3" />
                  <span>
                    Offline sedan: {lastOfflineTime.toLocaleTimeString()}
                  </span>
                </div>
              )}
              
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${
                  isOnline ? 'bg-green-500' : 'bg-red-500'
                }`} />
                <span>Status: {isOnline ? 'Online' : 'Offline'}</span>
              </div>
            </div>

            {/* Actions */}
            {statusInfo.actions.length > 0 && (
              <div className="space-y-2">
                {statusInfo.actions.map((action, index) => (
                  <button
                    key={index}
                    onClick={(e) => {
                      e.stopPropagation();
                      action.onClick();
                    }}
                    className={`
                      w-full px-3 py-2 text-xs font-medium rounded-md
                      transition-colors duration-200
                      ${action.color === 'blue' ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' : ''}
                      ${action.color === 'green' ? 'bg-green-100 text-green-700 hover:bg-green-200' : ''}
                      ${action.color === 'orange' ? 'bg-orange-100 text-orange-700 hover:bg-orange-200' : ''}
                    `}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}

            {/* Offline tips */}
            {!isOnline && (
              <div className="bg-gray-50 rounded-md p-2">
                <p className="text-xs text-gray-600 font-medium mb-1">
                  💡 Offline-tips:
                </p>
                <ul className="text-xs text-gray-500 space-y-1">
                  <li>• Visa tidigare bokningar</li>
                  <li>• Bläddra i sparade tjänster</li>
                  <li>• Läs meddelanden</li>
                  <li>• Förbereda nya bokningar</li>
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default OfflineSessionIndicator; 