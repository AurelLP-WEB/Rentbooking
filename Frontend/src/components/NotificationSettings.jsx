// 🔔 NOTIFICATION SETTINGS COMPONENT
// Låter användare hantera sina notifikationsinställningar

import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthProvider';
import notificationManager, { updateNotificationSettings } from '../utils/notificationManager';
import { 
  Bell, 
  BellOff, 
  Calendar, 
  MessageSquare, 
  CreditCard, 
  Gift, 
  Settings, 
  Volume2, 
  VolumeX,
  Smartphone,
  Check,
  X,
  Info
} from 'lucide-react';

const NotificationSettings = ({ className = '' }) => {
  const { user } = useAuth();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [permissionState, setPermissionState] = useState('default');
  const [browserSupport, setBrowserSupport] = useState(false);

  // Ladda inställningar
  useEffect(() => {
    const loadSettings = async () => {
      try {
        // Kontrollera browser support
        setBrowserSupport(notificationManager.isSupported);
        
        // Kontrollera permission state
        setPermissionState(Notification.permission);
        
        // Ladda sparade inställningar
        await notificationManager.loadSettings();
        setSettings(notificationManager.settings);
      } catch (error) {
        console.error('Failed to load notification settings:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      loadSettings();
    }
  }, [user]);

  // Spara inställningar
  const handleSettingChange = async (key, value) => {
    if (saving) return;

    try {
      setSaving(true);
      const newSettings = { ...settings, [key]: value };
      
      await updateNotificationSettings(newSettings);
      setSettings(newSettings);
    } catch (error) {
      console.error('Failed to save notification settings:', error);
    } finally {
      setSaving(false);
    }
  };

  // Begär notification permission
  const handleRequestPermission = async () => {
    try {
      const permission = await notificationManager.requestPermission(true);
      setPermissionState(permission);
      
      if (permission === 'granted') {
        // Aktivera notifikationer om permission beviljas
        handleSettingChange('enabled', true);
      }
    } catch (error) {
      console.error('Failed to request permission:', error);
    }
  };

  // Testa notifikation
  const handleTestNotification = async () => {
    if (permissionState !== 'granted') {
      await handleRequestPermission();
      return;
    }

    try {
      await notificationManager.sendNotification({
        userId: user.uid,
        type: 'system_update',
        title: 'Test Notifikation',
        message: 'Detta är en test för att kontrollera att notifikationer fungerar!',
        data: {
          priority: 'normal',
          testNotification: true
        }
      });
    } catch (error) {
      console.error('Failed to send test notification:', error);
    }
  };

  if (loading) {
    return (
      <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-12 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!browserSupport) {
    return (
      <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
        <div className="text-center py-8">
          <BellOff className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Notifikationer stöds inte
          </h3>
          <p className="text-gray-600">
            Din webbläsare stödjer inte push-notifikationer. 
            Uppdatera till en nyare version för att få notifikationer.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center">
          <Bell className="w-6 h-6 text-blue-600 mr-3" />
          <h2 className="text-xl font-semibold text-gray-900">
            Notifikationsinställningar
          </h2>
        </div>
        
        {/* Test button */}
        <button
          onClick={handleTestNotification}
          disabled={!settings?.enabled || permissionState !== 'granted'}
          className="px-4 py-2 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Testa notifikation
        </button>
      </div>

      {/* Permission status */}
      <div className="mb-6 p-4 rounded-lg border">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div className={`w-3 h-3 rounded-full mr-3 ${
              permissionState === 'granted' ? 'bg-green-500' : 
              permissionState === 'denied' ? 'bg-red-500' : 'bg-yellow-500'
            }`} />
            <div>
              <p className="font-medium text-gray-900">
                {permissionState === 'granted' ? 'Notifikationer aktiverade' :
                 permissionState === 'denied' ? 'Notifikationer blockerade' :
                 'Notifikationer inte tillåtna'}
              </p>
              <p className="text-sm text-gray-600">
                {permissionState === 'granted' ? 'Du kommer att få push-notifikationer' :
                 permissionState === 'denied' ? 'Aktivera i webbläsarinställningar för att få notifikationer' :
                 'Klicka för att aktivera notifikationer'}
              </p>
            </div>
          </div>
          
          {permissionState !== 'granted' && (
            <button
              onClick={handleRequestPermission}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Aktivera
            </button>
          )}
        </div>
      </div>

      {/* Settings */}
      <div className="space-y-4">
        {/* Master toggle */}
        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
          <div className="flex items-center">
            {settings?.enabled ? 
              <Bell className="w-5 h-5 text-green-600 mr-3" /> :
              <BellOff className="w-5 h-5 text-gray-400 mr-3" />
            }
            <div>
              <p className="font-medium text-gray-900">Alla notifikationer</p>
              <p className="text-sm text-gray-600">Aktivera/inaktivera alla push-notifikationer</p>
            </div>
          </div>
          
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings?.enabled || false}
              onChange={(e) => handleSettingChange('enabled', e.target.checked)}
              disabled={saving}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
          </label>
        </div>

        {/* Individual settings */}
        {settings?.enabled && (
          <>
            {/* Booking notifications */}
            <SettingItem
              icon={Calendar}
              title="Bokningsnotifikationer"
              description="Få meddelanden om bokningsbekräftelser, påminnelser och ändringar"
              checked={settings.bookings}
              onChange={(checked) => handleSettingChange('bookings', checked)}
              disabled={saving}
            />

            {/* Message notifications */}
            <SettingItem
              icon={MessageSquare}
              title="Meddelandenotifikationer"
              description="Få meddelanden när du får nya meddelanden från företag"
              checked={settings.messages}
              onChange={(checked) => handleSettingChange('messages', checked)}
              disabled={saving}
            />

            {/* Payment notifications */}
            <SettingItem
              icon={CreditCard}
              title="Betalningsnotifikationer"
              description="Få meddelanden om betalningar, kvitton och fakturor"
              checked={settings.payments}
              onChange={(checked) => handleSettingChange('payments', checked)}
              disabled={saving}
            />

            {/* Promotion notifications */}
            <SettingItem
              icon={Gift}
              title="Erbjudanden och kampanjer"
              description="Få meddelanden om specialerbjudanden och rabatter"
              checked={settings.promotions}
              onChange={(checked) => handleSettingChange('promotions', checked)}
              disabled={saving}
            />

            {/* System notifications */}
            <SettingItem
              icon={Settings}
              title="Systemnotifikationer"
              description="Få meddelanden om appuppdateringar och viktiga meddelanden"
              checked={settings.system}
              onChange={(checked) => handleSettingChange('system', checked)}
              disabled={saving}
            />

            {/* Sound setting */}
            <SettingItem
              icon={settings.sound ? Volume2 : VolumeX}
              title="Ljud"
              description="Spela ljud när notifikationer visas"
              checked={settings.sound}
              onChange={(checked) => handleSettingChange('sound', checked)}
              disabled={saving}
            />

            {/* Vibration setting */}
            <SettingItem
              icon={Smartphone}
              title="Vibration"
              description="Vibrera när notifikationer visas (endast mobila enheter)"
              checked={settings.vibration}
              onChange={(checked) => handleSettingChange('vibration', checked)}
              disabled={saving}
            />
          </>
        )}
      </div>

      {/* Info section */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
        <div className="flex items-start">
          <Info className="w-5 h-5 text-blue-600 mr-3 mt-0.5" />
          <div>
            <h4 className="font-medium text-blue-900 mb-1">Om notifikationer</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Notifikationer fungerar även när appen är stängd</li>
              <li>• Du kan ändra inställningar när som helst</li>
              <li>• Viktiga säkerhetsmeddelanden skickas alltid</li>
              <li>• Notifikationer sparas i 30 dagar</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

// Setting item component
const SettingItem = ({ icon: Icon, title, description, checked, onChange, disabled }) => (
  <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
    <div className="flex items-center">
      <Icon className={`w-5 h-5 mr-3 ${checked ? 'text-blue-600' : 'text-gray-400'}`} />
      <div>
        <p className="font-medium text-gray-900">{title}</p>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
    </div>
    
    <label className="relative inline-flex items-center cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        className="sr-only peer"
      />
      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"></div>
    </label>
  </div>
);

export default NotificationSettings; 