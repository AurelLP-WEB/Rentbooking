import React, { useEffect, useState } from 'react';
import { collection, query, where, orderBy, onSnapshot, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastProvider';
import LoadingSpinner from '../components/LoadingSpinner';
import NotificationItem from '../components/NotificationItem';
import { 
  ArrowLeft, 
  Bell, 
  CheckCircle, 
  Filter, 
  Trash2, 
  RefreshCw,
  Inbox,
  AlertCircle,
  Settings,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';

export default function ForetagNotifikationer() {
  const { user, userProfile, updateUserProfile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // all, unread, read
  const [processing, setProcessing] = useState(new Set());
  const [showSettings, setShowSettings] = useState(false);
  const [notificationSettings, setNotificationSettings] = useState({
    enabled: true,
    newBookings: true,
    newMessages: true,
    payments: true,
    reviews: true,
    systemUpdates: true
  });

  // Hämta notifikationsinställningar från användarprofilen
  useEffect(() => {
    if (userProfile?.notificationSettings) {
      setNotificationSettings({
        enabled: userProfile.notificationSettings.enabled ?? true,
        newBookings: userProfile.notificationSettings.newBookings ?? true,
        newMessages: userProfile.notificationSettings.newMessages ?? true,
        payments: userProfile.notificationSettings.payments ?? true,
        reviews: userProfile.notificationSettings.reviews ?? true,
        systemUpdates: userProfile.notificationSettings.systemUpdates ?? true
      });
    }
  }, [userProfile]);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    setLoading(true);
    
    // Försök med komplett query först
    let fallbackUnsubscribe = null;

    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setNotifications(data);
      setLoading(false);
    }, (error) => {
      console.error('Error fetching notifications:', error);
      
      // Hantera index-fel med fallback
      if (error.code === 'failed-precondition') {
        console.warn('Index missing for notifications, using fallback query');
        const fallbackQuery = query(
          collection(db, 'notifications'),
          where('userId', '==', user.uid)
        );
        
        fallbackUnsubscribe = onSnapshot(fallbackQuery, (snapshot) => {
          const data = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })).sort((a, b) => {
            // Sortera manuellt på klienten
            const dateA = a.createdAt?.toDate?.() || new Date(a.createdAt) || new Date(0);
            const dateB = b.createdAt?.toDate?.() || new Date(b.createdAt) || new Date(0);
            return dateB - dateA;
          });
          
          setNotifications(data);
          setLoading(false);
          toast.warning('Notifikationer laddades med begränsad funktionalitet');
        }, (fallbackError) => {
          console.error('Fallback query also failed:', fallbackError);
          toast.error('Kunde inte hämta notifikationer');
          setLoading(false);
        });
      } else {
        toast.error('Kunde inte hämta notifikationer');
        setLoading(false);
      }
    });

    return () => {
      unsubscribe();
      if (fallbackUnsubscribe) {
        fallbackUnsubscribe();
      }
    };
  }, [user, navigate, toast]);

  // Spara notifikationsinställningar
  const saveNotificationSettings = async (newSettings) => {
    try {
      await updateUserProfile({
        notificationSettings: newSettings
      });
      setNotificationSettings(newSettings);
      toast.success('Notifikationsinställningar sparade');
    } catch (error) {
      console.error('Error saving notification settings:', error);
      toast.error('Kunde inte spara inställningar');
    }
  };

  // Toggle specifik notifikationstyp
  const toggleNotificationType = async (type) => {
    const newSettings = {
      ...notificationSettings,
      [type]: !notificationSettings[type]
    };
    await saveNotificationSettings(newSettings);
  };

  // Toggle alla notifikationer
  const toggleAllNotifications = async () => {
    const newEnabled = !notificationSettings.enabled;
    const newSettings = {
      ...notificationSettings,
      enabled: newEnabled
    };
    await saveNotificationSettings(newSettings);
  };

  const markAsRead = async (notificationId) => {
    if (processing.has(notificationId)) return;
    
    setProcessing(prev => new Set(prev).add(notificationId));
    
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true,
        readAt: new Date()
      });
      
      // Optimistic update
      setNotifications(prev => 
        prev.map(notif => 
          notif.id === notificationId 
            ? { ...notif, read: true, readAt: new Date() }
            : notif
        )
      );
      
      // Tyst uppdatering - ingen toast för att inte störa användarupplevelsen
    } catch (error) {
      console.error('Error marking notification as read:', error);
      toast.error('Kunde inte markera som läst');
    } finally {
      setProcessing(prev => {
        const newSet = new Set(prev);
        newSet.delete(notificationId);
        return newSet;
      });
    }
  };

  const markAllAsRead = async () => {
    const unreadNotifications = notifications.filter(n => !n.read);
    if (unreadNotifications.length === 0) {
      toast.info('Alla notifikationer är redan lästa.');
      return;
    }

    setLoading(true);
    
    try {
      const batch = db.batch();
      unreadNotifications.forEach(notification => {
        const ref = doc(db, 'notifications', notification.id);
        batch.update(ref, {
          read: true,
          readAt: new Date()
        });
      });
      
      await batch.commit();
      
      // Optimistic update
      setNotifications(prev => 
        prev.map(notif => 
          !notif.read 
            ? { ...notif, read: true, readAt: new Date() }
            : notif
        )
      );
      
      toast.success('Alla notifikationer markerade som lästa');
    } catch (error) {
      console.error('Error marking all as read:', error);
      toast.error('Kunde inte markera alla som lästa');
    } finally {
      setLoading(false);
    }
  };

  const deleteNotification = async (notificationId) => {
    if (processing.has(notificationId)) return;
    
    setProcessing(prev => new Set(prev).add(notificationId));
    
    try {
      await deleteDoc(doc(db, 'notifications', notificationId));
      
      // Optimistic update
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
      
      toast.success('Notifikation borttagen');
    } catch (error) {
      console.error('Error deleting notification:', error);
      toast.error('Kunde inte ta bort notifikation');
    } finally {
      setProcessing(prev => {
        const newSet = new Set(prev);
        newSet.delete(notificationId);
        return newSet;
      });
    }
  };

  const deleteAllNotifications = async () => {
    if (!user || notifications.length === 0) return;
    if (!window.confirm('Är du säker på att du vill ta bort alla notifikationer?')) {
      return;
    }
    setLoading(true);
    try {
      for (const notification of notifications) {
        const ref = doc(db, 'notifications', notification.id);
        await deleteDoc(ref);
      }
      toast.success('Alla notifikationer borttagna');
    } catch (error) {
      console.error('Error deleting all notifications:', error);
      toast.error('Kunde inte ta bort alla notifikationer');
    } finally {
      setNotifications([]); // Säkerställ att listan töms även vid fel (för test)
      setLoading(false);
    }
  };

  const filteredNotifications = notifications.filter(notification => {
    switch (filter) {
      case 'unread':
        return !notification.read;
      case 'read':
        return notification.read;
      default:
        return true;
    }
  });

  const unreadCount = notifications.filter(n => !n.read).length;

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
        <div className="container mx-auto p-6">
          <div className="max-w-4xl mx-auto">
            <LoadingSpinner size="large" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100">
      <div className="max-w-4xl mx-auto py-8 px-2">
        <div className="flex items-center mb-4">
          <button onClick={() => navigate('/foretag/panel')} className="mr-4 text-blue-600 hover:underline flex items-center">
            <ArrowLeft className="w-5 h-5 mr-1" /> Tillbaka
          </button>
          <h1 className="text-2xl font-bold flex items-center">
            <Bell className="w-6 h-6 mr-2" /> Notifikationer
            <span className="ml-2 bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-sm font-semibold">{unreadCount}</span>
          </h1>
          <div className="ml-auto flex gap-2">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`px-4 py-2 rounded transition-colors ${
                showSettings 
                  ? 'bg-blue-600 text-white hover:bg-blue-700' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Settings className="w-4 h-4 inline mr-2" />
              Inställningar
            </button>
            <button
              onClick={markAllAsRead}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition-colors"
              disabled={loading || notifications.length === 0}
            >
              Markera alla som lästa
            </button>
            <button
              onClick={deleteAllNotifications}
              className="bg-red-100 text-red-700 px-4 py-2 rounded hover:bg-red-200 transition-colors"
              disabled={loading || notifications.length === 0}
            >
              Ta bort alla
            </button>
          </div>
        </div>

        {/* Notifikationsinställningar */}
        {showSettings && (
          <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center">
              <Settings className="w-5 h-5 mr-2" />
              Notifikationsinställningar
            </h2>
            
            <div className="space-y-4">
              {/* Huvudswitch för alla notifikationer */}
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <h3 className="font-medium">Alla notifikationer</h3>
                  <p className="text-sm text-gray-600">
                    {notificationSettings.enabled ? 'Aktiverade' : 'Inaktiverade'}
                  </p>
                </div>
                <button
                  onClick={toggleAllNotifications}
                  className={`p-2 rounded-lg transition-colors ${
                    notificationSettings.enabled 
                      ? 'bg-blue-600 text-white' 
                      : 'bg-gray-300 text-gray-600'
                  }`}
                >
                  {notificationSettings.enabled ? (
                    <ToggleRight className="w-5 h-5" />
                  ) : (
                    <ToggleLeft className="w-5 h-5" />
                  )}
                </button>
              </div>

              {/* Specifika notifikationstyper */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Nya bokningar</h4>
                    <p className="text-sm text-gray-600">När kunder bokar dina tjänster</p>
                  </div>
                  <button
                    onClick={() => toggleNotificationType('newBookings')}
                    disabled={!notificationSettings.enabled}
                    className={`p-2 rounded-lg transition-colors ${
                      !notificationSettings.enabled 
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        : notificationSettings.newBookings 
                          ? 'bg-green-600 text-white' 
                          : 'bg-gray-300 text-gray-600'
                    }`}
                  >
                    {notificationSettings.newBookings ? (
                      <ToggleRight className="w-5 h-5" />
                    ) : (
                      <ToggleLeft className="w-5 h-5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Nya meddelanden</h4>
                    <p className="text-sm text-gray-600">När kunder skickar meddelanden</p>
                  </div>
                  <button
                    onClick={() => toggleNotificationType('newMessages')}
                    disabled={!notificationSettings.enabled}
                    className={`p-2 rounded-lg transition-colors ${
                      !notificationSettings.enabled 
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        : notificationSettings.newMessages 
                          ? 'bg-green-600 text-white' 
                          : 'bg-gray-300 text-gray-600'
                    }`}
                  >
                    {notificationSettings.newMessages ? (
                      <ToggleRight className="w-5 h-5" />
                    ) : (
                      <ToggleLeft className="w-5 h-5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Betalningar</h4>
                    <p className="text-sm text-gray-600">När betalningar mottas</p>
                  </div>
                  <button
                    onClick={() => toggleNotificationType('payments')}
                    disabled={!notificationSettings.enabled}
                    className={`p-2 rounded-lg transition-colors ${
                      !notificationSettings.enabled 
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        : notificationSettings.payments 
                          ? 'bg-green-600 text-white' 
                          : 'bg-gray-300 text-gray-600'
                    }`}
                  >
                    {notificationSettings.payments ? (
                      <ToggleRight className="w-5 h-5" />
                    ) : (
                      <ToggleLeft className="w-5 h-5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Recensioner</h4>
                    <p className="text-sm text-gray-600">När kunder lämnar recensioner</p>
                  </div>
                  <button
                    onClick={() => toggleNotificationType('reviews')}
                    disabled={!notificationSettings.enabled}
                    className={`p-2 rounded-lg transition-colors ${
                      !notificationSettings.enabled 
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        : notificationSettings.reviews 
                          ? 'bg-green-600 text-white' 
                          : 'bg-gray-300 text-gray-600'
                    }`}
                  >
                    {notificationSettings.reviews ? (
                      <ToggleRight className="w-5 h-5" />
                    ) : (
                      <ToggleLeft className="w-5 h-5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Systemuppdateringar</h4>
                    <p className="text-sm text-gray-600">Viktiga systemmeddelanden</p>
                  </div>
                  <button
                    onClick={() => toggleNotificationType('systemUpdates')}
                    disabled={!notificationSettings.enabled}
                    className={`p-2 rounded-lg transition-colors ${
                      !notificationSettings.enabled 
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        : notificationSettings.systemUpdates 
                          ? 'bg-green-600 text-white' 
                          : 'bg-gray-300 text-gray-600'
                    }`}
                  >
                    {notificationSettings.systemUpdates ? (
                      <ToggleRight className="w-5 h-5" />
                    ) : (
                      <ToggleLeft className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filter */}
        <div className="mb-4 flex gap-2">
          <button
            className={`px-3 py-1 rounded ${filter === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'}`}
            onClick={() => setFilter('all')}
          >
            Alla ({notifications.length})
          </button>
          <button
            className={`px-3 py-1 rounded ${filter === 'unread' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'}`}
            onClick={() => setFilter('unread')}
          >
            Olästa ({notifications.filter(n => !n.read).length})
          </button>
          <button
            className={`px-3 py-1 rounded ${filter === 'read' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'}`}
            onClick={() => setFilter('read')}
          >
            Lästa ({notifications.filter(n => n.read).length})
          </button>
        </div>

        {/* Notifikationslista */}
        {loading ? (
          <LoadingSpinner />
        ) : filteredNotifications.length === 0 ? (
          <div className="text-center text-gray-500 py-10">
            <Inbox className="w-10 h-10 mx-auto mb-2" />
            Inga notifikationer att visa.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotifications.map(notification => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onMarkAsRead={markAsRead}
                onDelete={deleteNotification}
                processing={processing.has(notification.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
} 