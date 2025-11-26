import React, { useEffect, useState } from 'react';
import { collection, query, where, orderBy, limit, onSnapshot, updateDoc, doc, serverTimestamp, addDoc, getDocs, deleteDoc, documentId } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import MessagesPanel from '../components/company/MessagesPanel';
import LoadingSpinner from '../components/LoadingSpinner';
import { MessageCircle, Plus, X, Send, User, Search, Trash2 } from 'lucide-react';

export default function ForetagMeddelanden() {
  const { user, userProfile } = useAuth();
  const toast = useToast();
  const [messages, setMessages] = useState([]);
  const [groupedConversations, setGroupedConversations] = useState({});
  const [loading, setLoading] = useState(true);
  const [showNewMessageModal, setShowNewMessageModal] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [newMessageText, setNewMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');

  useEffect(() => {
    if (!userProfile?.roll || userProfile.roll !== 'foretag') return;
    setLoading(true);
    
    // Hämta alla meddelanden relaterade till detta företag
    const q = query(
      collection(db, 'meddelanden'),
      where('foretagsID', '==', user.uid)
    );
    
    let fallbackUnsub = null;

    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        datum: doc.data().datum?.toDate?.() || new Date(doc.data().createdAt || Date.now())
      }));
      
      setMessages(data);
      
      // Gruppera meddelanden per kund för att skapa konversationer
      const conversations = {};
      
      data.forEach(message => {
        const kundId = message.kundId;
        if (!kundId) return;
        
        if (!conversations[kundId]) {
          conversations[kundId] = {
            kundId: kundId,
            kundNamn: message.kundNamn || message.customerName || 'Okänd kund',
            messages: []
          };
        }
        
        conversations[kundId].messages.push(message);
      });
      
      // Sortera meddelanden inom varje konversation efter datum
      Object.keys(conversations).forEach(kundId => {
        conversations[kundId].messages.sort((a, b) => a.datum - b.datum);
        // Markera senaste meddelandet för snabb åtkomst
        conversations[kundId].latestMessage = conversations[kundId].messages[conversations[kundId].messages.length - 1];
        // Räkna olästa meddelanden från kund
        conversations[kundId].unreadCount = conversations[kundId].messages.filter(m => 
          !m.read && (m.fran === 'kund' || m.type === 'customer_message' || m.type === 'customer_reply')
        ).length;
      });
      
      setGroupedConversations(conversations);
      setLoading(false);
      
      // Auto-markera meddelanden som lästa när sidan laddas (endast om få konversationer)
      const totalUnread = Object.values(conversations).reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
      if (totalUnread > 0 && totalUnread <= 10) {
        // Markera automatiskt alla olästa meddelanden efter en kort fördröjning
        setTimeout(() => {
          Object.values(conversations).forEach(conv => {
            if (conv.unreadCount > 0) {
              markConversationAsRead(conv.kundId);
            }
          });
        }, 2000); // 2 sekunder fördröjning så användaren ser badge först
      }
    }, (error) => {
      console.error('Error fetching messages:', error);
      
      // Hantera index-fel med fallback
      if (error.code === 'failed-precondition') {
        console.warn('Index missing for messages, using fallback query');
        const fallbackQuery = query(
          collection(db, 'meddelanden'),
          where('foretagsID', '==', user.uid)
        );
        
        fallbackUnsub = onSnapshot(fallbackQuery, (snapshot) => {
          const data = snapshot.docs.map(doc => ({ 
            id: doc.id, 
            ...doc.data(),
            datum: doc.data().datum?.toDate?.() || new Date(doc.data().createdAt || Date.now())
          }));
          
          setMessages(data);
          // Samma grupperingslogik för fallback
          const conversations = {};
          data.forEach(message => {
            const kundId = message.kundId;
            if (!kundId) return;
            
            if (!conversations[kundId]) {
              conversations[kundId] = {
                kundId: kundId,
                kundNamn: message.kundNamn || message.customerName || 'Okänd kund',
                messages: []
              };
            }
            conversations[kundId].messages.push(message);
          });
          
          Object.keys(conversations).forEach(kundId => {
            conversations[kundId].messages.sort((a, b) => a.datum - b.datum);
            conversations[kundId].latestMessage = conversations[kundId].messages[conversations[kundId].messages.length - 1];
            conversations[kundId].unreadCount = conversations[kundId].messages.filter(m => 
              !m.read && (m.fran === 'kund' || m.type === 'customer_message' || m.type === 'customer_reply')
            ).length;
          });
          
          setGroupedConversations(conversations);
          setLoading(false);
          
          // Auto-markera meddelanden som lästa när sidan laddas (endast om få konversationer)
          const totalUnread = Object.values(conversations).reduce((sum, conv) => sum + (conv.unreadCount || 0), 0);
          if (totalUnread > 0 && totalUnread <= 10) {
            // Markera automatiskt alla olästa meddelanden efter en kort fördröjning
            setTimeout(() => {
              Object.values(conversations).forEach(conv => {
                if (conv.unreadCount > 0) {
                  markConversationAsRead(conv.kundId);
                }
              });
            }, 2000); // 2 sekunder fördröjning så användaren ser badge först
          }
          
          toast.warning('Meddelanden laddades med begränsad funktionalitet');
        }, (fallbackError) => {
          console.error('Fallback query also failed:', fallbackError);
          toast.error('Kunde inte hämta meddelanden');
          setLoading(false);
        });
      } else {
        toast.error('Kunde inte hämta meddelanden');
        setLoading(false);
      }
    });
    
    return () => {
      unsub();
      if (fallbackUnsub) {
        fallbackUnsub();
      }
    };
  }, [user, userProfile, toast]);

  // Ladda kunder som har bokat hos företaget (med limit för prestanda)
// Ladda kunder som har bokat hos företaget
// ======================= LOAD CUSTOMERS FUNCTION =======================
const loadCustomers = async () => {
  if (!user?.uid) return;

  setLoadingCustomers(true);

  try {
    // 1. Luăm TOATE documentele din kundBokningar
    const bookingsSnapshot = await getDocs(collection(db, "kundBokningar"));

    const customerIds = new Set();

    bookingsSnapshot.forEach(docSnap => {
      const data = docSnap.data();

      const foretagIdFromDB =
        data.foretagId || // varianta 1
        data.foretagsId || // varianta 2
        data.foretagsID || // varianta 3
        null;

      console.log("ID găsit:", foretagIdFromDB);

      // 2. Dacă se potrivește cu user.uid → este clientul tău
      if (foretagIdFromDB === user.uid) {
        const customerId = data.userID || data.userId || data.kundId;
        if (customerId) customerIds.add(customerId);
      }
    });

    console.log("ID-uri găsite:", customerIds);

    if (customerIds.size === 0) {
      console.log("NICIUN client găsit!");
      toast.info("Nu au fost găsiți clienți.");
      setCustomers([]);
      return;
    }

    // 3. Luăm datele userilor
    const customerData = [];
    const ids = Array.from(customerIds);

    for (let i = 0; i < ids.length; i += 10) {
      const batch = ids.slice(i, i + 10);

      const userQuery = query(
        collection(db, "users"),
        where(documentId(), "in", batch)
      );

      const userSnapshot = await getDocs(userQuery);
      userSnapshot.forEach(docSnap => {
        const data = docSnap.data();
        customerData.push({
          id: docSnap.id,
          namn: data.displayName || data.email || "Client fără nume",
          email: data.email || "",
        });
      });
    }

    setCustomers(customerData);
    console.log("CLIENȚI FINAL:", customerData);

  } catch (error) {
    console.error("Eroare la încărcarea clienților:", error);
    toast.error("Eroare la încărcarea clienților");
  } finally {
    setLoadingCustomers(false);
  }
};











  // Skicka nytt meddelande till kund
  const handleSendNewMessage = async () => {
    if (!newMessageText.trim() || !selectedCustomer || !user?.uid) return;
    
    setSending(true);
    try {
      await addDoc(collection(db, 'meddelanden'), {
        kundId: selectedCustomer.id,
        kundNamn: selectedCustomer.namn,
        foretagsID: user.uid,
        foretagsNamn: userProfile?.foretagsNamn || userProfile?.namn || 'Företag',
        message: newMessageText.trim(),
        meddelande: newMessageText.trim(), // Behåll för bakåtkompatibilitet
        datum: serverTimestamp(),
        createdAt: serverTimestamp(),
        read: false,
        type: 'company_message',
        fran: 'foretag' // Lägg till för att kundsidan ska kunna identifiera meddelandet
      });
      
      setNewMessageText('');
      setSelectedCustomer(null);
      setShowNewMessageModal(false);
      setCustomerSearch('');
      toast.success('Meddelande skickat till kund!');
    } catch (error) {
      console.error('Fel vid skickning av meddelande:', error);
      toast.error('Kunde inte skicka meddelande');
    } finally {
      setSending(false);
    }
  };

  // Svara på meddelande (skapar nytt meddelande istället för att uppdatera befintligt)
  const handleSendMessage = async (kundId, kundNamn, replyText) => {
    if (!replyText.trim() || !kundId || !user?.uid) return;
    
    try {
      // Skapa ett nytt meddelande som svar
      await addDoc(collection(db, 'meddelanden'), {
        kundId: kundId,
        kundNamn: kundNamn,
        foretagsID: user.uid,
        foretagsNamn: userProfile?.foretagsNamn || userProfile?.namn || 'Företag',
        message: replyText.trim(),
        meddelande: replyText.trim(),
        datum: serverTimestamp(),
        createdAt: serverTimestamp(),
        read: false, // Kommer att märkas som läst av kunden
        type: 'company_reply',
        fran: 'foretag'
      });
      
      toast.success('Svar skickat!');
    } catch (error) {
      console.error('Fel vid svar på meddelande:', error);
      toast.error('Kunde inte skicka svar');
    }
  };

  // Markera meddelanden som lästa när konversation öppnas
  const markConversationAsRead = async (kundId) => {
    try {
      // Hitta alla olästa meddelanden från denna kund
      const conversation = groupedConversations[kundId];
      if (!conversation) return;

      const unreadMessages = conversation.messages.filter(m => 
        !m.read && (m.fran === 'kund' || m.type === 'customer_message' || m.type === 'customer_reply')
      );

      if (unreadMessages.length === 0) return;

      // Uppdatera alla olästa meddelanden till lästa
      const updatePromises = unreadMessages.map(message => 
        updateDoc(doc(db, 'meddelanden', message.id), {
          read: true,
          readAt: serverTimestamp(),
          readBy: user.uid
        })
      );

      await Promise.all(updatePromises);
      
      // Tyst uppdatering - ingen toast för att inte störa användarupplevelsen
    } catch (error) {
      console.error('Fel vid markering av meddelanden som lästa:', error);
      // Inget toast här för att inte störa användarflödet
    }
  };

  // Ta bort meddelande
  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('Är du säker på att du vill ta bort denna konversation? Detta går inte att ångra.')) {
      return;
    }

    try {
      await deleteDoc(doc(db, 'meddelanden', messageId));
      toast.success('Konversation borttagen!');
    } catch (error) {
      console.error('Fel vid borttagning av meddelande:', error);
      toast.error('Kunde inte ta bort konversation');
    }
  };

  // Filtrera kunder baserat på sökning
  const filteredCustomers = customers.filter(customer =>
    customer.namn.toLowerCase().includes(customerSearch.toLowerCase()) ||
    customer.email.toLowerCase().includes(customerSearch.toLowerCase())
  );

  return (
    <div className="p-4 sm:p-8 w-full max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl sm:text-2xl font-bold">Meddelanden</h2>
        <button
  onClick={() => {
    setShowNewMessageModal(true);
    if (user?.uid) loadCustomers();
    else console.warn("User ej laddad ännu...");
  }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Nytt meddelande
        </button>
      </div>

      {/* Meddelanden */}
      {loading ? (
        <LoadingSpinner text="Laddar meddelanden..." />
      ) : Object.keys(groupedConversations).length === 0 ? (
        <div className="bg-white rounded-xl shadow p-6 text-center">
          <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Inga konversationer ännu</h3>
          <p className="text-gray-500">
            Kunder kan kontakta dig via din företagsprofil. När de gör det kommer konversationerna att visas här.
          </p>
        </div>
      ) : (
        <MessagesPanel 
          conversations={groupedConversations}
          loading={loading} 
          onSendMessage={handleSendMessage}
          onDeleteMessage={handleDeleteMessage}
          onMarkAsRead={markConversationAsRead}
        />
      )}

      {/* Nytt meddelande modal */}
      {showNewMessageModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="p-6 border-b border-gray-100">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">
                  Skicka meddelande till kund
                </h3>
                <button
                  onClick={() => {
                    setShowNewMessageModal(false);
                    setSelectedCustomer(null);
                    setNewMessageText('');
                    setCustomerSearch('');
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              {/* Kundval */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Välj kund:
                </label>
                
                {/* Sökfält */}
                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Sök efter kund..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Kundlista */}
                {loadingCustomers ? (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="text-sm text-gray-600 mt-2">Laddar kunder...</p>
                  </div>
                ) : filteredCustomers.length === 0 ? (
                  <div className="text-center py-4 text-gray-500">
                    {customers.length === 0 ? 'Inga kunder hittades' : 'Inga kunder matchar sökningen'}
                  </div>
                ) : (
                  <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-lg">
                    {filteredCustomers.map((customer) => (
                      <button
                        key={customer.id}
                        onClick={() => setSelectedCustomer(customer)}
                        className={`w-full text-left p-3 hover:bg-gray-50 border-b border-gray-100 last:border-b-0 flex items-center gap-3 ${
                          selectedCustomer?.id === customer.id ? 'bg-blue-50 border-blue-200' : ''
                        }`}
                      >
                        <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                          <User className="w-4 h-4 text-gray-600" />
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">{customer.namn}</div>
                          <div className="text-sm text-gray-500">{customer.email}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Meddelande */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Meddelande:
                </label>
                <textarea
                  value={newMessageText}
                  onChange={(e) => setNewMessageText(e.target.value)}
                  placeholder="Skriv ditt meddelande här..."
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              {/* Vald kund */}
              {selectedCustomer && (
                <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="text-sm text-blue-800">
                    <strong>Mottagare:</strong> {selectedCustomer.namn}
                  </div>
                  <div className="text-sm text-blue-600">{selectedCustomer.email}</div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-gray-100">
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowNewMessageModal(false);
                    setSelectedCustomer(null);
                    setNewMessageText('');
                    setCustomerSearch('');
                  }}
                  className="flex-1 px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Avbryt
                </button>
               <button
  onClick={handleSendNewMessage}
  disabled={!newMessageText.trim() || !selectedCustomer || sending}
  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
>
  {sending ? (
    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
  ) : (
    <>
      <Send className="w-4 h-4" />
      Skicka meddelande
    </>
  )}
</button>

 

                  
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 