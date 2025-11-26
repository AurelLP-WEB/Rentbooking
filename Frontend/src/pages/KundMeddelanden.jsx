// KundMeddelanden.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, onSnapshot, addDoc, deleteDoc, doc, serverTimestamp, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import LoadingSpinner from '../components/LoadingSpinner';
import { MessageCircle, Send, Calendar, Building2, User, Trash2 } from 'lucide-react';

export default function KundMeddelanden() {
  const { user, userProfile } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [groupedMessages, setGroupedMessages] = useState({});
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState({});
  const [sending, setSending] = useState({});

  useEffect(() => {
    if (!user?.uid || userProfile?.roll !== 'kund') return;
    setLoading(true);

    const q = query(
      collection(db, 'meddelanden'),
      where('kundId', '==', user.uid),
      orderBy('datum', 'desc')
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        datum: doc.data().datum?.toDate?.() || new Date(doc.data().createdAt)
      }));

      console.log("📨 Toate mesajele din Firestore:", data);

      const grouped = {};
      data.forEach(message => {
        const foretagsId = message.foretagsID; // 🔥 FIX REAL
        if (!foretagsId) return;

        if (!grouped[foretagsId]) {
          grouped[foretagsId] = {
            foretagsId,
            foretagsNamn: message.foretagsNamn,
            messages: []
          };
        }

        if (
          message.fran === 'kund' ||
          message.type === 'customer_message' ||
          message.type === 'customer_reply' ||
          message.type === 'company_reply' ||
          message.fran === 'foretag'
        ) {
          grouped[foretagsId].messages.push(message);
        }
      });

      Object.keys(grouped).forEach(foretagsId => {
        grouped[foretagsId].messages.sort((a, b) => a.datum - b.datum);
      });

      console.log("🧠 Grouped messages:", grouped);
      setGroupedMessages(grouped);
      setLoading(false);
    });

    return () => unsub();
  }, [user?.uid, userProfile]);

  const handleReply = async (foretagsId) => {
    const text = replyText[foretagsId]?.trim();
    if (!text) return;

    setSending(prev => ({ ...prev, [foretagsId]: true }));

    try {
      const conversation = groupedMessages[foretagsId];
      await addDoc(collection(db, 'meddelanden'), {
        foretagsID: foretagsId,
        foretagsNamn: conversation?.foretagsNamn || 'Företag',
        kundId: user.uid,
        kundNamn: user.displayName || user.email || 'Kund',
        message: text,
        fran: 'kund',
        datum: serverTimestamp(),
        type: 'customer_reply',
        read: false
      });

      setReplyText(prev => ({ ...prev, [foretagsId]: '' }));
      toast.success('Svar skickat!');
    } catch (error) {
      console.error('Fel vid skickning av svar:', error);
      toast.error('Kunde inte skicka svar');
    } finally {
      setSending(prev => ({ ...prev, [foretagsId]: false }));
    }
  };

  const handleDeleteMessage = async (messageId) => {
    if (!window.confirm('Är du säker på att du vill ta bort denna konversation?')) return;

    try {
      await deleteDoc(doc(db, 'meddelanden', messageId));
      toast.success('Konversation borttagen!');
    } catch (error) {
      console.error('Fel vid borttagning:', error);
      toast.error('Kunde inte ta bort konversation');
    }
  };

  if (!user || userProfile?.roll !== 'kund') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-sm">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <MessageCircle className="w-6 h-6 text-blue-600" />
              <h1 className="text-2xl font-bold text-gray-900">Mina Meddelanden</h1>
            </div>
            <p className="text-gray-600 mt-2">Kommunicera med företag om dina bokningar och förfrågningar</p>
          </div>

          <div className="p-6">
            {Object.keys(groupedMessages).length === 0 ? (
              <p className="text-center text-gray-500">Inga meddelanden ännu.</p>
            ) : (
              Object.values(groupedMessages).map(conversation => (
                <div key={conversation.foretagsId} className="border p-4 mb-4 rounded-lg">
                  <h3 className="font-bold text-lg">{conversation.foretagsNamn}</h3>

                  {/* MESSAGES */}
                  <div className="space-y-3 mt-3">
                    {conversation.messages.map(message => (
                      <div key={message.id}>
                        {/* Mesaj de la KUND */}
                        <div className="bg-gray-100 p-3 rounded-lg border">
                          <p><b>Du:</b> {message.message}</p>
                        </div>

                        {/* Mesaj de la FORETAG */}
                        {message.type === 'company_reply' && (
                          <div className="bg-blue-100 p-3 rounded-lg border mt-2 ml-4">
                            <p><b>{conversation.foretagsNamn}:</b> {message.message}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Reply input */}
                  <div className="border-t pt-3 mt-4 flex gap-2">
                    <input
                      type="text"
                      placeholder="Skriv ditt svar..."
                      value={replyText[conversation.foretagsId] || ''}
                      onChange={(e) => setReplyText(prev => ({ ...prev, [conversation.foretagsId]: e.target.value }))}
                      className="flex-1 border rounded px-3 py-2"
                    />
                    <button
                      onClick={() => handleReply(conversation.foretagsId)}
                      className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                    >
                      Skicka
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
